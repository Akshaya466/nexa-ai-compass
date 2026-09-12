// Read-only AI tools. Every query runs through the request's authenticated
// Supabase client (RLS) and is additionally scoped to context.userId.
// No insert / update / delete is exposed to the model.
import { tool } from "ai";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";

type Ctx = { supabase: SupabaseClient<any, any, any>; userId: string };

const todayISO = () => new Date().toISOString().slice(0, 10);

const addDays = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

const fail = (message: string) => ({ error: message });

export function createNexaReadTools({ supabase, userId }: Ctx) {
  const scoped = (table: string, columns: string) =>
    (supabase.from(table) as any).select(columns).eq("user_id", userId);

  return {
    getTodayRoutine: tool({
      description:
        "Get the signed-in student's routine tasks for one day. Use for 'what do I have today'. Date is YYYY-MM-DD, or null for today.",
      inputSchema: z.object({ date: z.string().nullable() }),
      execute: async ({ date }) => {
        const day = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayISO();
        const { data, error } = await scoped(
          "routine_tasks",
          "task_name, task_date, start_time, end_time, category, priority, completed",
        )
          .eq("task_date", day)
          .order("start_time", { ascending: true, nullsFirst: true })
          .limit(50);
        if (error) return fail(error.message);
        return { date: day, tasks: data ?? [] };
      },
    }),

    getWeeklyRoutine: tool({
      description:
        "Get the signed-in student's routine tasks across a 7-day window starting at startDate (YYYY-MM-DD, null = today).",
      inputSchema: z.object({ startDate: z.string().nullable() }),
      execute: async ({ startDate }) => {
        const from =
          startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate) ? startDate : todayISO();
        const to = addDays(from, 6);
        const { data, error } = await scoped(
          "routine_tasks",
          "task_name, task_date, start_time, category, priority, completed",
        )
          .gte("task_date", from)
          .lte("task_date", to)
          .order("task_date", { ascending: true })
          .order("start_time", { ascending: true, nullsFirst: true })
          .limit(150);
        if (error) return fail(error.message);
        return { from, to, tasks: data ?? [] };
      },
    }),

    getIncompleteTasks: tool({
      description:
        "Get the signed-in student's routine tasks that are not completed yet, optionally from a date onward (null = today).",
      inputSchema: z.object({ fromDate: z.string().nullable() }),
      execute: async ({ fromDate }) => {
        const from =
          fromDate && /^\d{4}-\d{2}-\d{2}$/.test(fromDate) ? fromDate : todayISO();
        const { data, error } = await scoped(
          "routine_tasks",
          "task_name, task_date, start_time, category, priority",
        )
          .eq("completed", false)
          .gte("task_date", from)
          .order("task_date", { ascending: true })
          .limit(50);
        if (error) return fail(error.message);
        return { from, tasks: data ?? [] };
      },
    }),

    getProjects: tool({
      description:
        "List the signed-in student's projects. Filter by status ('Planning' | 'Building' | 'Review' | 'Shipped') or null for all.",
      inputSchema: z.object({ status: z.string().nullable() }),
      execute: async ({ status }) => {
        let query = scoped(
          "projects",
          "name, description, status, progress, next_step, tech_stack, updated_at",
        );
        if (status) query = query.eq("status", status);
        const { data, error } = await query
          .order("updated_at", { ascending: false })
          .limit(30);
        if (error) return fail(error.message);
        return { projects: data ?? [] };
      },
    }),

    getActiveProjects: tool({
      description:
        "List the signed-in student's projects currently in progress (status Building or Review). Use for 'what am I working on'.",
      inputSchema: z.object({}),
      execute: async () => {
        const { data, error } = await scoped(
          "projects",
          "name, description, status, progress, next_step, tech_stack",
        )
          .in("status", ["Building", "Review"])
          .order("updated_at", { ascending: false })
          .limit(20);
        if (error) return fail(error.message);
        return { projects: data ?? [] };
      },
    }),

    getCourses: tool({
      description:
        "List the signed-in student's courses. Filter by status ('Not Started' | 'In Progress' | 'Completed') or null for all.",
      inputSchema: z.object({ status: z.string().nullable() }),
      execute: async ({ status }) => {
        let query = scoped(
          "courses",
          "title, platform, category, status, progress, next_lesson, tags",
        );
        if (status) query = query.eq("status", status);
        const { data, error } = await query
          .order("updated_at", { ascending: false })
          .limit(30);
        if (error) return fail(error.message);
        return { courses: data ?? [] };
      },
    }),

    getCourseProgress: tool({
      description:
        "Get progress for the signed-in student's courses. Pass a search term (e.g. 'React') to match one course by title/topic, or null for every course's progress.",
      inputSchema: z.object({ search: z.string().nullable() }),
      execute: async ({ search }) => {
        let query = scoped(
          "courses",
          "title, platform, status, progress, hours_spent, next_lesson, completed_at",
        );
        const term = search?.trim();
        if (term) query = query.or(`title.ilike.%${term}%,topic.ilike.%${term}%`);
        const { data, error } = await query
          .order("updated_at", { ascending: false })
          .limit(20);
        if (error) return fail(error.message);
        return { search: term ?? null, courses: data ?? [] };
      },
    }),
  };
}
