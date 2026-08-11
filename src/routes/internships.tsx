import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Briefcase, CalendarClock, Sparkles } from "lucide-react";

import { InternshipCard } from "@/components/nexa/cards";
import { Panel, StatTile } from "@/components/nexa/primitives";
import { PageHeader } from "@/components/layout/page-header";
import { getInternships } from "@/services/nexa";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/internships")({
  head: () => ({
    meta: [
      { title: "Internships — Nexa" },
      {
        name: "description",
        content:
          "Internship openings ranked by skill match, with stipend, deadline and application status badges.",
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
  const all = getInternships();
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  const list = filter === "All" ? all : all.filter((i) => i.status === filter);
  const best = Math.max(...all.map((i) => i.match));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Internships"
        title="Opportunity pipeline"
        description="Nexa scores each posting against the skills your courses and projects already prove."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile icon={Briefcase} label="Open roles" value={`${all.length}`} />
        <StatTile icon={Sparkles} label="Best match" value={`${best}%`} hint="Zeta Labs" />
        <StatTile
          icon={CalendarClock}
          label="Closing soon"
          value={`${all.filter((i) => i.status === "New").length}`}
          hint="Within this week"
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
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((item) => (
            <InternshipCard key={item.id} item={item} />
          ))}
        </div>
      </Panel>
    </div>
  );
}
