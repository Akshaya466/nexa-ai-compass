// Write tools for Nexa. Every query runs through the request's authenticated
// Supabase client (RLS) and is additionally scoped to context.userId, which
// comes from the verified bearer token — never from model or user input.
// Deletes only run when the model passes confirmed: true after asking the user.
import { tool } from "ai";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";

type Ctx = { supabase: SupabaseClient<any, any, any>; userId: string };

const fail = (message: string) => ({ error: message });
const ok = <T extends object>(v: T) => ({ success: true, ...v });

const PROJECT_STATUSES = ["Planning", "Building", "Review", "Shipped"] as const;
const COURSE_STATUSES = ["Not Started", "In Progress", "Completed"] as const;
const PRIORITIES = ["Low", "Medium", "High"] as const;

const statusForProgress = (p: number) =>
  p >= 100 ? "Completed" : p > 0 ? "In Progress" : "Not Started";

const nullableString = z.string().nullable();

/** Drops keys the model left as undefined so we only patch what was asked. */
function patch<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
}

export function createNexaWriteTools({ supabase, userId }: Ctx) {
  const scoped = (table: string, columns: string) =>
    (supabase.from(table) as any).select(columns).eq("user_id", userId);

  /** Resolves a free-text name to exactly one owned row, or reports ambiguity. */
  async function resolve(
    table: string,
    nameColumn: string,
    extraColumns: string,
    search: string,
  ): Promise<{ row: any } | { error: string } | { needsClarification: true; matches: any[] }> {
    const term = search.trim();
    if (!term) return { error: "No name provided — ask the user which one they mean." };
    const { data, error } = await scoped(table, `id, ${nameColumn}${extraColumns}`)
      .ilike(nameColumn, `%${term}%`)
      .limit(10);
    if (error) return { error: error.message };
    const rows = data ?? [];
    if (rows.length === 0) return { error: `No match for "${term}" in your ${table}.` };
    if (rows.length > 1) {
      const exact = rows.filter(
        (r: any) => String(r[nameColumn]).toLowerCase() === term.toLowerCase(),
      );
      if (exact.length === 1) return { row: exact[0] };
      return { needsClarification: true, matches: rows };
    }
    return { row: rows[0] };
  }

  return {
    // ---------- projects ----------
    createProject: tool({
      description:
        "Create a new project for the signed-in student. Only name is required; pass null for unknown fields.",
      inputSchema: z.object({
        name: z.string().min(1),
        description: nullableString,
        tech_stack: z.array(z.string()).nullable(),
        github_url: nullableString,
        live_url: nullableString,
        figma_url: nullableString,
        status: z.enum(PROJECT_STATUSES).nullable(),
        notes: nullableString,
      }),
      execute: async (input) => {
        const { data, error } = await (supabase.from("projects") as any)
          .insert({
            user_id: userId,
            name: input.name,
            description: input.description ?? "",
            tech_stack: input.tech_stack ?? [],
            github_url: input.github_url,
            live_url: input.live_url,
            figma_url: input.figma_url,
            status: input.status ?? "Planning",
            notes: input.notes ?? "",
          })
          .select("id, name, status")
          .single();
        if (error) return fail(error.message);
        return ok({ project: data });
      },
    }),

    updateProject: tool({
      description:
        "Update one of the signed-in student's projects, matched by name (partial match allowed). Pass only the fields to change; leave others undefined. If the result says needsClarification, ask the user which project.",
      inputSchema: z.object({
        match: z.string().min(1),
        name: z.string().optional(),
        description: z.string().optional(),
        tech_stack: z.array(z.string()).optional(),
        github_url: nullableString.optional(),
        live_url: nullableString.optional(),
        figma_url: nullableString.optional(),
        status: z.enum(PROJECT_STATUSES).optional(),
        notes: z.string().optional(),
        progress: z.number().min(0).max(100).optional(),
        next_step: z.string().optional(),
      }),
      execute: async ({ match, ...fields }) => {
        const found = await resolve("projects", "name", ", status", match);
        if (!("row" in found)) return found;
        const changes = patch(fields);
        if (Object.keys(changes).length === 0) return fail("Nothing to update.");
        const { data, error } = await (supabase.from("projects") as any)
          .update(changes)
          .eq("id", found.row.id)
          .eq("user_id", userId)
          .select("id, name, status, progress")
          .single();
        if (error) return fail(error.message);
        return ok({ project: data });
      },
    }),

    deleteProject: tool({
      description:
        "Delete one of the signed-in student's projects, matched by name. NEVER call with confirmed: true unless the user explicitly confirmed this exact deletion in the conversation.",
      inputSchema: z.object({ match: z.string().min(1), confirmed: z.boolean() }),
      execute: async ({ match, confirmed }) => {
        const found = await resolve("projects", "name", "", match);
        if (!("row" in found)) return found;
        if (!confirmed)
          return {
            needsConfirmation: true,
            project: found.row,
            message: `Ask the user to confirm deleting "${found.row.name}" — this cannot be undone.`,
          };
        const { error } = await (supabase.from("projects") as any)
          .delete()
          .eq("id", found.row.id)
          .eq("user_id", userId);
        if (error) return fail(error.message);
        return ok({ deleted: found.row.name });
      },
    }),

    // ---------- courses ----------
    createCourse: tool({
      description:
        "Create a new course for the signed-in student. Progress 0-100; status and completed_at are derived from progress.",
      inputSchema: z.object({
        name: z.string().min(1),
        platform: nullableString,
        url: nullableString,
        category: nullableString,
        progress: z.number().min(0).max(100).nullable(),
        start_date: nullableString,
        notes: nullableString,
        next_lesson: nullableString,
        tags: z.array(z.string()).nullable(),
      }),
      execute: async (input) => {
        const progress = Math.min(100, Math.max(0, input.progress ?? 0));
        const status = statusForProgress(progress);
        const { data, error } = await (supabase.from("courses") as any)
          .insert({
            user_id: userId,
            title: input.name,
            platform: input.platform,
            url: input.url,
            category: input.category,
            progress,
            status,
            start_date: input.start_date,
            completed_at: status === "Completed" ? new Date().toISOString() : null,
            notes: input.notes ?? "",
            next_lesson: input.next_lesson ?? "",
            tags: input.tags ?? [],
          })
          .select("id, title, status, progress")
          .single();
        if (error) return fail(error.message);
        return ok({ course: data });
      },
    }),

    updateCourse: tool({
      description:
        "Update one of the signed-in student's courses, matched by title (partial match allowed). Pass only the fields to change. If the result says needsClarification, ask the user which course.",
      inputSchema: z.object({
        match: z.string().min(1),
        name: z.string().optional(),
        platform: nullableString.optional(),
        url: nullableString.optional(),
        category: nullableString.optional(),
        start_date: nullableString.optional(),
        notes: z.string().optional(),
        next_lesson: z.string().optional(),
        tags: z.array(z.string()).optional(),
        status: z.enum(COURSE_STATUSES).optional(),
      }),
      execute: async ({ match, name, status, ...rest }) => {
        const found = await resolve("courses", "title", ", progress, status", match);
        if (!("row" in found)) return found;
        const changes = patch({ ...rest, ...(name !== undefined ? { title: name } : {}) });
        // Status stays consistent with progress: derive progress from an explicit status.
        if (status) {
          changes["status"] = status;
          if (status === "Completed") {
            changes["progress"] = 100;
            changes["completed_at"] = new Date().toISOString();
          } else if (status === "Not Started") {
            changes["progress"] = 0;
            changes["completed_at"] = null;
          } else {
            changes["completed_at"] = null;
            if (!found.row.progress || found.row.progress >= 100) changes["progress"] = 50;
          }
        }
        if (Object.keys(changes).length === 0) return fail("Nothing to update.");
        const { data, error } = await (supabase.from("courses") as any)
          .update(changes)
          .eq("id", found.row.id)
          .eq("user_id", userId)
          .select("id, title, status, progress")
          .single();
        if (error) return fail(error.message);
        return ok({ course: data });
      },
    }),

    updateCourseProgress: tool({
      description:
        "Set the progress (0-100) of one of the signed-in student's courses, matched by title. Status and completed_at are updated automatically.",
      inputSchema: z.object({ match: z.string().min(1), progress: z.number().min(0).max(100) }),
      execute: async ({ match, progress }) => {
        const value = Math.round(Math.min(100, Math.max(0, progress)));
        const found = await resolve("courses", "title", ", completed_at", match);
        if (!("row" in found)) return found;
        const status = statusForProgress(value);
        const { data, error } = await (supabase.from("courses") as any)
          .update({
            progress: value,
            status,
            completed_at:
              status === "Completed"
                ? (found.row.completed_at ?? new Date().toISOString())
                : null,
          })
          .eq("id", found.row.id)
          .eq("user_id", userId)
          .select("id, title, status, progress")
          .single();
        if (error) return fail(error.message);
        return ok({ course: data });
      },
    }),

    deleteCourse: tool({
      description:
        "Delete one of the signed-in student's courses, matched by title. NEVER call with confirmed: true unless the user explicitly confirmed this exact deletion.",
      inputSchema: z.object({ match: z.string().min(1), confirmed: z.boolean() }),
      execute: async ({ match, confirmed }) => {
        const found = await resolve("courses", "title", "", match);
        if (!("row" in found)) return found;
        if (!confirmed)
          return {
            needsConfirmation: true,
            course: found.row,
            message: `Ask the user to confirm deleting "${found.row.title}" — this cannot be undone.`,
          };
        const { error } = await (supabase.from("courses") as any)
          .delete()
          .eq("id", found.row.id)
          .eq("user_id", userId);
        if (error) return fail(error.message);
        return ok({ deleted: found.row.title });
      },
    }),

    // ---------- routine ----------
    createRoutineTask: tool({
      description:
        "Create a routine task for the signed-in student. task_date is YYYY-MM-DD (null = today); times are HH:MM 24h.",
      inputSchema: z.object({
        task_name: z.string().min(1),
        task_date: nullableString,
        start_time: nullableString,
        end_time: nullableString,
        category: nullableString,
        priority: z.enum(PRIORITIES).nullable(),
        note: nullableString,
      }),
      execute: async (input) => {
        const { data, error } = await (supabase.from("routine_tasks") as any)
          .insert({
            user_id: userId,
            task_name: input.task_name,
            task_date: input.task_date ?? new Date().toISOString().slice(0, 10),
            start_time: input.start_time,
            end_time: input.end_time,
            category: input.category,
            priority: input.priority ?? "Medium",
            note: input.note ?? "",
            completed: false,
          })
          .select("id, task_name, task_date, start_time, end_time, priority")
          .single();
        if (error) return fail(error.message);
        return ok({ task: data });
      },
    }),

    updateRoutineTask: tool({
      description:
        "Update one of the signed-in student's routine tasks, matched by task name (partial match allowed). Optionally narrow with onDate (YYYY-MM-DD). If the result says needsClarification, ask which task.",
      inputSchema: z.object({
        match: z.string().min(1),
        onDate: nullableString,
        task_name: z.string().optional(),
        task_date: z.string().optional(),
        start_time: nullableString.optional(),
        end_time: nullableString.optional(),
        category: nullableString.optional(),
        priority: z.enum(PRIORITIES).optional(),
        note: z.string().optional(),
      }),
      execute: async ({ match, onDate, ...fields }) => {
        const found = await findTask(match, onDate);
        if (!("row" in found)) return found;
        const changes = patch(fields);
        if (Object.keys(changes).length === 0) return fail("Nothing to update.");
        const { data, error } = await (supabase.from("routine_tasks") as any)
          .update(changes)
          .eq("id", found.row.id)
          .eq("user_id", userId)
          .select("id, task_name, task_date, start_time, end_time, priority, completed")
          .single();
        if (error) return fail(error.message);
        return ok({ task: data });
      },
    }),

    completeRoutineTask: tool({
      description:
        "Mark one of the signed-in student's routine tasks as completed, matched by task name. Optionally narrow with onDate.",
      inputSchema: z.object({ match: z.string().min(1), onDate: nullableString }),
      execute: async ({ match, onDate }) => setCompleted(match, onDate, true),
    }),

    uncompleteRoutineTask: tool({
      description:
        "Mark one of the signed-in student's routine tasks as not completed, matched by task name. Optionally narrow with onDate.",
      inputSchema: z.object({ match: z.string().min(1), onDate: nullableString }),
      execute: async ({ match, onDate }) => setCompleted(match, onDate, false),
    }),

    deleteRoutineTask: tool({
      description:
        "Delete one of the signed-in student's routine tasks, matched by task name. NEVER call with confirmed: true unless the user explicitly confirmed this exact deletion.",
      inputSchema: z.object({
        match: z.string().min(1),
        onDate: nullableString,
        confirmed: z.boolean(),
      }),
      execute: async ({ match, onDate, confirmed }) => {
        const found = await findTask(match, onDate);
        if (!("row" in found)) return found;
        if (!confirmed)
          return {
            needsConfirmation: true,
            task: found.row,
            message: `Ask the user to confirm deleting "${found.row.task_name}" — this cannot be undone.`,
          };
        const { error } = await (supabase.from("routine_tasks") as any)
          .delete()
          .eq("id", found.row.id)
          .eq("user_id", userId);
        if (error) return fail(error.message);
        return ok({ deleted: found.row.task_name });
      },
    }),
  };

  async function findTask(search: string, onDate: string | null) {
    const term = search.trim();
    if (!term) return { error: "No task name provided — ask the user which task." };
    let query = scoped(
      "routine_tasks",
      "id, task_name, task_date, start_time, completed, actual_start_time",
    ).ilike("task_name", `%${term}%`);
    if (onDate && /^\d{4}-\d{2}-\d{2}$/.test(onDate)) query = query.eq("task_date", onDate);
    const { data, error } = await query
      .order("task_date", { ascending: false })
      .limit(10);
    if (error) return { error: error.message };
    const rows = data ?? [];
    if (rows.length === 0) return { error: `No routine task matches "${term}".` };
    if (rows.length > 1) return { needsClarification: true as const, matches: rows };
    return { row: rows[0] };
  }

  async function setCompleted(search: string, onDate: string | null, completed: boolean) {
    const found = await findTask(search, onDate);
    if (!("row" in found)) return found;
    const now = new Date().toISOString();
    const { data, error } = await (supabase.from("routine_tasks") as any)
      .update({
        completed,
        actual_start_time: completed ? (found.row.actual_start_time ?? now) : null,
        actual_end_time: completed ? now : null,
      })
      .eq("id", found.row.id)
      .eq("user_id", userId)
      .select("id, task_name, task_date, completed")
      .single();
    if (error) return fail(error.message);
    return ok({ task: data });
  }
}
