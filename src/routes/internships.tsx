import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Briefcase, CalendarClock, Inbox, Mail, Sparkles } from "lucide-react";

import { getGmailInternshipMessages } from "@/lib/gmail.functions";

import { InternshipCard } from "@/components/nexa/cards";
import { Panel, StatTile } from "@/components/nexa/primitives";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { listInternships, type InternshipRow } from "@/services/internships";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";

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

function InternshipsPage() {
  const query = useQuery({
    queryKey: ["internships"],
    queryFn: listInternships,
    retry: false,
  });
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");

  const all: InternshipRow[] = query.data ?? [];
  const list = filter === "All" ? all : all.filter((i) => i.status === filter);
  const best = all.length ? Math.max(...all.map((i) => i.match_score)) : 0;
  const unauthenticated = query.isError && /sign in/i.test((query.error as Error)?.message ?? "");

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
        {query.isLoading ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-32 w-full rounded-xl" />
            ))}
          </div>
        ) : unauthenticated ? (
          <div className="py-10 text-center">
            <p className="text-sm text-muted-foreground">Sign in to view your internships.</p>
            <Link to="/auth" className="mt-2 inline-block text-sm font-medium text-primary">
              Go to sign in →
            </Link>
          </div>
        ) : query.isError ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Couldn't load internships: {(query.error as Error).message}
          </p>
        ) : list.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center">
            <Inbox className="size-8 text-muted-foreground/50" />
            <p className="text-sm text-muted-foreground">No internship opportunities found yet.</p>
            <p className="max-w-sm text-xs text-muted-foreground/70">
              When Nexa finds real postings that match your skills, they'll appear here.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {list.map((item) => (
              <InternshipCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </Panel>

      <GmailUpdatesPanel />
    </div>
  );
}

function GmailUpdatesPanel() {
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
  const gmail = useQuery({
    queryKey: ["gmail-internship-messages"],
    queryFn: () => getGmailInternshipMessages(),
    enabled: signedIn,
    retry: false,
  });
  const data = gmail.data;

  return (
    <Panel title="Email updates" hint="From your connected Gmail">
      {sessionQuery.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      ) : !signedIn ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          Sign in to see internship emails from your Gmail.
        </p>
      ) : gmail.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      ) : gmail.isError ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          {(gmail.error as Error).message}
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
          {data.messages.map((m) => (
            <li key={m.id} className="py-3">
              <div className="flex items-baseline justify-between gap-3">
                <p className="truncate text-sm font-medium">{m.subject}</p>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {m.date ? new Date(m.date).toLocaleDateString() : ""}
                </span>
              </div>
              <p className="truncate text-xs text-muted-foreground">{m.from}</p>
              <p className="mt-1 line-clamp-2 text-xs text-muted-foreground/80">{m.snippet}</p>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
