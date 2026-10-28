import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Inbox, Mail, Search } from "lucide-react";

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
  const [search, setSearch] = useState("");

  const all = buildOpenings(query.data ?? [], gmail.data);
  const list = all.filter(
    (opening) =>
      opening.href &&
      (filter === "All" ||
        opening.saved?.status === filter ||
        (filter === "New" && opening.email && !opening.saved)) &&
      [
        opening.saved?.role,
        opening.saved?.company,
        opening.saved?.location,
        opening.saved?.mode,
        opening.email?.role,
        opening.email?.company,
        opening.email?.location,
        opening.email?.sourceEmail,
      ].some((value) => value?.toLowerCase().includes(search.trim().toLowerCase()) ?? false),
  );
  const loading = sessionQuery.isLoading || (signedIn && (query.isLoading || gmail.isLoading));
  const unlinkedSavedCount = all.filter((opening) => opening.saved && !opening.href).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Internships"
        description="Explore opportunities from your saved listings and connected inbox."
      />

      <Panel
        title="All openings"
        hint={`${list.length} ${list.length === 1 ? "opportunity" : "opportunities"}`}
        action={
          <div className="flex flex-wrap justify-end gap-1">
            {filters.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                aria-pressed={filter === f}
                className={cn(
                  "rounded-full px-3 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  filter === f
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                )}
              >
                {f}
              </button>
            ))}
          </div>
        }
      >
        <label className="relative mb-4 block w-full sm:max-w-xs">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search roles or companies"
            aria-label="Search internships"
            className="h-9 w-full rounded-lg border border-input bg-background/60 pl-9 pr-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary"
          />
        </label>
        {loading ? (
          <div className="grid gap-3 md:grid-cols-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-36 w-full rounded-xl" />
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
            <p className="text-sm text-muted-foreground">
              {search
                ? "No opportunities match your search."
                : "No linkable internship openings found."}
            </p>
            <p className="max-w-sm text-xs text-muted-foreground/70">
              {search
                ? "Try another role, company, or location."
                : "Connect Gmail or save an opening with a genuine application link to see it here."}
            </p>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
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
        <ul className="divide-y divide-border/70">
          {data.messages.map((message, index) => {
            const content = (
              <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary/70 text-muted-foreground">
                  <Mail aria-hidden="true" className="size-4" />
                </span>
                <div className="min-w-0">
                  <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                    <p className="truncate text-sm font-medium">
                      {message.subject || "Email update"}
                    </p>
                    <span className="truncate text-xs text-muted-foreground">{message.from}</span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground/80">
                    {message.snippet}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {message.date && !Number.isNaN(new Date(message.date).getTime())
                    ? new Date(message.date).toLocaleDateString()
                    : ""}
                </span>
              </div>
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
