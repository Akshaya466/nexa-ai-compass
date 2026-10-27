import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Inbox, Mail } from "lucide-react";

import { getGmailInternshipMessages } from "@/lib/gmail.functions";

import { GmailInternshipCard, InternshipCard } from "@/components/nexa/cards";
import { Panel } from "@/components/nexa/primitives";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { listInternships, type InternshipRow } from "@/services/internships";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import type { GmailInternshipOpportunity } from "@/server/googleGmail.server";

export const Route = createFileRoute("/internships")({
  head: () => ({
    meta: [
      { title: "Internships — Nexa" },
      {
        name: "description",
        content:
          "Internship opportunities ranked by skill match, with stipend, deadline and application status badges.",
      },
      { property: "og:title", content: "Internships — Nexa" },
      {
        property: "og:description",
        content: "Openings ranked by how well they match your current skills.",
      },
    ],
  }),
  component: InternshipsPage,
});

const filters = ["All", "New", "Applied", "Shortlisted"] as const;

type GmailResponse = Awaited<ReturnType<typeof getGmailInternshipMessages>>;
type Opening = {
  key: string;
  saved?: InternshipRow | undefined;
  email?: GmailInternshipOpportunity | undefined;
  href?: string | undefined;
};

function safeExternalHref(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

function openingKey(role: string, company: string): string {
  return `${role} ${company}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function buildOpenings(savedRows: InternshipRow[], messages: GmailResponse | undefined): Opening[] {
  const openings = new Map<string, Opening>();
  for (const saved of savedRows) {
    const key = openingKey(saved.role, saved.company);
    const current = openings.get(key);
    openings.set(key, {
      ...current,
      key,
      saved: current?.saved ?? saved,
      href: current?.href ?? safeExternalHref(saved.apply_url),
    });
  }

  if (messages?.connected) {
    for (const message of messages.messages) {
      const email = message.opportunity;
      if (!email) continue;
      const key = openingKey(email.role, email.company);
      const existing = openings.get(key);
      const href =
        safeExternalHref(email.applicationUrl) ??
        existing?.href ??
        safeExternalHref(email.gmailUrl);
      openings.set(key, { ...existing, key, email, href });
    }
  }

  return [...openings.values()];
}

function InternshipsPage() {
  const queryClient = useQueryClient();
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
  const query = useQuery({
    queryKey: ["internships"],
    queryFn: listInternships,
    enabled: signedIn,
    retry: false,
  });
  const gmail = useQuery({
    queryKey: ["gmail-internship-messages"],
    queryFn: () => getGmailInternshipMessages(),
    enabled: signedIn,
    retry: false,
  });
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");

  const all = buildOpenings(query.data ?? [], gmail.data);
  const list = all.filter(
    (opening) =>
      opening.href &&
      (filter === "All" ||
        opening.saved?.status === filter ||
        (filter === "New" && opening.email && !opening.saved)),
  );
  const loading = sessionQuery.isLoading || (signedIn && (query.isLoading || gmail.isLoading));
  const unlinkedSavedCount = all.filter((opening) => opening.saved && !opening.href).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Internships"
        title="Opportunity pipeline"
        description="Nexa scores each posting against the skills your courses and projects already prove."
      />

      <Panel
        title="All openings"
        action={
          <div className="flex shrink-0 flex-wrap gap-1">
            {filters.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs transition-colors",
                  filter === f
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "border-border text-muted-foreground hover:bg-secondary/60",
                )}
              >
                {f}
              </button>
            ))}
          </div>
        }
      >
        {loading ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-32 w-full rounded-xl" />
            ))}
          </div>
        ) : !signedIn ? (
          <div className="py-10 text-center">
            <p className="text-sm text-muted-foreground">Sign in to view your internships.</p>
            <Link to="/auth" className="mt-2 inline-block text-sm font-medium text-primary">
              Go to sign in →
            </Link>
          </div>
        ) : query.isError && !gmail.data?.connected ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Couldn't load internships: {(query.error as Error).message}
          </p>
        ) : list.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center">
            <Inbox className="size-8 text-muted-foreground/50" />
            <p className="text-sm text-muted-foreground">No linkable internship openings found.</p>
            <p className="max-w-sm text-xs text-muted-foreground/70">
              Connect Gmail and look for an email that names an internship role and company.
              Openings need an application link or a source Gmail message to be listed.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {list.map((opening) => {
              if (!opening.href) return null;
              if (opening.email) {
                return (
                  <GmailInternshipCard
                    key={opening.key}
                    opportunity={opening.email}
                    href={opening.href}
                    saved={opening.saved}
                  />
                );
              }
              return opening.saved ? (
                <InternshipCard key={opening.key} item={opening.saved} href={opening.href} />
              ) : null;
            })}
          </div>
        )}
        {unlinkedSavedCount > 0 && (
          <p className="mt-4 text-xs text-muted-foreground">
            {unlinkedSavedCount} saved {unlinkedSavedCount === 1 ? "opening has" : "openings have"}{" "}
            no application URL or matching Gmail source, so it{" "}
            {unlinkedSavedCount === 1 ? "is" : "they are"} not shown as a clickable card.
          </p>
        )}
      </Panel>

      <GmailUpdatesPanel
        signedIn={signedIn}
        sessionLoading={sessionQuery.isLoading}
        data={gmail.data}
        isLoading={gmail.isLoading}
        error={gmail.error}
        isError={gmail.isError}
      />
    </div>
  );
}

function GmailUpdatesPanel({
  signedIn,
  sessionLoading,
  data,
  isLoading,
  error,
  isError,
}: {
  signedIn: boolean;
  sessionLoading: boolean;
  data: GmailResponse | undefined;
  isLoading: boolean;
  error: Error | null;
  isError: boolean;
}) {
  return (
    <Panel title="Email updates" hint="From your connected Gmail">
      {sessionLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      ) : !signedIn ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          Sign in to see internship emails from your Gmail.
        </p>
      ) : isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      ) : isError ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          {error instanceof Error ? error.message : "Gmail messages could not be loaded."}
        </p>
      ) : !data?.connected ? (
        <div className="flex flex-col items-center gap-2 py-8 text-center">
          <Mail className="size-7 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">
            {data && "reconnectRequired" in data && data.reconnectRequired
              ? "Your Gmail access needs to be renewed."
              : "Connect Gmail to see internship emails here."}
          </p>
          <Link to="/settings" className="text-sm font-medium text-primary">
            Go to Settings →
          </Link>
        </div>
      ) : data.messages.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          No internship-related emails in the last 90 days.
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {data.messages.map((message, index) => {
            const content = (
              <>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="truncate text-sm font-medium">
                    {message.subject || "Email update"}
                  </p>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {message.date ? new Date(message.date).toLocaleDateString() : ""}
                  </span>
                </div>
                <p className="truncate text-xs text-muted-foreground">{message.from}</p>
                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground/80">
                  {message.snippet}
                </p>
              </>
            );
            const href = message.id
              ? `https://mail.google.com/mail/u/0/#all/${encodeURIComponent(message.id)}`
              : undefined;

            return (
              <li
                key={message.id ?? `${message.subject}-${message.date}-${index}`}
                className="py-1"
              >
                {href ? (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open original Gmail message${message.subject ? `: ${message.subject}` : ""}`}
                    className="block cursor-pointer rounded-lg px-2 py-3 transition-colors hover:bg-secondary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {content}
                  </a>
                ) : (
                  <div className="px-2 py-3">{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
