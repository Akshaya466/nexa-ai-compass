import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ExternalLink, Newspaper, Search, TrendingUp } from "lucide-react";

import { Panel, StatTile, Tag } from "@/components/nexa/primitives";
import { PageHeader } from "@/components/layout/page-header";
import { supabase } from "@/integrations/supabase/client";
import { fetchTrendingNews, type NewsArticle } from "@/lib/news.functions";
import { cn } from "@/lib/utils";

const TOPICS = [
  "AI",
  "Artificial Intelligence",
  "Generative AI",
  "Python",
  "React",
  "Full Stack Development",
  "Cybersecurity",
  "Cloud Computing",
];

export const Route = createFileRoute("/trending")({
  head: () => ({
    meta: [
      { title: "Trending Topics — Nexa" },
      { name: "description", content: "Live technology and AI news on the topics you care about." },
      { property: "og:title", content: "Trending Topics — Nexa" },
      { property: "og:description", content: "Real-time tech and AI headlines, filtered by topic." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TrendingPage,
});

function formatDate(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function TrendingPage() {
  const [topic, setTopic] = useState("AI");
  const [input, setInput] = useState("");
  const fetchNews = useServerFn(fetchTrendingNews);

  const sessionQuery = useQuery({
    queryKey: ["session"],
    queryFn: async () => (await supabase.auth.getSession()).data.session,
  });
  const signedIn = !!sessionQuery.data;

  const newsQuery = useQuery({
    queryKey: ["trending-news", topic],
    queryFn: () => fetchNews({ data: { topic } }),
    enabled: signedIn,
    staleTime: 10 * 60 * 1000,
    retry: false,
  });

  const articles = newsQuery.data?.articles ?? [];
  const error = newsQuery.data?.error ?? (newsQuery.error ? (newsQuery.error as Error).message : null);
  const sources = new Set(articles.map((a) => a.source)).size;

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    const t = input.trim();
    if (t) setTopic(t);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Trending"
        title="What's moving in tech"
        description="Live headlines on the technology and AI topics you follow."
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <StatTile icon={Newspaper} label="Articles" value={`${articles.length}`} hint={topic} />
        <StatTile icon={TrendingUp} label="Sources" value={`${sources}`} hint="Publishers" />
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {TOPICS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTopic(t)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs transition-colors",
                topic === t
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {t}
            </button>
          ))}
        </div>
        <form onSubmit={onSearch} className="flex max-w-md gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={80}
              placeholder="Search any tech topic…"
              className="w-full rounded-xl border border-border bg-secondary/40 py-2 pl-9 pr-3 text-sm outline-none focus:border-primary"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground"
          >
            Search
          </button>
        </form>
      </div>

      <Panel title={`Latest on ${topic}`} hint="Powered by GNews">
        {sessionQuery.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : !signedIn ? (
          <p className="text-sm text-muted-foreground">
            <Link to="/auth" className="text-primary">Sign in</Link> to see trending news.
          </p>
        ) : newsQuery.isLoading ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="panel h-48 animate-pulse bg-secondary/30" />
            ))}
          </div>
        ) : error ? (
          <div className="space-y-2">
            <p className="text-sm text-destructive">{error}</p>
            <button type="button" onClick={() => newsQuery.refetch()} className="text-xs text-primary">
              Try again
            </button>
          </div>
        ) : articles.length === 0 ? (
          <p className="text-sm text-muted-foreground">No articles found for this topic.</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {articles.map((a) => (
              <ArticleCard key={a.url} article={a} />
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}

function ArticleCard({ article }: { article: NewsArticle }) {
  return (
    <a
      href={article.url}
      target="_blank"
      rel="noopener noreferrer"
      className="panel hover-lift flex flex-col overflow-hidden"
    >
      {article.image && (
        <img src={article.image} alt="" loading="lazy" className="h-36 w-full object-cover" />
      )}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Tag>{article.source}</Tag>
          <span className="text-xs text-muted-foreground">{formatDate(article.publishedAt)}</span>
        </div>
        <h3 className="mt-2 text-sm font-semibold leading-snug">{article.title}</h3>
        {article.description && (
          <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-muted-foreground">
            {article.description}
          </p>
        )}
        <span className="mt-auto inline-flex items-center gap-1 pt-3 text-xs text-primary">
          Read article <ExternalLink className="size-3" />
        </span>
      </div>
    </a>
  );
}
