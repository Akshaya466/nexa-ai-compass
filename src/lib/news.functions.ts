import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type NewsArticle = {
  title: string;
  description: string | null;
  source: string;
  url: string;
  image: string | null;
  publishedAt: string;
};

export type NewsResult = { articles: NewsArticle[]; error: string | null };

type GNewsArticle = {
  title?: string;
  description?: string | null;
  url?: string;
  image?: string | null;
  publishedAt?: string;
  source?: { name?: string };
};

// fetch-trending-news: authenticated server-side proxy to GNews. The API key never leaves the server.
export const fetchTrendingNews = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ topic: z.string().trim().min(1).max(80) }).parse(input),
  )
  .handler(async ({ data }): Promise<NewsResult> => {
    const apiKey = process.env["GNEWS_API_KEY"];
    if (!apiKey) return { articles: [], error: "News service is not configured yet (missing GNews API key)." };

    const params = new URLSearchParams({
      q: `"${data.topic.replace(/"/g, "")}"`,
      lang: "en",
      max: "12",
      sortby: "publishedAt",
      apikey: apiKey,
    });

    try {
      const res = await fetch(`https://gnews.io/api/v4/search?${params}`);
      if (!res.ok) {
        console.error("GNews error", res.status, await res.text().catch(() => ""));
        if (res.status === 429 || res.status === 403)
          return { articles: [], error: "Daily news limit reached. Try again later." };
        if (res.status === 401) return { articles: [], error: "The GNews API key is invalid." };
        return { articles: [], error: "Couldn't load news right now." };
      }
      const json = (await res.json()) as { articles?: GNewsArticle[] };
      const articles = (json.articles ?? [])
        .filter((a) => a.title && a.url && a.publishedAt)
        .map((a) => ({
          title: a.title!,
          description: a.description ?? null,
          source: a.source?.name ?? "Unknown",
          url: a.url!,
          image: a.image ?? null,
          publishedAt: a.publishedAt!,
        }));
      return { articles, error: null };
    } catch (e) {
      console.error("GNews fetch failed", e);
      return { articles: [], error: "Couldn't reach the news service." };
    }
  });
