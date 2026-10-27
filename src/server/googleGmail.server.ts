import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptConnectionKey, encryptConnectionKey } from "@/server/connectionKeyCrypto";
import type { Database } from "@/integrations/supabase/types";

export const GOOGLE_GMAIL_CALLBACK = "https://nexa-ai-personal.vercel.app/oauth/gmail/return";
export const GOOGLE_GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";

export type GoogleGmailCredentials = {
  access_token: string;
  refresh_token: string;
  expiry_date: number;
  email: string;
  scopes?: string[];
};

export type GoogleOAuthConfig = {
  clientId: string;
  clientSecret: string;
};

export class GoogleTokenError extends Error {
  constructor(
    message: string,
    readonly providerCode?: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

export class GoogleApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly providerCode?: string,
  ) {
    super(message);
  }
}

function safeProviderCode(value: unknown): string | undefined {
  return typeof value === "string" && /^[A-Za-z0-9_]{1,64}$/.test(value) ? value : undefined;
}

export function logGmailFailure(stage: string, error: unknown): void {
  const details: Record<string, string | number> = {
    stage,
    errorType: error instanceof Error ? error.name : typeof error,
  };
  if (error instanceof GoogleApiError) {
    details["status"] = error.status;
    if (error.providerCode) details["providerCode"] = error.providerCode;
  } else if (error instanceof GoogleTokenError) {
    if (typeof error.status === "number") details["status"] = error.status;
    const providerCode = safeProviderCode(error.providerCode);
    if (providerCode) details["providerCode"] = providerCode;
  } else if (error && typeof error === "object") {
    const record = error as Record<string, unknown>;
    const code = safeProviderCode(record["code"]);
    if (code) details["providerCode"] = code;
    if (typeof record["status"] === "number") details["status"] = record["status"];
  }
  console.error("[Gmail] Request failed", details);
}

export async function loadGoogleGmailCredentials(
  userId: string,
  supabase: SupabaseClient<Database>,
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
  const credentials = parseGoogleGmailCredentials(decrypted);
  if (!credentials) console.warn("[Gmail] Stored credential record has an unsupported format.");
  return credentials;
}

