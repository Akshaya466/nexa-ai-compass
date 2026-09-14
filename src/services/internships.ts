// Real data layer for the Internships page — reads the Supabase
// `internships` table with RLS scoping every row to the signed-in user.

import { supabase } from "@/integrations/supabase/client";

export type InternshipStatus = "New" | "Applied" | "Shortlisted";

export type InternshipRow = {
  id: string;
  user_id: string;
  role: string;
  company: string;
  location: string | null;
  mode: string | null;
  stipend: string | null;
  deadline: string | null;
  match_score: number;
  status: InternshipStatus;
  skills: string[];
  apply_url: string | null;
  created_at: string;
  updated_at: string;
};

export async function requireUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("You need to sign in to view internships.");
  return data.user.id;
}

export async function listInternships(): Promise<InternshipRow[]> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from("internships")
    .select("*")
    .eq("user_id", userId)
    .order("match_score", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as InternshipRow[];
}

/** Formats a deadline date like "2026-09-21" into "Sep 21". */
export function formatDeadline(deadline: string | null): string {
  if (!deadline) return "No deadline";
  const d = new Date(`${deadline}T00:00:00`);
  if (Number.isNaN(d.getTime())) return deadline;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
