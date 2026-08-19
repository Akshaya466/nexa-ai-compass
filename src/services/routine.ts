// Real data layer for the Daily Routine page — reads/writes the Supabase
// `routine_tasks` table with RLS scoping every row to the signed-in user.

import { supabase } from "@/integrations/supabase/client";

export type TaskPriority = "Low" | "Medium" | "High";

export const TASK_PRIORITIES: TaskPriority[] = ["Low", "Medium", "High"];
export const TASK_CATEGORIES = ["Study", "Code", "Health", "Personal", "Career"] as const;

export type RoutineTaskRow = {
  id: string;
  user_id: string;
  task_name: string;
  task_date: string;
  start_time: string | null;
  end_time: string | null;
  category: string | null;
  priority: TaskPriority;
  completed: boolean;
  actual_start_time: string | null;
  actual_end_time: string | null;
  note: string | null;
  position: number;
  created_at: string;
  updated_at: string;
};

export type RoutineTaskInput = {
  task_name: string;
  task_date: string;
  start_time: string | null;
  end_time: string | null;
  category: string | null;
  priority: TaskPriority;
  completed: boolean;
  note: string;
};

export const todayISO = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** "13:30:00" -> "13:30" */
export const shortTime = (t: string | null) => (t ? t.slice(0, 5) : "");

export function bucketOf(task: RoutineTaskRow): "Morning" | "Afternoon" | "Evening" {
  const hour = Number((task.start_time ?? "09:00").slice(0, 2));
  return hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : "Evening";
}

export const completionPercent = (tasks: RoutineTaskRow[]) =>
  tasks.length === 0 ? 0 : Math.round((tasks.filter((t) => t.completed).length / tasks.length) * 100);

export async function requireUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("You need to sign in to manage your routine.");
  return data.user.id;
}

const table = () => supabase.from("routine_tasks") as never as {
  select: (q: string) => any;
  insert: (v: any) => any;
  update: (v: any) => any;
  delete: () => any;
};

export async function listTasks(date: string): Promise<RoutineTaskRow[]> {
  const userId = await requireUserId();
  const { data, error } = await table()
    .select("*")
    .eq("user_id", userId)
    .eq("task_date", date)
    .order("start_time", { ascending: true, nullsFirst: true })
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as RoutineTaskRow[];
}

export async function createTask(input: RoutineTaskInput): Promise<RoutineTaskRow> {
  const user_id = await requireUserId();
  const { data, error } = await table()
    .insert({ ...input, user_id })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data as RoutineTaskRow;
}

export async function updateTask(
  id: string,
  input: Partial<RoutineTaskInput> & {
    actual_start_time?: string | null;
    actual_end_time?: string | null;
  },
): Promise<RoutineTaskRow> {
  const userId = await requireUserId();
  const { data, error } = await table()
    .update(input)
    .eq("id", id)
    .eq("user_id", userId)
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data as RoutineTaskRow;
}

/** Toggling completion also stamps/clears the actual finish time. */
export async function setCompleted(task: RoutineTaskRow, completed: boolean) {
  const now = new Date().toISOString();
  return updateTask(task.id, {
    completed,
    actual_start_time: completed ? (task.actual_start_time ?? now) : null,
    actual_end_time: completed ? now : null,
  });
}

export async function deleteTask(id: string): Promise<void> {
  const userId = await requireUserId();
  const { error } = await table().delete().eq("id", id).eq("user_id", userId);
  if (error) throw new Error(error.message);
}
