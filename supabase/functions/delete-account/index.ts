import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type GoogleGmailCredentials = {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  email: string;
};

function getKey(): Promise<CryptoKey> {
  const raw = Deno.env.get("APP_USER_CONNECTION_KEY_SECRET");
  if (!raw) throw new Error("APP_USER_CONNECTION_KEY_SECRET is not set");
  const keyBytes = Uint8Array.from(atob(raw), (c) => c.charCodeAt(0));
  return crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

function decryptConnectionKey(stored: string): Promise<string> {
  const buf = Uint8Array.from(atob(stored), (c) => c.charCodeAt(0));
  const iv = buf.slice(0, 12);
  const tag = buf.slice(12, 28);
  const ct = buf.slice(28);
  const ctWithTag = new Uint8Array(ct.length + 16);
  ctWithTag.set(ct, 0);
  ctWithTag.set(tag, ct.length);
  return getKey().then((key) =>
    crypto.subtle
      .decrypt({ name: "AES-GCM", iv, tagLength: 128 }, key, ctWithTag)
      .then((decrypted) => new TextDecoder().decode(decrypted))
  );
}

function parseGoogleGmailCredentials(
  value: string
): GoogleGmailCredentials | null {
  try {
    const parsed = JSON.parse(value) as Partial<GoogleGmailCredentials>;
    if (
      typeof parsed.access_token !== "string" ||
      typeof parsed.refresh_token !== "string" ||
      typeof parsed.expires_at !== "number" ||
      typeof parsed.email !== "string"
    ) {
      return null;
    }
    return parsed as GoogleGmailCredentials;
  } catch {
    return null;
  }
}

export default {
  async fetch(req: Request): Promise<Response> {
    if (req.method !== "POST") {
      return Response.json({ error: "Method not allowed" }, { status: 405 });
    }
    const authHeader = req.headers.get("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return Response.json(
        { error: "Unauthorized: No bearer token" },
        { status: 401 }
      );
    }
    const token = authHeader.replace("Bearer ", "");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_ANON_KEY =
      Deno.env.get("SUPABASE_ANON_KEY") ||
      Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
      return Response.json(
        { error: "Server configuration error" },
        { status: 500 }
      );
    }
    const userSupabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: {
        headers: { Authorization: `Bearer ${token}` },
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    const { data: { user }, error: userError } =
      await userSupabase.auth.getUser();
    if (userError || !user) {
      return Response.json(
        { error: "Unauthorized: Invalid token" },
        { status: 401 }
      );
    }
    const userId = user.id;
    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const BUCKET = "documents";
    const LIST_LIMIT = 1000;
    const REMOVE_BATCH_SIZE = 500;
    const USER_TABLES: { table: string; column: string }[] = [
      { table: "chat_messages", column: "user_id" },
      { table: "chat_conversations", column: "user_id" },
      { table: "routine_tasks", column: "user_id" },
      { table: "courses", column: "user_id" },
      { table: "projects", column: "user_id" },
      { table: "internships", column: "user_id" },
      { table: "trends", column: "user_id" },
      { table: "profiles", column: "id" },
      { table: "app_user_connections", column: "user_id" },
    ];
    /* Phase B — Gmail: revoke token (non-fatal), then delete credential records */
    try {
      const { data: credRows, error: credError } = await supabaseAdmin
        .from("app_user_connections")
        .select("connection_key_ciphertext")
        .eq("user_id", userId)
        .eq("connector_id", "google_mail")
        .maybeSingle();
      if (credError) throw credError;
      if (credRows) {
        const APP_USER_CONNECTION_KEY_SECRET = Deno.env.get(
          "APP_USER_CONNECTION_KEY_SECRET"
        );

        if (APP_USER_CONNECTION_KEY_SECRET) {
          let credentials: GoogleGmailCredentials | null = null;
          try {
            const decrypted = await decryptConnectionKey(
              credRows.connection_key_ciphertext
            );
            credentials = parseGoogleGmailCredentials(decrypted);
          } catch {
            credentials = null;
          }
          if (credentials?.refresh_token) {
            try {
              await fetch("https://oauth2.googleapis.com/revoke", {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
                body: new URLSearchParams({ token: credentials.refresh_token }),
              });
            } catch {
              // Revocation failure is non-fatal
            }
          }
        }
        // If APP_USER_CONNECTION_KEY_SECRET is missing when Gmail credentials
        // exist, decryption/revocation is skipped but the credential rows are
        // still deleted below. Missing Gmail configuration never blocks
        // deletion of unrelated user data.

        const { error: delCredError } = await supabaseAdmin
          .from("app_user_connections")
          .delete()
          .eq("user_id", userId)
          .eq("connector_id", "google_mail");
        if (delCredError) throw delCredError;
      }
    } catch (err) {
      return Response.json(
        {
          error: `Gmail cleanup failed: ${
            err instanceof Error ? err.message : "unknown error"
          }`,
        },
        { status: 500 }
      );
    }

    /* Phase C — Database: delete all nine user-owned tables */
    for (const { table, column } of USER_TABLES) {
      const { error } = await (supabaseAdmin.from(table as any) as any)
        .delete()
        .eq(column, userId);
      if (error) {
        return Response.json(
          {
            error: `Database cleanup failed on table "${table}": ${error.message}`,
          },
          { status: 500 }
        );
      }
    }

    /* Phase D — Storage: recursive enumeration, batch deletion, verification */
    async function listPrefixRecursively(prefix: string): Promise<string[]> {
      const paths: string[] = [];
      let offset = 0;
      let hasMore = true;
      while (hasMore) {
        const { data, error } = await supabaseAdmin.storage
          .from(BUCKET)
          .list(prefix, { limit: LIST_LIMIT, offset });
        if (error) throw new Error(`Storage list failed: ${error.message}`);
        const objects = data ?? [];
        for (const obj of objects) {
          if (obj.id) {
            paths.push(`${prefix}${obj.name}`);
          } else {
            const folderName = obj.name.endsWith("/")
              ? obj.name
              : `${obj.name}/`;
            const childPrefix = `${prefix}${folderName}`;
            const childPaths = await listPrefixRecursively(childPrefix);
            paths.push(...childPaths);
          }
        }
        offset += objects.length;
        hasMore = objects.length === LIST_LIMIT;
      }
      return paths;
    }
    async function removeObjectsInBatches(paths: string[]): Promise<void> {
      for (let i = 0; i < paths.length; i += REMOVE_BATCH_SIZE) {
        const batch = paths.slice(i, i + REMOVE_BATCH_SIZE);
        const { error } = await supabaseAdmin.storage
          .from(BUCKET)
          .remove(batch);
        if (error) throw new Error(`Storage delete failed: ${error.message}`);
      }
    }
    try {
      const paths = await listPrefixRecursively(`${userId}/`);
      if (paths.length > 0) {
        await removeObjectsInBatches(paths);
      }
      const remaining = await listPrefixRecursively(`${userId}/`);
      if (remaining.length > 0) {
        throw new Error(
          `Storage cleanup incomplete — ${remaining.length} object(s) remain under ${userId}/.`
        );
      }
    } catch (err) {
      return Response.json(
        {
          error: `Storage cleanup failed: ${
            err instanceof Error ? err.message : "unknown error"
          }`,
        },
        { status: 500 }
      );
    }

    /* Phase E — Auth: delete the Auth user strictly last */
    const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(
      userId
    );
    if (authError) {
      return Response.json(
        { error: `Auth account deletion failed: ${authError.message}` },
        { status: 500 }
      );
    }
    return Response.json({ success: true });
  },
};
