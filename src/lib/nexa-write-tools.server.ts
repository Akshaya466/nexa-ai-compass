// Write AI tools. Every query runs through the request's authenticated Supabase
// client (RLS) and is additionally scoped to context.userId. The model never
// supplies a user_id, and deletes require an explicit `confirmed: true`.
import { tool } from "ai";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";

type Ctx = { supabase: SupabaseClient<any, any, any>; userId: string; onMutate: () => void };

const fail = (message: string) => ({ error: message });

const PROJECT_STATUSES = ["Planning", "Building", "Review", "Shipped"] as const;
const COURSE_STATUSES = ["Not Started", "In Progress", "Completed"] as const;
const PRIORITIES = ["Low", "Medium", "High"] as const;

const clean = <T extends Record<string, unknown>>(obj: T) =>
  Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined && v !== null));

const statusForProgress = (p: number) =>
  p >= 100 ? "Completed" : p > 0 ? "In Progress" : "Not Started";

const bucketFor = (start: string | null | undefined) => {
  if (!start) return "morning";
  const hour = Number(start.slice(0, 2));
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  return "evening";
};

export function createNexaWriteTools({ supabase, userId, onMutate }: Ctx) {
  const table = (name: string) => supabase.from(name) as any;

  /** Resolve exactly one row by id or a name search; ambiguity is reported back. */
  const resolveOne = async (
    name: string,
    labelColumn: string,
    id: string | null,
    search: string | null,
  ) => {
    let query = table(name).select(`id, ${labelColumn}`).eq("user_id", userId);
    if (id) query = query.eq("id", id);
    else if (search) query = query.ilike(labelColumn, `%${search}%`);
    const { data, error } = await query.limit(10);
    if (error) return { error: error.message } as const;
    const rows = (data ?? []) as Array<Record<string, string>>;
    if (rows.length === 0) return { error: "No matching row found." } as const;
    if (rows.length > 1)
      return {
        error: "Multiple matches — ask the user which one they mean.",
        matches: rows.map((r) => ({ id: r["id"], label: r[labelColumn] })),
      } as const;
    return { row: rows[0]! } as const;
  };

  return {
    /* ---------------------------------- projects --------------------------------- */
    create_project: tool({
      description: "Create a new project for the signed-in student.",
      inputSchema: z.object({
        name: z.string().min(1),
        description: z.string().nullable(),
        tech_stack: z.array(z.string()).nullable(),
        github_url: z.string().nullable(),
        live_url: z.string().nullable(),
        figma_url: z.string().nullable(),
        status: z.enum(PROJECT_STATUSES).nullable(),
        notes: z.string().nullable(),
        progress: z.number().min(0).max(100).nullable(),
        next_step: z.string().nullable(),
      }),
      execute: async (input) => {
        const { data, error } = await table("projects")
          .insert({ ...clean(input), user_id: userId })
          .select("id, name, status, progress")
          .single();
        if (error) return fail(error.message);
        onMutate();
        return { created: data };
      },
    }),

    update_project: tool({
      description:
        "Update one of the signed-in student's projects. Identify it by id, or by projectName when the id is unknown. Only pass fields that change.",
      inputSchema: z.object({
        id: z.string().nullable(),
        projectName: z.string().nullable(),
        name: z.string().nullable(),
        description: z.string().nullable(),
        tech_stack: z.array(z.string()).nullable(),
        github_url: z.string().nullable(),
        live_url: z.string().nullable(),
        figma_url: z.string().nullable(),
        status: z.enum(PROJECT_STATUSES).nullable(),
        notes: z.string().nullable(),
        progress: z.number().min(0).max(100).nullable(),
        next_step: z.string().nullable(),
      }),
      execute: async ({ id, projectName, ...patch }) => {
        const found = await resolveOne("projects", "name", id, projectName);
        if ("error" in found) return found;
        const changes = clean(patch);
        if (Object.keys(changes).length === 0) return fail("No fields to update.");
        const { data, error } = await table("projects")
          .update(changes)
          .eq("id", found.row["id"])
          .eq("user_id", userId)
          .select("id, name, status, progress")
          .single();
        if (error) return fail(error.message);
        onMutate();
        return { updated: data };
      },
    }),

    delete_project: tool({
      description:
        "Delete one of the signed-in student's projects. Destructive: first ask the user to confirm by name, then call again with confirmed true.",
      inputSchema: z.object({
        id: z.string().nullable(),
        projectName: z.string().nullable(),
        confirmed: z.boolean(),
      }),
      execute: async ({ id, projectName, confirmed }) => {
        const found = await resolveOne("projects", "name", id, projectName);
        if ("error" in found) return found;
        if (!confirmed)
          return {
            requiresConfirmation: true,
            project: found.row,
            message: `Ask the user to confirm deleting "${found.row["name"]}" — this cannot be undone.`,
          };
        const { error } = await table("projects")
          .delete()
          .eq("id", found.row["id"])
          .eq("user_id", userId);
        if (error) return fail(error.message);
        onMutate();
        return { deleted: found.row };
      },
    }),

    /* ---------------------------------- courses ---------------------------------- */
    create_course: tool({
      description: "Create a new course for the signed-in student.",
      inputSchema: z.object({
        name: z.string().min(1),
        platform: z.string().nullable(),
        url: z.string().nullable(),
        category: z.string().nullable(),
        topic: z.string().nullable(),
        progress: z.number().min(0).max(100).nullable(),
        start_date: z.string().nullable(),
        notes: z.string().nullable(),
        next_lesson: z.string().nullable(),
        tags: z.array(z.string()).nullable(),
      }),
      execute: async ({ name, progress, ...rest }) => {
        const p = Math.min(100, Math.max(0, progress ?? 0));
        const status = statusForProgress(p);
        const { data, error } = await table("courses")
          .insert({
            ...clean(rest),
            title: name,
            progress: p,
            status,
            completed_at: status === "Completed" ? new Date().toISOString() : null,
            user_id: userId,
          })
          .select("id, title, status, progress")
          .single();
        if (error) return fail(error.message);
        onMutate();
        return { created: data };
      },
    }),

    update_course: tool({
      description:
        "Update one of the signed-in student's courses (title, platform, url, category, notes, next lesson, dates). Identify it by id or courseName.",
      inputSchema: z.object({
        id: z.string().nullable(),
        courseName: z.string().nullable(),
        name: z.string().nullable(),
        platform: z.string().nullable(),
        url: z.string().nullable(),
        category: z.string().nullable(),
        topic: z.string().nullable(),
        start_date: z.string().nullable(),
        notes: z.string().nullable(),
        next_lesson: z.string().nullable(),
        tags: z.array(z.string()).nullable(),
      }),
      execute: async ({ id, courseName, name, ...rest }) => {
        const found = await resolveOne("courses", "title", id, courseName);
        if ("error" in found) return found;
        const changes = { ...clean(rest), ...(name ? { title: name } : {}) };
        if (Object.keys(changes).length === 0) return fail("No fields to update.");
        const { data, error } = await table("courses")
          .update(changes)
          .eq("id", found.row["id"])
          .eq("user_id", userId)
          .select("id, title, status, progress")
          .single();
        if (error) return fail(error.message);
        onMutate();
        return { updated: data };
      },
    }),

    update_course_progress: tool({
      description:
        "Set a course's progress (0-100). Status follows automatically: 0 Not Started, 1-99 In Progress, 100 Completed (sets completed_at). Identify the course by id or courseName.",
      inputSchema: z.object({
        id: z.string().nullable(),
        courseName: z.string().nullable(),
        progress: z.number().min(0).max(100),
      }),
      execute: async ({ id, courseName, progress }) => {
        const found = await resolveOne("courses", "title", id, courseName);
        if ("error" in found) return found;
        const p = Math.round(Math.min(100, Math.max(0, progress)));
        const status = statusForProgress(p);
        const { data, error } = await table("courses")
          .update({
            progress: p,
            status,
            completed_at: status === "Completed" ? new Date().toISOString() : null,
          })
          .eq("id", found.row["id"])
          .eq("user_id", userId)
          .select("id, title, status, progress, completed_at")
          .single();
        if (error) return fail(error.message);
        onMutate();
        return { updated: data };
      },
    }),

    delete_course: tool({
      description:
        "Delete one of the signed-in student's courses. Destructive: ask the user to confirm first, then call again with confirmed true.",
      inputSchema: z.object({
        id: z.string().nullable(),
        courseName: z.string().nullable(),
        confirmed: z.boolean(),
      }),
      execute: async ({ id, courseName, confirmed }) => {
        const found = await resolveOne("courses", "title", id, courseName);
        if ("error" in found) return found;
        if (!confirmed)
          return {
            requiresConfirmation: true,
            course: found.row,
            message: `Ask the user to confirm deleting "${found.row["title"]}" — this cannot be undone.`,
          };
        const { error } = await table("courses")
          .delete()
          .eq("id", found.row["id"])
          .eq("user_id", userId);
        if (error) return fail(error.message);
        onMutate();
        return { deleted: found.row };
      },
    }),

    /* ---------------------------------- routine ---------------------------------- */
    create_routine_task: tool({
      description:
        "Create a routine task for the signed-in student. Dates are YYYY-MM-DD (null = today), times are HH:MM 24h.",
      inputSchema: z.object({
        task_name: z.string().min(1),
        task_date: z.string().nullable(),
        start_time: z.string().nullable(),
        end_time: z.string().nullable(),
        category: z.string().nullable(),
        priority: z.enum(PRIORITIES).nullable(),
        note: z.string().nullable(),
      }),
      execute: async (input) => {
        const { data, error } = await table("routine_tasks")
          .insert({
            ...clean(input),
            task_date: input.task_date ?? new Date().toISOString().slice(0, 10),
            bucket: bucketFor(input.start_time),
            user_id: userId,
          })
          .select("id, task_name, task_date, start_time, end_time, priority, completed")
          .single();
        if (error) return fail(error.message);
        onMutate();
        return { created: data };
      },
    }),

    update_routine_task: tool({
      description:
        "Update one of the signed-in student's routine tasks (name, date, times, category, priority, note). Identify it by id or taskName.",
      inputSchema: z.object({
        id: z.string().nullable(),
        taskName: z.string().nullable(),
        task_name: z.string().nullable(),
        task_date: z.string().nullable(),
        start_time: z.string().nullable(),
        end_time: z.string().nullable(),
        category: z.string().nullable(),
        priority: z.enum(PRIORITIES).nullable(),
        note: z.string().nullable(),
      }),
      execute: async ({ id, taskName, ...patch }) => {
        const found = await resolveOne("routine_tasks", "task_name", id, taskName);
        if ("error" in found) return found;
        const changes = clean(patch);
        if (Object.keys(changes).length === 0) return fail("No fields to update.");
        if (patch.start_time) (changes as any)["bucket"] = bucketFor(patch.start_time);
        const { data, error } = await table("routine_tasks")
          .update(changes)
          .eq("id", found.row["id"])
          .eq("user_id", userId)
          .select("id, task_name, task_date, start_time, end_time, priority, completed")
          .single();
        if (error) return fail(error.message);
        onMutate();
        return { updated: data };
      },
    }),

    complete_routine_task: tool({
      description: "Mark one of the signed-in student's routine tasks as completed.",
      inputSchema: z.object({ id: z.string().nullable(), taskName: z.string().nullable() }),
      execute: async ({ id, taskName }) => {
        const found = await resolveOne("routine_tasks", "task_name", id, taskName);
        if ("error" in found) return found;
        const { data, error } = await table("routine_tasks")
          .update({ completed: true, actual_end_time: new Date().toISOString() })
          .eq("id", found.row["id"])
          .eq("user_id", userId)
          .select("id, task_name, task_date, completed")
          .single();
        if (error) return fail(error.message);
        onMutate();
        return { updated: data };
      },
    }),

    uncomplete_routine_task: tool({
      description: "Mark one of the signed-in student's routine tasks as not completed.",
      inputSchema: z.object({ id: z.string().nullable(), taskName: z.string().nullable() }),
      execute: async ({ id, taskName }) => {
        const found = await resolveOne("routine_tasks", "task_name", id, taskName);
        if ("error" in found) return found;
        const { data, error } = await table("routine_tasks")
          .update({ completed: false, actual_end_time: null })
          .eq("id", found.row["id"])
          .eq("user_id", userId)
          .select("id, task_name, task_date, completed")
          .single();
        if (error) return fail(error.message);
        onMutate();
        return { updated: data };
      },
    }),

    delete_routine_task: tool({
      description:
        "Delete one of the signed-in student's routine tasks. Destructive: ask the user to confirm first, then call again with confirmed true.",
      inputSchema: z.object({
        id: z.string().nullable(),
        taskName: z.string().nullable(),
        confirmed: z.boolean(),
      }),
      execute: async ({ id, taskName, confirmed }) => {
        const found = await resolveOne("routine_tasks", "task_name", id, taskName);
        if ("error" in found) return found;
        if (!confirmed)
          return {
            requiresConfirmation: true,
            task: found.row,
            message: `Ask the user to confirm deleting "${found.row["task_name"]}" — this cannot be undone.`,
          };
        const { error } = await table("routine_tasks")
          .delete()
          .eq("id", found.row["id"])
          .eq("user_id", userId);
        if (error) return fail(error.message);
        onMutate();
        return { deleted: found.row };
      },
    }),
  };
}
