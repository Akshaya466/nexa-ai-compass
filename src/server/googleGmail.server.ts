import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

import { decryptConnectionKey, encryptConnectionKey } from "@/server/connectionKeyCrypto";
import type { Database } from "@/integrations/supabase/types";

export const GOOGLE_GMAIL_CALLBACK = "https://nexa-ai-personal.vercel.app/oauth/gmail/return";
export const GOOGLE_GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";

export type GoogleGmailCredentials = {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  email: string;
};

type UserSupabase = SupabaseClient<Database>;

export type GoogleOAuthConfig = {
  clientId: string;
  clientSecret: string;
};

export class GoogleTokenError extends Error {
  constructor(
    message: string,
    readonly providerCode?: string,
  ) {
    super(message);
  }
}

export class GoogleApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function loadGoogleGmailCredentials(
  supabase: UserSupabase,
  userId: string,
): Promise<GoogleGmailCredentials | null> {
  const { data, error } = await supabase
    .from("app_user_connections")
    .select("connection_key_ciphertext")
    .eq("user_id", userId)
    .eq("connector_id", "google_mail")
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const decrypted = decryptConnectionKey(data.connection_key_ciphertext);
  return parseGoogleGmailCredentials(decrypted);
}

export async function saveGoogleGmailCredentials(
  supabase: UserSupabase,
  userId: string,
  credentials: GoogleGmailCredentials,
): Promise<void> {
  const { error } = await supabase.from("app_user_connections").upsert(
    {
      user_id: userId,
      connector_id: "google_mail",
      connection_key_ciphertext: encryptConnectionKey(JSON.stringify(credentials)),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,connector_id" },
  );
  if (error) throw error;
}

export async function deleteGoogleGmailCredentials(
  supabase: UserSupabase,
  userId: string,
): Promise<void> {
  const { error } = await supabase
    .from("app_user_connections")
    .delete()
    .eq("user_id", userId)
    .eq("connector_id", "google_mail");
  if (error) throw error;
}

export function createGoogleOAuthState(userId: string, signingKey: string): string {
  const payload = Buffer.from(
    JSON.stringify({ userId, issuedAt: Date.now(), nonce: randomBytes(24).toString("base64url") }),
  ).toString("base64url");
  const signature = createHmac("sha256", signingKey).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function getGoogleOAuthSigningKey(encodedSecret: string): string {
  const key = Buffer.from(encodedSecret, "base64");
  if (key.length !== 32) {
    throw new Error("APP_USER_CONNECTION_KEY_SECRET must be a base64-encoded 32-byte key.");
  }
  return key.toString("base64url");
}

export function isValidGoogleOAuthState(state: string, userId: string, signingKey: string): boolean {
  const [payload, providedSignature, extra] = state.split(".");
  if (!payload || !providedSignature || extra) return false;

  const expectedSignature = createHmac("sha256", signingKey).update(payload).digest();
  let actualSignature: Buffer;
  try {
    actualSignature = Buffer.from(providedSignature, "base64url");
  } catch {
    return false;
  }
  if (actualSignature.length !== expectedSignature.length || !timingSafeEqual(actualSignature, expectedSignature)) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      userId?: unknown;
      issuedAt?: unknown;
      nonce?: unknown;
    };
    const age = Date.now() - Number(parsed.issuedAt);
    return (
      parsed.userId === userId &&
      typeof parsed.nonce === "string" &&
      age >= -30_000 &&
      age <= 10 * 60_000
    );
  } catch {
    return false;
  }
}

async function readTokenResponse(response: Response): Promise<Record<string, unknown>> {
  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    const errorValue = body["error"];
    const providerCode = typeof errorValue === "string" ? errorValue : undefined;
    console.error(`Google OAuth request failed [${response.status}]${providerCode ? `: ${providerCode}` : ""}`);
    throw new GoogleTokenError("Google authorization could not be completed.", providerCode);
  }
  return body;
}

