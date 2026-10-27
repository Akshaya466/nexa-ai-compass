import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/oauth/gmail/return")({
  head: () => ({
    meta: [
      { title: "Finishing Gmail connection — Nexa" },
      { name: "description", content: "Completing your Gmail connection for Nexa." },
      { property: "og:title", content: "Finishing Gmail connection — Nexa" },
      { property: "og:description", content: "Completing your Gmail connection for Nexa." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: OAuthReturn,
});

function OAuthReturn() {
  const [message, setMessage] = useState("Finishing connection…");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const redirectUri = `${window.location.origin}${window.location.pathname}`;
    const notify = (
      type: "googleGmailOAuthComplete" | "googleGmailOAuthFailed",
      details: { code?: string; state?: string; error?: string } = {},
    ) => {
      window.opener?.postMessage(
        {
          type,
          ...details,
          redirectUri,
        },
        window.location.origin,
      );
      window.setTimeout(() => window.close(), 100);
    };

    if (params.has("error")) {
      setMessage("The Gmail connection did not complete. Please try again.");
      notify("googleGmailOAuthFailed");
      return;
    }
    const code = params.get("code");
    const state = params.get("state");
    if (!code || !state) {
      setMessage("Google did not return the information needed to finish Gmail setup.");
      notify("googleGmailOAuthFailed");
      return;
    }
    notify("googleGmailOAuthComplete", { code, state });
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <p className="text-sm text-muted-foreground">{message}</p>
    </main>
  );
}
