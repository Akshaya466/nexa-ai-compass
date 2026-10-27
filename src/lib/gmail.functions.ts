import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  createGoogleOAuthState,
  deleteGoogleGmailCredentials,
  ensureFreshGoogleCredentials,
  ensureGmailReadScope,
  exchangeGoogleCode,
  getGoogleOAuthSigningKey,
  GoogleApiError,
  GoogleTokenError,
  isValidGoogleOAuthState,
  listGoogleInternshipMessages,
  loadGoogleGmailCredentials,
  logGmailFailure,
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

async function withGmailDiagnostics<T>(
  handler: (setStage: (stage: string) => void) => Promise<T>,
): Promise<T> {
  let stage = "initialize";
  try {
    return await handler((nextStage) => {
      stage = nextStage;
    });
  } catch (error) {
    logGmailFailure(stage, error);
    throw error;
  }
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
  .handler(async ({ data, context }) =>
    withGmailDiagnostics(async (setStage) => {
      const signingKey = getSigningKey();
      if (!isValidGoogleOAuthState(data.state, context.userId, signingKey)) {
        throw new Error("The Gmail authorization could not be verified. Please connect again.");
      }
      const config = getGoogleConfig();
      setStage("load_existing_credentials");
      const previous = await loadGoogleGmailCredentials(context.userId, context.supabase);
      setStage("exchange_authorization_code");
      const token = await exchangeGoogleCode(data.code, data.redirectUri, config);
      if (!token.scopes.includes(GOOGLE_GMAIL_SCOPE)) {
        throw new GoogleTokenError("Gmail read permission was not granted.", "insufficient_scope");
      }
      const refreshToken = token.refreshToken ?? previous?.refresh_token;
      if (!refreshToken) {
        throw new GoogleTokenError(
          "Google did not provide offline Gmail access. Please reconnect and approve access.",
          "missing_refresh_token",
        );
      }
      setStage("verify_google_account");
      const userInfoResponse = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
        headers: { Authorization: `Bearer ${token.accessToken}` },
      });
      if (!userInfoResponse.ok) {
        throw new GoogleApiError(
          "Couldn't verify the connected Google account.",
          userInfoResponse.status,
        );
      }
      const userInfo = (await userInfoResponse.json()) as {
        email?: string;
        email_verified?: boolean;
      };
      if (!userInfo.email || userInfo.email_verified === false) {
        throw new Error("Google didn't return a verified email address for this account.");
      }
      if (
        !token.refreshToken &&
        previous &&
        previous.email.toLowerCase() !== userInfo.email.toLowerCase()
      ) {
        throw new GoogleTokenError(
          "Google did not provide a refresh token for the selected account. Please reconnect Gmail.",
          "missing_refresh_token",
        );
      }

      setStage("save_credentials");
      await saveGoogleGmailCredentials(
        context.userId,
        {
          access_token: token.accessToken,
          refresh_token: refreshToken,
          expiry_date: token.expiresAt,
          email: userInfo.email,
          scopes: token.scopes,
        },
        context.supabase,
      );
      return { ok: true };
    }),
  );

export const getGmailConnection = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) =>
    withGmailDiagnostics(async (setStage) => {
      setStage("load_credentials");
      const credentials = await loadGoogleGmailCredentials(context.userId, context.supabase);
      if (!credentials) return { connected: false as const };

      setStage("refresh_credentials");
      const fresh = await ensureFreshGoogleCredentials(
        context.userId,
        credentials,
        getGoogleConfig(),
        context.supabase,
      );
      setStage("verify_gmail_scope");
      const scoped = await ensureGmailReadScope(context.userId, fresh, context.supabase);
      return { connected: true as const, email: scoped.email };
    }).catch((error: unknown) => {
      if (
        error instanceof GoogleTokenError &&
        (error.providerCode === "invalid_grant" || error.providerCode === "insufficient_scope")
      ) {
        return { connected: false as const, reconnectRequired: true };
      }
      throw new Error("Gmail connection could not be verified.");
    }),
  );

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
  .handler(async ({ context }) =>
    withGmailDiagnostics(async (setStage) => {
      setStage("load_credentials");
      const credentials = await loadGoogleGmailCredentials(context.userId, context.supabase);
      if (!credentials) {
        return { connected: false as const, messages: [] as GmailInternshipMessage[] };
      }

      setStage("refresh_credentials");
      let fresh = await ensureFreshGoogleCredentials(
        context.userId,
        credentials,
        getGoogleConfig(),
        context.supabase,
      );
      setStage("verify_gmail_scope");
      fresh = await ensureGmailReadScope(context.userId, fresh, context.supabase);
      setStage("list_messages");
      let messages: GmailInternshipMessage[];
      try {
        messages = await listGoogleInternshipMessages(fresh.access_token);
      } catch (error) {
        if (!(error instanceof GoogleApiError) || error.status !== 401) throw error;
        setStage("refresh_after_unauthorized");
        fresh = await refreshGoogleAccessToken(fresh, getGoogleConfig());
        await saveGoogleGmailCredentials(context.userId, fresh, context.supabase);
        setStage("retry_list_messages");
        messages = await listGoogleInternshipMessages(fresh.access_token);
      }
      return { connected: true as const, messages };
    }).catch((error: unknown) => {
      if (
        error instanceof GoogleTokenError &&
        (error.providerCode === "invalid_grant" || error.providerCode === "insufficient_scope")
      ) {
        return {
          connected: false as const,
          reconnectRequired: true,
          messages: [] as GmailInternshipMessage[],
        };
      }
      throw new Error("Gmail messages could not be loaded.");
    }),
  );
