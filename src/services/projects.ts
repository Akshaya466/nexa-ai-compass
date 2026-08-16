// Real data layer for the Projects page — reads/writes the Supabase `projects`
// table with RLS scoping every row to the signed-in user.

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type ProjectStatus = Database["public"]["Enums"]["project_status"];
export type ProjectRow = Database["public"]["Tables"]["projects"]["Row"];

export const PROJECT_STATUSES: ProjectStatus[] = ["Planning", "Building", "Review", "Shipped"];

export type ProjectInput = {
  name: string;
  description: string;
  tech_stack: string[];
  github_url: string | null;
  live_url: string | null;
  figma_url: string | null;
  status: ProjectStatus;
  notes: string;
  progress: number;
  next_step: string;
};

export async function requireUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("You need to sign in to manage your projects.");
  return data.user.id;
}

export async function listProjects(): Promise<ProjectRow[]> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createProject(input: ProjectInput): Promise<ProjectRow> {
  const user_id = await requireUserId();
  const { data, error } = await supabase
    .from("projects")
    .insert({ ...input, user_id })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateProject(id: string, input: Partial<ProjectInput>): Promise<ProjectRow> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from("projects")
    .update(input)
    .eq("id", id)
    .eq("user_id", userId)
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteProject(id: string): Promise<void> {
  const userId = await requireUserId();
  const { error } = await supabase.from("projects").delete().eq("id", id).eq("user_id", userId);
  if (error) throw new Error(error.message);
}
