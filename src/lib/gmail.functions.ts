import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const GATEWAY_BASE_URL = "https://connector-gateway.lovable.dev";
const CONNECTOR_ID = "google_mail";
const GOOGLE_SCOPES = [
  "https://www.googleapis.com/auth/userinfo.email",
  "https://www.googleapis.com/auth/userinfo.profile",
  "https://www.googleapis.com/auth/gmail.readonly",
];

// The popup must land back on the exact origin the user's browser is on, or the
// one-time code can't be handed back to the Nexa window. Only trust known hosts.
function isAllowedReturnOrigin(origin: string, requestOrigin: string): boolean {
  try {
    const u = new URL(origin);
    if (origin === requestOrigin) return true;
    if (u.protocol !== "https:") return false;
    return /(^|\.)(lovable\.app|lovableproject\.com|lovable\.dev)$/.test(u.hostname);
  } catch {
    return false;
  }
}

export const startGmailConnect = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { origin?: string } | undefined) => ({
    origin: typeof input?.origin === "string" ? input.origin : "",
  }))
  .handler(async ({ data, context }) => {
    const clientAPIKey = process.env['GOOGLE_MAIL_APP_USER_CONNECTOR_CLIENT_API_KEY'];
    if (!clientAPIKey) {
      throw new Error("GOOGLE_MAIL_APP_USER_CONNECTOR_CLIENT_API_KEY is not set");
    }
    const { authorizeAppUserOAuth } = await import("@/integrations/lovable/appUserConnector");
    const { getConnectionKeyForUser } = await import("@/server/appUserConnections.server");

    const request = getRequest();
    if (!request) throw new Error("OAuth must start from an app request.");
    const url = new URL(request.url);
    const sandboxHost =
      url.hostname === "localhost" ? request.headers.get("x-forwarded-host") : null;
    const requestOrigin = sandboxHost ? `https://${sandboxHost}` : url.origin;
    const baseOrigin =
      data.origin && isAllowedReturnOrigin(data.origin, requestOrigin) ? data.origin : requestOrigin;
    const returnUrl = new URL("/oauth/gmail/return", baseOrigin).toString();

    const connectionAPIKey = await getConnectionKeyForUser(context.userId, CONNECTOR_ID);

    const { authorizationUrl } = await authorizeAppUserOAuth({
      gatewayBaseUrl: GATEWAY_BASE_URL,
      connectorId: CONNECTOR_ID,
      appUserId: context.userId,
      clientAPIKey,
      returnUrl,
      ...(connectionAPIKey ? { connectionAPIKey } : {}),
      credentialsConfiguration: { scopes: GOOGLE_SCOPES },
    });
    return { authorizationUrl };
  });

export const completeGmailConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { code: string }) => {
    if (!input || typeof input.code !== "string" || !input.code) {
      throw new Error("A one-time OAuth code is required.");
    }
    return { code: input.code };
  })
  .handler(async ({ data, context }) => {
    const { exchangeAppUserOAuthCode } = await import("@/integrations/lovable/appUserConnector");
    const { saveConnectionKeyForUser } = await import("@/server/appUserConnections.server");

    const { connectionAPIKey, connectorId } = await exchangeAppUserOAuthCode(
      GATEWAY_BASE_URL,
      data.code,
    );
    if (connectorId !== CONNECTOR_ID) {
      throw new Error("OAuth completion returned the wrong connector");
    }
    await saveConnectionKeyForUser(context.userId, connectorId, connectionAPIKey);
    return { ok: true };
  });

