import { createFileRoute } from "@tanstack/react-router";
import { Flame, TrendingUp } from "lucide-react";

import { TrendCard } from "@/components/nexa/cards";
import { Panel, StatTile } from "@/components/nexa/primitives";
import { PageHeader } from "@/components/layout/page-header";
import { getTrends } from "@/services/nexa";

export const Route = createFileRoute("/trending")({
  head: () => ({
    meta: [
      { title: "Trending Topics — Nexa" },
      {
        name: "description",
        content:
          "What's heating up in CSE right now, why it matters for your portfolio, and the keywords to search.",
      },
      { property: "og:title", content: "Trending Topics — Nexa" },
      {
        property: "og:description",
        content: "Tech topics worth your time this week, with the reason attached.",
      },
    ],
  }),
  component: TrendingPage,
});

function TrendingPage() {
  const trends = getTrends();
  const hot = trends.filter((t) => t.heat === "Hot");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Trending"
        title="What's moving in tech"
        description="Each topic comes with the reason it matters to you — not just the buzzword."
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <StatTile icon={TrendingUp} label="Tracked topics" value={`${trends.length}`} />
        <StatTile icon={Flame} label="Hot right now" value={`${hot.length}`} hint="High signal" />
      </div>

      <Panel title="This week" hint="Curated for a CSE student">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {trends.map((trend) => (
            <TrendCard key={trend.id} trend={trend} />
          ))}
        </div>
      </Panel>
    </div>
  );
}
