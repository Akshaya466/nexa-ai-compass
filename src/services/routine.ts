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

/** Daily sections and their exact start-time ranges. */
export const ROUTINE_BUCKETS = [
  {
    name: "Late Night",
    range: "12:00 AM–4:59 AM",
    defaultStartTime: "00:00",
    defaultEndTime: "01:00",
  },
  {
    name: "Morning",
    range: "5:00 AM–11:59 AM",
    defaultStartTime: "06:00",
    defaultEndTime: "07:00",
  },
  {
    name: "Afternoon",
    range: "12:00 PM–4:59 PM",
    defaultStartTime: "13:00",
    defaultEndTime: "14:00",
  },
  {
    name: "Evening",
    range: "5:00 PM–11:59 PM",
    defaultStartTime: "18:00",
    defaultEndTime: "19:00",
  },
] as const;

export type RoutineBucket = (typeof ROUTINE_BUCKETS)[number]["name"];

function timeInMinutes(value: string | null): number | undefined {
  const time = value?.slice(0, 5);
  if (!time || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return undefined;
  const hours = Number(time.slice(0, 2));
  const minutes = Number(time.slice(3, 5));
  return hours * 60 + minutes;
}

export function bucketForTime(startTime: string | null): RoutineBucket {
  const minutes = timeInMinutes(startTime) ?? 9 * 60;
  if (minutes < 5 * 60) return "Late Night";
  if (minutes < 12 * 60) return "Morning";
  if (minutes < 17 * 60) return "Afternoon";
  return "Evening";
}

export function timeBelongsToBucket(time: string, bucket: RoutineBucket): boolean {
  const minutes = timeInMinutes(time);
  if (minutes === undefined) return false;
  switch (bucket) {
    case "Late Night":
      return minutes < 5 * 60;
    case "Morning":
      return minutes >= 5 * 60 && minutes < 12 * 60;
    case "Afternoon":
      return minutes >= 12 * 60 && minutes < 17 * 60;
    case "Evening":
      return minutes >= 17 * 60;
  }
}

/** Formats a database time such as "13:30:00" as "1:30 PM". */
export const shortTime = (t: string | null) => {
  if (!t) return "";
  const [hoursText, minutes] = t.slice(0, 5).split(":");
  const hours = Number(hoursText);
  if (!Number.isInteger(hours) || hours < 0 || hours > 23 || !minutes) return t.slice(0, 5);
  return `${hours % 12 || 12}:${minutes} ${hours < 12 ? "AM" : "PM"}`;
};

/** Keeps the stored 24-hour value intact for native time inputs. */
export const timeInputValue = (t: string | null) => (t ? t.slice(0, 5) : "");

export function bucketOf(task: RoutineTaskRow): RoutineBucket {
  return bucketForTime(task.start_time);
}

export const completionPercent = (tasks: RoutineTaskRow[]) =>
  tasks.length === 0
    ? 0
    : Math.round((tasks.filter((t) => t.completed).length / tasks.length) * 100);

export async function requireUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("You need to sign in to manage your routine.");
  return data.user.id;
}

const table = () =>
  supabase.from("routine_tasks") as never as {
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
