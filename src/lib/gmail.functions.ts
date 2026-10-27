import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  createGoogleOAuthState,
  deleteGoogleGmailCredentials,
  ensureFreshGoogleCredentials,
  exchangeGoogleCode,
  getGoogleGmailProfile,
  getGoogleOAuthSigningKey,
  GoogleApiError,
  GoogleTokenError,
  isValidGoogleOAuthState,
  listGoogleInternshipMessages,
  loadGoogleGmailCredentials,
  refreshGoogleAccessToken,
  revokeGoogleToken,
  saveGoogleGmailCredentials,
  GOOGLE_GMAIL_CALLBACK,
  GOOGLE_GMAIL_SCOPE,
  type GoogleOAuthConfig,
} from "@/server/googleGmail.server";

function getGoogleConfig(): GoogleOAuthConfig {
  const clientId = process.env["GOOGLE_CLIENT_ID"];
  const clientSecret = process.env["GOOGLE_CLIENT_SECRET"];
  if (!clientId || !clientSecret) {
    throw new Error(
      "Gmail isn't configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to the server environment.",
    );
  }
  return { clientId, clientSecret };
}

function getSigningKey(): string {
  const secret = process.env["APP_USER_CONNECTION_KEY_SECRET"];
  if (!secret) throw new Error("Gmail secure storage isn't configured yet.");
  return getGoogleOAuthSigningKey(secret);
}

export const startGmailConnect = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { clientId } = getGoogleConfig();
    const state = createGoogleOAuthState(context.userId, getSigningKey());
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: GOOGLE_GMAIL_CALLBACK,
      response_type: "code",
      scope: `openid email ${GOOGLE_GMAIL_SCOPE}`,
      access_type: "offline",
      prompt: "consent",
      include_granted_scopes: "true",
      state,
    });
    return {
      authorizationUrl: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
    };
  });

export const completeGmailConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { code: string; state: string; redirectUri: string }) => {
    if (
      !input ||
      typeof input.code !== "string" ||
      input.code.length < 8 ||
      input.code.length > 4096
    ) {
      throw new Error("Google did not return a valid authorization code.");
    }
    if (typeof input.state !== "string" || !input.state || input.state.length > 4096) {
      throw new Error("Google authorization state is missing.");
    }
    if (typeof input.redirectUri !== "string" || input.redirectUri !== GOOGLE_GMAIL_CALLBACK) {
      throw new Error("Google returned an unexpected Gmail callback URL.");
    }
    return { code: input.code, state: input.state, redirectUri: input.redirectUri };
  })
  .handler(async ({ data, context }) => {
    const signingKey = getSigningKey();
    if (!isValidGoogleOAuthState(data.state, context.userId, signingKey)) {
      throw new Error("The Gmail authorization could not be verified. Please connect again.");
    }
    const config = getGoogleConfig();
    const previous = await loadGoogleGmailCredentials(context.userId, context.supabase);
    const token = await exchangeGoogleCode(data.code, data.redirectUri, config);
    const refreshToken = token.refreshToken ?? previous?.refresh_token;
    if (!refreshToken) {
      throw new Error(
        "Google did not provide offline Gmail access. Please reconnect and approve access.",
      );
    }
    const userInfoResponse = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${token.accessToken}` },
    });
    if (!userInfoResponse.ok) {
      console.error(`Google account lookup failed [${userInfoResponse.status}]`);
      throw new Error("Couldn't verify the connected Google account.");
    }
    const userInfo = (await userInfoResponse.json()) as {
      email?: string;
      email_verified?: boolean;
    };
    if (!userInfo.email || userInfo.email_verified === false) {
      throw new Error("Google didn't return a verified email address for this account.");
    }

    await saveGoogleGmailCredentials(
      context.userId,
      {
        access_token: token.accessToken,
        refresh_token: refreshToken,
        expiry_date: token.expiresAt,
        email: userInfo.email,
      },
      context.supabase,
    );
    return { ok: true };
  });

export const getGmailConnection = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const credentials = await loadGoogleGmailCredentials(context.userId, context.supabase);
    if (!credentials) return { connected: false as const };

    try {
      const config = getGoogleConfig();
      let fresh = await ensureFreshGoogleCredentials(
        context.userId,
        credentials,
        config,
        context.supabase,
      );
      let profile: { emailAddress?: string };
      try {
        profile = await getGoogleGmailProfile(fresh.access_token);
      } catch (error) {
        if (!(error instanceof GoogleApiError) || error.status !== 401) throw error;
        fresh = await refreshGoogleAccessToken(fresh, config);
        await saveGoogleGmailCredentials(context.userId, fresh, context.supabase);
        profile = await getGoogleGmailProfile(fresh.access_token);
      }
      return { connected: true as const, email: profile.emailAddress ?? credentials.email };
    } catch (error) {
      if (error instanceof GoogleTokenError && error.providerCode === "invalid_grant") {
        return { connected: false as const, reconnectRequired: true };
      }
      throw error instanceof Error ? error : new Error("Couldn't check the Gmail connection.");
    }
  });

export const disconnectGmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const credentials = await loadGoogleGmailCredentials(context.userId, context.supabase);
    if (credentials) {
      try {
        await revokeGoogleToken(credentials.refresh_token);
      } catch (error) {
        console.error("Google token revocation request failed during Gmail disconnection.", error);
      }
    }
    await deleteGoogleGmailCredentials(context.userId, context.supabase);
    return { ok: true };
  });

export type GmailInternshipMessage = {
  id: string;
  from: string;
  subject: string;
  date: string;
  snippet: string;
};

export const getGmailInternshipMessages = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const credentials = await loadGoogleGmailCredentials(context.userId, context.supabase);
    if (!credentials) {
      return { connected: false as const, messages: [] as GmailInternshipMessage[] };
    }

    const config = getGoogleConfig();
    try {
      let fresh = await ensureFreshGoogleCredentials(
        context.userId,
        credentials,
        config,
        context.supabase,
      );
      let messages: GmailInternshipMessage[];
      try {
        messages = await listGoogleInternshipMessages(fresh.access_token);
      } catch (error) {
        if (!(error instanceof GoogleApiError) || error.status !== 401) throw error;
        fresh = await refreshGoogleAccessToken(fresh, config);
        await saveGoogleGmailCredentials(context.userId, fresh, context.supabase);
        messages = await listGoogleInternshipMessages(fresh.access_token);
      }
      return { connected: true as const, messages };
    } catch (error) {
      if (error instanceof GoogleTokenError && error.providerCode === "invalid_grant") {
        return {
          connected: false as const,
          reconnectRequired: true,
          messages: [] as GmailInternshipMessage[],
        };
      }
      throw error instanceof Error ? error : new Error("Couldn't read Gmail messages.");
    }
  });
