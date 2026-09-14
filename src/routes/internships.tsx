import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Briefcase, CalendarClock, Inbox, Sparkles } from "lucide-react";

import { InternshipCard } from "@/components/nexa/cards";
import { Panel, StatTile } from "@/components/nexa/primitives";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { listInternships, type InternshipRow } from "@/services/internships";
import { cn } from "@/lib/utils";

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
  const unauthenticated =
    query.isError && /sign in/i.test((query.error as Error)?.message ?? "");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Internships"
        title="Opportunity pipeline"
        description="Nexa scores each posting against the skills your courses and projects already prove."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile
          icon={Briefcase}
          label="Open roles"
          value={query.isLoading ? "—" : `${all.length}`}
        />
        <StatTile
          icon={Sparkles}
          label="Best match"
          value={query.isLoading ? "—" : `${best}%`}
          hint={all.length ? "Top scored posting" : "No postings yet"}
        />
        <StatTile
          icon={CalendarClock}
          label="New postings"
          value={query.isLoading ? "—" : `${all.filter((i) => i.status === "New").length}`}
          hint="Waiting on your application"
        />
      </div>

      <Panel
        title="All openings"
        hint={`${list.length} shown`}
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
            <p className="text-sm text-muted-foreground">
              No internship opportunities found yet.
            </p>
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
    </div>
  );
}
