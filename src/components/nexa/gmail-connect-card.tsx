import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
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

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      queryClient.setQueryData(["auth-session"], session);
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient]);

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
      const result = await completeGmailConnection({ data: { code, state, redirectUri } });
      if (!result.ok) throw new Error("The server could not confirm the Gmail connection.");
      const connection = await queryClient.fetchQuery({
        queryKey: ["gmail-connection"],
        queryFn: () => getGmailConnection(),
        staleTime: 0,
      });
      if (!connection.connected) {
        throw new Error("Gmail credentials were saved, but the connection could not be verified.");
      }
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
  const connectedEmail =
    connectionQuery.data?.connected === true ? connectionQuery.data.email : undefined;
  const reconnect =
    connectionQuery.data !== undefined &&
    "reconnectRequired" in connectionQuery.data &&
    connectionQuery.data.reconnectRequired;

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
              : connectionQuery.isError
                ? "Couldn't verify the Gmail connection"
                : connectionQuery.isLoading
                  ? "Checking connection…"
                  : connected
                    ? connectedEmail
                      ? `Gmail connected · ${connectedEmail}`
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
