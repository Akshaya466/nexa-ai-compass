import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

function getEdgeFunctionUrl(): string {
  const supabaseUrl = process.env["SUPABASE_URL"];
  if (!supabaseUrl) {
    throw new Error("Missing SUPABASE_URL environment variable.");
  }
  return `${supabaseUrl}/functions/v1/delete-account`;
}

export const deleteAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const userId = context.userId;

    const request = getRequest();
    if (!request?.headers) {
      throw new Error("Unauthorized: No request headers available");
    }
    const authHeader = request.headers.get("authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new Error("Unauthorized: No bearer token provided");
    }
    const token = authHeader.replace("Bearer ", "");
    if (!token) {
      throw new Error("Unauthorized: No token provided");
    }

    const response = await fetch(getEdgeFunctionUrl(), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      let errorMessage = "Account deletion failed.";
      try {
        const body = await response.json();
        if (body?.error) {
          errorMessage = body.error;
        }
      } catch {
        // Ignore JSON parse errors; fall back to status text.
      }
      throw new Error(errorMessage);
    }

    const result = await response.json();
    if (!result?.success) {
      throw new Error(
        "Account deletion failed: unexpected response from server.",
      );
    }

    return { success: true };
  });