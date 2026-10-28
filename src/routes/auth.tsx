import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { Panel } from "@/components/nexa/primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Nexa" },
      {
        name: "description",
        content:
          "Sign in to Nexa to upload and manage your private project files and internship documents.",
      },
      { property: "og:title", content: "Sign in — Nexa" },
      {
        property: "og:description",
        content: "Access your private Nexa file vault for projects and internships.",
      },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [googleBusy, setGoogleBusy] = useState(false);
  const oauthCallback = useRef(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const oauthError = params.get("error");
    const oauthErrorDescription = params.get("error_description");
    oauthCallback.current = params.has("code") || Boolean(oauthError);

    if (oauthError) {
      setMessage(
        oauthError === "access_denied"
          ? "Google sign-in was cancelled."
          : oauthErrorDescription?.replace(/\+/g, " ") || "Google sign-in could not be completed.",
      );
      window.history.replaceState({}, "", window.location.pathname);
    }

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session && oauthCallback.current) {
        oauthCallback.current = false;
        void navigate({ to: "/files", replace: true });
      }
    });

    if (oauthCallback.current && !oauthError) {
      supabase.auth
        .getSession()
        .then(({ data: sessionData, error }) => {
          if (error) {
            setMessage(error.message);
            return;
          }
          if (sessionData.session) {
            oauthCallback.current = false;
            void navigate({ to: "/files", replace: true });
            return;
          }
          setMessage("Google sign-in didn't return a session. Please try again.");
        })
        .catch((error: unknown) => {
          setMessage(
            error instanceof Error ? error.message : "Could not finish Google sign-in. Try again.",
          );
        });
    }

    return () => data.subscription.unsubscribe();
  }, [navigate]);

  async function signInWithGoogle() {
    setGoogleBusy(true);
    setMessage(null);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth`,
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) throw error;
    } catch (err) {
      setGoogleBusy(false);
      setMessage(err instanceof Error ? err.message : "Could not start Google sign-in.");
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/files` },
        });
        if (error) throw error;
        setMessage("Account created. Check your inbox to confirm, then sign in.");
        setMode("signin");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate({ to: "/files" });
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <PageHeader
        eyebrow="Account"
        title={mode === "signin" ? "Sign in to Nexa" : "Create your Nexa account"}
        description="One space for your studies, projects, and future."
      />
      <Panel title={mode === "signin" ? "Sign in" : "Sign up"} hint="Email and password">
        <div className="mb-4 grid gap-4">
          <Button
            type="button"
            variant="outline"
            className="w-full gap-2"
            disabled={busy || googleBusy}
            onClick={() => void signInWithGoogle()}
          >
            {googleBusy ? (
              "Redirecting to Google…"
            ) : (
              <>
                <GoogleLogo />
                Continue with Google
              </>
            )}
          </Button>
          <div className="flex items-center gap-3" aria-hidden="true">
            <span className="h-px flex-1 bg-border" />
            <span className="text-[11px] font-medium tracking-[0.16em] text-muted-foreground">
              OR
            </span>
            <span className="h-px flex-1 bg-border" />
          </div>
        </div>
        <form onSubmit={submit} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {message ? <p className="text-xs text-muted-foreground">{message}</p> : null}
          <Button type="submit" disabled={busy || googleBusy}>
            {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
          </Button>
          <button
            type="button"
            className="text-xs text-primary"
            disabled={busy || googleBusy}
            onClick={() => {
              setMessage(null);
              setMode(mode === "signin" ? "signup" : "signin");
            }}
          >
            {mode === "signin" ? "Need an account? Sign up" : "Already registered? Sign in"}
          </button>
        </form>
      </Panel>
    </div>
  );
}

function GoogleLogo() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="size-4">
      <path
        fill="#4285F4"
        d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11c-.5 2.5-2 4.6-4.2 6v5.1h6.8c4-3.7 6-9 6-14.8Z"
      />
      <path
        fill="#34A853"
        d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.8-5.1c-1.9 1.3-4.1 2-6.7 2-5.2 0-9.6-3.5-11.2-8.2H5.8v5.3C9.2 39.8 16.1 44 24 44Z"
      />
      <path fill="#FBBC05" d="M12.8 27.9a12 12 0 0 1 0-7.8v-5.3H5.8a20 20 0 0 0 0 18.4l7-5.3Z" />
      <path
        fill="#EA4335"
        d="M24 11.9c3 0 5.7 1 7.8 3.1l5.9-5.9C34.1 5.8 29.5 4 24 4 16.1 4 9.2 8.2 5.8 14.8l7 5.3c1.6-4.7 6-8.2 11.2-8.2Z"
      />
    </svg>
  );
}
