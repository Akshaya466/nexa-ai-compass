// Real data layer for the Learning / Courses page — reads/writes the Supabase
// `courses` table with RLS scoping every row to the signed-in user.

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type CourseStatus = "Not Started" | "In Progress" | "Completed";
export type CourseRow = Database["public"]["Tables"]["courses"]["Row"] & {
  url: string | null;
  category: string | null;
  status: CourseStatus;
  start_date: string | null;
  completed_at: string | null;
  notes: string | null;
};

export const COURSE_STATUSES: CourseStatus[] = ["Not Started", "In Progress", "Completed"];

export type CourseInput = {
  name: string;
  platform: string | null;
  url: string | null;
  category: string | null;
  progress: number;
  status: CourseStatus;
  start_date: string | null;
  completed_at: string | null;
  notes: string;
  next_lesson: string;
  tags: string[];
};

/** 0% = Not Started, 1-99% = In Progress, 100% = Completed. */
export function statusForProgress(progress: number): CourseStatus {
  if (progress >= 100) return "Completed";
  if (progress > 0) return "In Progress";
  return "Not Started";
}

/** Keeps status/completed_at consistent with progress before every write. */
export function normalizeCourse<T extends { progress?: number; status?: CourseStatus; completed_at?: string | null }>(
  input: T,
  existing?: CourseRow,
): T {
  const progress = Math.min(100, Math.max(0, input.progress ?? existing?.progress ?? 0));
  const status = statusForProgress(progress);
  const completed_at =
    status === "Completed"
      ? (existing?.completed_at ?? input.completed_at ?? new Date().toISOString())
      : null;
  return { ...input, progress, status, completed_at };
}

export async function requireUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("You need to sign in to manage your courses.");
  return data.user.id;
}

function toRow(row: Record<string, unknown>): CourseRow {
  return row as unknown as CourseRow;
}

export async function listCourses(): Promise<CourseRow[]> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from("courses")
    .select("*")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map(toRow);
}

function toColumns(input: Partial<CourseInput>) {
  const { name, notes, ...rest } = input;
  return {
    ...rest,
    ...(name !== undefined ? { title: name } : {}),
    ...(notes !== undefined ? { notes } : {}),
  } as Record<string, unknown>;
}

export async function createCourse(input: CourseInput): Promise<CourseRow> {
  const user_id = await requireUserId();
  const payload = normalizeCourse(input);
  const { data, error } = await supabase
    .from("courses")
    .insert({ ...(toColumns(payload) as never), user_id })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return toRow(data);
}

export async function updateCourse(
  course: CourseRow,
  input: Partial<CourseInput>,
): Promise<CourseRow> {
  const userId = await requireUserId();
  const payload = normalizeCourse(input, course);
  const { data, error } = await supabase
    .from("courses")
    .update(toColumns(payload) as never)
    .eq("id", course.id)
    .eq("user_id", userId)
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return toRow(data);
}

export async function deleteCourse(id: string): Promise<void> {
  const userId = await requireUserId();
  const { error } = await supabase.from("courses").delete().eq("id", id).eq("user_id", userId);
  if (error) throw new Error(error.message);
}
