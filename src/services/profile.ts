// Real data layer for the Settings profile panel — reads/writes the Supabase
// `profiles` table. RLS scopes every row to the signed-in user (auth.uid() = id).

import { supabase } from "@/integrations/supabase/client";

export type Profile = {
  id: string;
  name: string;
  branch: string | null;
  year: string | null;
  primary_goal: string | null;
  streak: number;
  focus_hours: number;
};

export type ProfileInput = {
  name: string;
  branch: string;
  year: string;
  primary_goal: string;
};

export async function requireProfileUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("You need to sign in to manage your profile.");
  return data.user.id;
}

export async function getProfile(): Promise<Profile | null> {
  const userId = await requireProfileUserId();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, name, branch, year, primary_goal, streak, focus_hours")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Profile | null) ?? null;
}

export async function saveProfile(input: ProfileInput): Promise<Profile> {
  const userId = await requireProfileUserId();
  const payload = {
    name: input.name.trim() || "Student",
    branch: input.branch.trim() || null,
    year: input.year.trim() || null,
    primary_goal: input.primary_goal.trim() || null,
  };
  const { data, error } = await supabase
    .from("profiles")
    .upsert({ id: userId, ...payload } as never, { onConflict: "id" })
    .select("id, name, branch, year, primary_goal, streak, focus_hours")
    .single();
  if (error) throw new Error(error.message);
  return data as unknown as Profile;
}