export const getGmailConnection = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { getConnectionKeyForUser } = await import("@/server/appUserConnections.server");
    const connectionAPIKey = await getConnectionKeyForUser(context.userId, CONNECTOR_ID);
    if (!connectionAPIKey) return { connected: false as const };

    const { appUserReconnectRequired, callAsAppUser } = await import(
      "@/integrations/lovable/appUserConnector"
    );
    const res = await callAsAppUser({
      gatewayBaseUrl: GATEWAY_BASE_URL,
      connectionAPIKey,
      connectorId: CONNECTOR_ID,
      path: "/gmail/v1/users/me/profile",
      requiredScopes: GOOGLE_SCOPES,
    });

    if (await appUserReconnectRequired(res)) {
      return { connected: false as const, reconnectRequired: true };
    }
    if (!res.ok) {
      const body = await res.text();
      console.error(`Gmail profile lookup failed [${res.status}]: ${body}`);
      return { connected: true as const, email: null };
    }
    const profile = (await res.json()) as { emailAddress?: string };
    return { connected: true as const, email: profile.emailAddress ?? null };
  });

export const disconnectGmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { getConnectionKeyForUser, deleteConnectionKeyForUser } = await import(
      "@/server/appUserConnections.server"
    );
    const connectionAPIKey = await getConnectionKeyForUser(context.userId, CONNECTOR_ID);
    if (connectionAPIKey) {
      const { disconnectAppUser } = await import("@/integrations/lovable/appUserConnector");
      await disconnectAppUser({
        gatewayBaseUrl: GATEWAY_BASE_URL,
        connectionAPIKey,
        connectorId: CONNECTOR_ID,
      });
      await deleteConnectionKeyForUser(context.userId, CONNECTOR_ID);
    }
    return { ok: true };
  });

export type GmailInternshipMessage = {
  id: string;
  from: string;
  subject: string;
  date: string;
  snippet: string;
};

const INTERNSHIP_QUERY =
  "newer_than:90d (internship OR intern OR \"application\" OR interview OR \"offer letter\" OR shortlisted)";

export const getGmailInternshipMessages = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { getConnectionKeyForUser } = await import("@/server/appUserConnections.server");
    const connectionAPIKey = await getConnectionKeyForUser(context.userId, CONNECTOR_ID);
    if (!connectionAPIKey) {
      return { connected: false as const, messages: [] as GmailInternshipMessage[] };
    }
    const { appUserReconnectRequired, callAsAppUser } = await import(
      "@/integrations/lovable/appUserConnector"
    );
    const call = (path: string) =>
      callAsAppUser({
        gatewayBaseUrl: GATEWAY_BASE_URL,
        connectionAPIKey,
        connectorId: CONNECTOR_ID,
        path,
        requiredScopes: GOOGLE_SCOPES,
      });

    const listRes = await call(
      `/gmail/v1/users/me/messages?maxResults=10&q=${encodeURIComponent(INTERNSHIP_QUERY)}`,
    );
    if (await appUserReconnectRequired(listRes)) {
      return {
        connected: false as const,
        reconnectRequired: true,
        messages: [] as GmailInternshipMessage[],
      };
    }
    if (!listRes.ok) {
      const body = await listRes.text();
      console.error(`Gmail list failed [${listRes.status}]: ${body}`);
      throw new Error(`Couldn't read Gmail (${listRes.status}).`);
    }
    const list = (await listRes.json()) as { messages?: { id: string }[] };
    const ids = (list.messages ?? []).map((m) => m.id);

    const messages = await Promise.all(
      ids.map(async (id): Promise<GmailInternshipMessage | null> => {
        const res = await call(
          `/gmail/v1/users/me/messages/${encodeURIComponent(id)}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`,
        );
        if (!res.ok) return null;
        const m = (await res.json()) as {
          id: string;
          snippet?: string;
          payload?: { headers?: { name: string; value: string }[] };
        };
        const h = (n: string) =>
          m.payload?.headers?.find((x) => x.name.toLowerCase() === n.toLowerCase())?.value ?? "";
        return {
          id: m.id,
          from: h("From"),
          subject: h("Subject") || "(no subject)",
          date: h("Date"),
          snippet: m.snippet ?? "",
        };
      }),
    );
    return {
      connected: true as const,
      messages: messages.filter((m): m is GmailInternshipMessage => m !== null),
    };
  });
