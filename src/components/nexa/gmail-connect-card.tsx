import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Mail } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import {
  completeGmailConnection,
  disconnectGmail,
  getGmailConnection,
  startGmailConnect,
} from "@/lib/gmail.functions";

function waitForOAuthCompletion(popup: Window) {
  return new Promise<{ code: string; state: string; redirectUri: string }>((resolve, reject) => {
    const cleanup = () => {
      window.removeEventListener("message", onMessage);
      window.clearInterval(poll);
    };
    const onMessage = (event: MessageEvent) => {
      const type = event.data?.type;
      if (
        event.origin !== window.location.origin ||
        event.source !== popup ||
        (type !== "googleGmailOAuthComplete" && type !== "googleGmailOAuthFailed")
      )
        return;
      cleanup();
      if (type === "googleGmailOAuthComplete") {
        if (
          typeof event.data?.code === "string" &&
          typeof event.data?.state === "string" &&
          typeof event.data?.redirectUri === "string"
        ) {
          resolve({
            code: event.data.code,
            state: event.data.state,
            redirectUri: event.data.redirectUri,
          });
        } else {
          reject(new Error("Google returned incomplete Gmail authorization details."));
        }
        return;
      }
      popup.close();
      reject(new Error("The Gmail connection failed."));
    };
    window.addEventListener("message", onMessage);
    const poll = window.setInterval(() => {
      if (!popup.closed) return;
      cleanup();
      reject(new Error("The Gmail window was closed before finishing."));
    }, 500);
  });
}

export function GmailConnectCard() {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);

  const sessionQuery = useQuery({
    queryKey: ["auth-session"],
    queryFn: async () => (await supabase.auth.getSession()).data.session,
    retry: false,
  });
  const signedIn = Boolean(sessionQuery.data);

  const connectionQuery = useQuery({
    queryKey: ["gmail-connection"],
    queryFn: () => getGmailConnection(),
    enabled: signedIn,
    retry: false,
  });

  const connect = async () => {
    const popup = window.open("", "nexa-gmail-oauth", "width=600,height=720");
    if (!popup) {
      toast.error("Allow pop-ups for this site, then try again.");
      return;
    }
    setBusy(true);
    try {
      const { authorizationUrl } = await startGmailConnect();
      const completion = waitForOAuthCompletion(popup);
      popup.location.href = authorizationUrl;
      const { code, state, redirectUri } = await completion;
      await completeGmailConnection({ data: { code, state, redirectUri } });
      await queryClient.invalidateQueries({ queryKey: ["gmail-connection"] });
      await queryClient.invalidateQueries({ queryKey: ["gmail-internship-messages"] });
      toast.success(reconnect ? "Gmail reconnected" : "Gmail connected");
    } catch (error) {
      popup.close();
      toast.error(error instanceof Error ? error.message : "Could not connect Gmail.");
    } finally {
      setBusy(false);
    }
  };

  const disconnect = useMutation({
    mutationFn: () => disconnectGmail(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["gmail-connection"] });
      await queryClient.invalidateQueries({ queryKey: ["gmail-internship-messages"] });
      toast.success("Gmail disconnected");
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Could not disconnect Gmail."),
  });

  const connected = connectionQuery.data?.connected === true;
  const reconnect = connectionQuery.data?.reconnectRequired === true;

  return (
    <div className="rounded-xl border border-border bg-secondary/40 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-medium">
            <Mail className="h-4 w-4 text-muted-foreground" aria-hidden />
            Gmail
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {!signedIn
              ? "Sign in to Nexa to connect Gmail"
              : connectionQuery.isLoading
                ? "Checking connection…"
                : connected
                  ? connectionQuery.data?.email
                    ? `Gmail connected · ${connectionQuery.data.email}`
                    : "Gmail connected"
                  : reconnect
                    ? "Your Gmail access needs to be renewed"
                    : "Not connected"}
          </p>
        </div>
      </div>

      <div className="mt-4">
        {connected ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => disconnect.mutate()}
            disabled={disconnect.isPending}
          >
            {disconnect.isPending ? "Disconnecting…" : "Disconnect Gmail"}
          </Button>
        ) : (
          <Button size="sm" onClick={connect} disabled={!signedIn || busy}>
            {busy ? "Connecting…" : reconnect ? "Reconnect Gmail" : "Connect Gmail"}
          </Button>
        )}
      </div>
    </div>
  );
}