export async function saveGoogleGmailCredentials(
  userId: string,
  credentials: GoogleGmailCredentials,
  supabase: SupabaseClient<Database>,
): Promise<void> {
  const { data, error } = await supabase
    .from("app_user_connections")
    .upsert(
      {
        user_id: userId,
        connector_id: "google_mail",
        connection_key_ciphertext: encryptConnectionKey(JSON.stringify(credentials)),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,connector_id" },
    )
    .select("id")
    .single();
  if (error) throw error;
  if (!data?.id) throw new Error("Gmail credentials could not be confirmed as saved.");
}

export async function deleteGoogleGmailCredentials(
  userId: string,
  supabase: SupabaseClient<Database>,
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

export function isValidGoogleOAuthState(
  state: string,
  userId: string,
  signingKey: string,
): boolean {
  const [payload, providedSignature, extra] = state.split(".");
  if (!payload || !providedSignature || extra) return false;

  const expectedSignature = createHmac("sha256", signingKey).update(payload).digest();
  let actualSignature: Buffer;
  try {
    actualSignature = Buffer.from(providedSignature, "base64url");
  } catch {
    return false;
  }
  if (
    actualSignature.length !== expectedSignature.length ||
    !timingSafeEqual(actualSignature, expectedSignature)
  ) {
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
  let body: Record<string, unknown>;
  try {
    body = (await response.json()) as Record<string, unknown>;
  } catch {
    throw new GoogleTokenError(
      "Google returned an invalid token response.",
      "invalid_response",
      response.status,
    );
  }
  if (!response.ok) {
    const providerCode = typeof body["error"] === "string" ? body["error"] : undefined;
    throw new GoogleTokenError(
      "Google authorization could not be completed.",
      providerCode,
      response.status,
    );
  }
  return body;
}

function parseScopes(value: unknown): string[] | undefined {
  return typeof value === "string"
    ? [...new Set(value.split(/\s+/).filter((scope) => scope.length > 0))]
    : undefined;
}

async function getGoogleTokenScopes(accessToken: string): Promise<string[]> {
  const url = new URL("https://oauth2.googleapis.com/tokeninfo");
  url.searchParams.set("access_token", accessToken);
  const response = await fetch(url);
  const body = await readTokenResponse(response);
  const scopes = parseScopes(body["scope"]);
  if (!scopes) {
    throw new GoogleTokenError(
      "Google did not confirm the granted Gmail permissions.",
      "missing_scope",
    );
  }
  return scopes;
}

export async function ensureGmailReadScope(
  userId: string,
  credentials: GoogleGmailCredentials,
  supabase: SupabaseClient<Database>,
): Promise<GoogleGmailCredentials> {
  const scopes = credentials.scopes ?? (await getGoogleTokenScopes(credentials.access_token));
  if (!scopes.includes(GOOGLE_GMAIL_SCOPE)) {
    throw new GoogleTokenError("Gmail read permission was not granted.", "insufficient_scope");
  }
  if (!credentials.scopes) {
    const verified = { ...credentials, scopes };
    await saveGoogleGmailCredentials(userId, verified, supabase);
    return verified;
  }
  return credentials;
}

export async function exchangeGoogleCode(
  code: string,
  redirectUri: string,
  config: GoogleOAuthConfig,
): Promise<{
  accessToken: string;
  refreshToken: string | null;
  expiresAt: number;
  scopes: string[];
}> {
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
  if (typeof body["access_token"] !== "string" || typeof body["expires_in"] !== "number") {
    throw new GoogleTokenError("Google returned an incomplete authorization response.");
  }
  const scopes = parseScopes(body["scope"]) ?? (await getGoogleTokenScopes(body["access_token"]));
  return {
    accessToken: body["access_token"],
    refreshToken: typeof body["refresh_token"] === "string" ? body["refresh_token"] : null,
    expiresAt: Date.now() + body["expires_in"] * 1000,
    scopes,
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
  if (typeof body["access_token"] !== "string" || typeof body["expires_in"] !== "number") {
    throw new GoogleTokenError("Google returned an incomplete token refresh response.");
  }
  const scopes = parseScopes(body["scope"]) ?? credentials.scopes;
  return {
    ...credentials,
    access_token: body["access_token"],
    refresh_token:
      typeof body["refresh_token"] === "string" ? body["refresh_token"] : credentials.refresh_token,
    expiry_date: Date.now() + body["expires_in"] * 1000,
    ...(scopes ? { scopes } : {}),
  };
}

export function parseGoogleGmailCredentials(value: string): GoogleGmailCredentials | null {
  try {
    const parsed = JSON.parse(value) as Partial<GoogleGmailCredentials> & { expires_at?: number };
    const expiryDate = parsed.expiry_date ?? parsed.expires_at;
    if (
      typeof parsed.access_token !== "string" ||
      !parsed.access_token ||
      typeof parsed.refresh_token !== "string" ||
      !parsed.refresh_token ||
      typeof expiryDate !== "number" ||
      !Number.isFinite(expiryDate) ||
      typeof parsed.email !== "string" ||
      (parsed.scopes !== undefined &&
        (!Array.isArray(parsed.scopes) ||
          !parsed.scopes.every((scope) => typeof scope === "string")))
    ) {
      return null;
    }
    return {
      access_token: parsed.access_token,
      refresh_token: parsed.refresh_token,
      expiry_date: expiryDate,
      email: parsed.email,
      ...(parsed.scopes ? { scopes: parsed.scopes } : {}),
    };
  } catch {
    // Older rows contain a Lovable connector handle and require a fresh direct authorization.
    return null;
  }
}

export async function getGoogleGmailProfile(
  accessToken: string,
): Promise<{ emailAddress?: string }> {
  const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/profile", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) {
    throw await googleApiError(response, "Gmail profile could not be loaded.");
  }
  return (await response.json()) as { emailAddress?: string };
}

async function googleApiError(response: Response, message: string): Promise<GoogleApiError> {
  let providerCode: string | undefined;
  try {
    const body = (await response.clone().json()) as {
      error?: { status?: unknown; errors?: { reason?: unknown }[] };
    };
    providerCode =
      safeProviderCode(body.error?.errors?.[0]?.reason) ?? safeProviderCode(body.error?.status);
  } catch {
    // The status remains useful when the provider returns a non-JSON response.
  }
  return new GoogleApiError(message, response.status, providerCode);
}

export async function ensureFreshGoogleCredentials(
  userId: string,
  credentials: GoogleGmailCredentials,
  config: GoogleOAuthConfig,
  supabase: SupabaseClient<Database>,
): Promise<GoogleGmailCredentials> {
  if (credentials.expiry_date > Date.now() + 60_000) return credentials;
  const refreshed = await refreshGoogleAccessToken(credentials, config);
  await saveGoogleGmailCredentials(userId, refreshed, supabase);
  return refreshed;
}

export type GoogleGmailMessage = {
  id: string;
  from: string;
  subject: string;
  date: string;
  snippet: string;
};

const INTERNSHIP_QUERY = 'internship OR "job offer" OR interview OR assessment';

export async function listGoogleInternshipMessages(
  accessToken: string,
): Promise<GoogleGmailMessage[]> {
  const query = new URLSearchParams({ q: INTERNSHIP_QUERY, maxResults: "10" });
  const listResponse = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?${query.toString()}`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );
  if (!listResponse.ok) {
    throw await googleApiError(listResponse, "Gmail messages could not be loaded.");
  }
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
        if (response.status === 404) return null;
        throw await googleApiError(response, "A Gmail message could not be loaded.");
      }
      const message = (await response.json()) as {
        id: string;
        snippet?: string;
        payload?: { headers?: { name: string; value: string }[] };
      };
      const header = (name: string) =>
        message.payload?.headers?.find((item) => item.name.toLowerCase() === name.toLowerCase())
          ?.value ?? "";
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