export async function exchangeGoogleCode(
  code: string,
  redirectUri: string,
  config: GoogleOAuthConfig,
): Promise<{ accessToken: string; refreshToken: string | null; expiresAt: number }> {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  const body = await readTokenResponse(response);
  const accessToken = body["access_token"];
  const expiresIn = body["expires_in"];
  if (typeof accessToken !== "string" || typeof expiresIn !== "number") {
    throw new GoogleTokenError("Google returned an incomplete authorization response.");
  }
  return {
    accessToken,
    refreshToken: typeof body["refresh_token"] === "string" ? body["refresh_token"] : null,
    expiresAt: Date.now() + expiresIn * 1000,
  };
}

export async function refreshGoogleAccessToken(
  credentials: GoogleGmailCredentials,
  config: GoogleOAuthConfig,
): Promise<GoogleGmailCredentials> {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      refresh_token: credentials.refresh_token,
      grant_type: "refresh_token",
    }),
  });
  const body = await readTokenResponse(response);
  const accessToken = body["access_token"];
  const expiresIn = body["expires_in"];
  if (typeof accessToken !== "string" || typeof expiresIn !== "number") {
    throw new GoogleTokenError("Google returned an incomplete token refresh response.");
  }
  return {
    ...credentials,
    access_token: accessToken,
    refresh_token: typeof body["refresh_token"] === "string" ? body["refresh_token"] : credentials.refresh_token,
    expires_at: Date.now() + expiresIn * 1000,
  };
}

export function parseGoogleGmailCredentials(value: string): GoogleGmailCredentials | null {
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
    // Older rows contain a Lovable connector handle and require a fresh direct authorization.
    return null;
  }
}

export async function getGoogleGmailProfile(accessToken: string): Promise<{ emailAddress?: string }> {
  const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/profile", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) throw new GoogleApiError("Gmail profile could not be loaded.", response.status);
  return (await response.json()) as { emailAddress?: string };
}

export async function ensureFreshGoogleCredentials(
  supabase: UserSupabase,
  userId: string,
  credentials: GoogleGmailCredentials,
  config: GoogleOAuthConfig,
): Promise<GoogleGmailCredentials> {
  if (credentials.expires_at > Date.now() + 60_000) return credentials;
  const refreshed = await refreshGoogleAccessToken(credentials, config);
  await saveGoogleGmailCredentials(supabase, userId, refreshed);
  return refreshed;
}

export type GoogleGmailMessage = {
  id: string;
  from: string;
  subject: string;
  date: string;
  snippet: string;
};

const INTERNSHIP_QUERY =
  'newer_than:90d (internship OR intern OR "application" OR interview OR "offer letter" OR shortlisted)';

export async function listGoogleInternshipMessages(accessToken: string): Promise<GoogleGmailMessage[]> {
  const query = new URLSearchParams({ q: INTERNSHIP_QUERY, maxResults: "10" });
  const listResponse = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?${query.toString()}`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );
  if (!listResponse.ok) throw new GoogleApiError("Gmail messages could not be loaded.", listResponse.status);
  const list = (await listResponse.json()) as { messages?: { id: string }[] };

  const messages = await Promise.all(
    (list.messages ?? []).map(async ({ id }): Promise<GoogleGmailMessage | null> => {
      const detailQuery = new URLSearchParams({
        format: "metadata",
        metadataHeaders: "From",
      });
      detailQuery.append("metadataHeaders", "Subject");
      detailQuery.append("metadataHeaders", "Date");
      const response = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(id)}?${detailQuery.toString()}`,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      if (!response.ok) {
        if (response.status === 401) throw new GoogleApiError("Gmail authorization expired.", 401);
        return null;
      }
      const message = (await response.json()) as {
        id: string;
        snippet?: string;
        payload?: { headers?: { name: string; value: string }[] };
      };
      const header = (name: string) =>
        message.payload?.headers?.find((item) => item.name.toLowerCase() === name.toLowerCase())?.value ?? "";
      return {
        id: message.id,
        from: header("From"),
        subject: header("Subject") || "(no subject)",
        date: header("Date"),
        snippet: message.snippet ?? "",
      };
    }),
  );
  return messages.filter((message): message is GoogleGmailMessage => message !== null);
}

export async function revokeGoogleToken(token: string): Promise<void> {
  const response = await fetch("https://oauth2.googleapis.com/revoke", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ token }),
  });
  if (!response.ok) {
    console.error(`Google token revocation failed [${response.status}]`);
  }
}