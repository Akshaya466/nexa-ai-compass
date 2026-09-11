import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUp, Bot, Loader2, Square, User } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { Panel } from "@/components/nexa/primitives";
import { Button } from "@/components/ui/button";
import { getSuggestedPrompts } from "@/services/nexa";
import {
  greetingContent,
  listChatMessages,
  sendChatMessage,
  type ChatMessage,
} from "@/services/chat";
import { cn } from "@/lib/utils";


export const Route = createFileRoute("/chat")({
  head: () => ({
    meta: [
      { title: "AI Chat — Nexa" },
      {
        name: "description",
        content:
          "Ask Nexa to plan your day, explain a CSE concept, or review your internship shortlist in a clean chat interface.",
      },
      { property: "og:title", content: "AI Chat — Nexa" },
      {
        property: "og:description",
        content: "Plan, learn and decide with your personal student assistant.",
      },
    ],
  }),
  component: ChatPage,
});

/** Minimal renderer for the markdown subset the assistant replies use. */
function RichText({ text }: { text: string }) {
  const inline = (line: string) =>
    line.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith("**") && part.endsWith("**") ? (
        <strong key={i} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      ) : (
        <span key={i}>{part}</span>
      ),
    );

  const blocks = text.split("\n\n");

  return (
    <div className="space-y-3 text-sm leading-relaxed text-foreground/85">
      {blocks.map((block, bi) => {
        const lines = block.split("\n").filter((l) => l.trim().length > 0);
        return (
          <div key={bi} className="space-y-1.5">
            {lines.map((line, li) => {
              const trimmed = line.trim();
              if (trimmed.startsWith("- ")) {
                return (
                  <div key={li} className="flex gap-2">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                    <span className="min-w-0">{inline(trimmed.slice(2))}</span>
                  </div>
                );
              }
              const ordered = /^(\d+)\.\s+(.*)$/.exec(trimmed);
              if (ordered) {
                return (
                  <div key={li} className="flex gap-2">
                    <span className="shrink-0 font-display text-xs text-primary">
                      {ordered[1]}
                    </span>
                    <span className="min-w-0">{inline(ordered[2] ?? "")}</span>
                  </div>
                );
              }
              const heading = /^\*\*(.+)\*\*$/.exec(trimmed);
              if (heading) {
                return (
                  <p key={li} className="pt-1 font-display text-sm font-semibold text-foreground">
                    {heading[1]}
                  </p>
                );
              }
              return <p key={li}>{inline(trimmed)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}

function ChatPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([greeting]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, pending]);

  const submit = async (raw: string) => {
    const text = raw.trim();
    if (!text || pending) return;
    setInput("");
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", content: text, createdAt: Date.now() },
    ]);
    setPending(true);
    const reply = await sendMessage(text);
    setMessages((prev) => [
      ...prev,
      { id: `a-${Date.now()}`, role: "assistant", content: reply, createdAt: Date.now() },
    ]);
    setPending(false);
  };

  return (
    <div className="flex min-h-[calc(100svh-7rem)] flex-col gap-5">
      <PageHeader
        eyebrow="AI Chat"
        title="Ask Nexa"
        description="Mock responses for now — the same interface will talk to a live model later."
      />

      <div className="panel flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="scrollbar-slim flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
          {messages.map((m) => (
            <div
              key={m.id}
              className={cn(
                "flex animate-fade-in gap-3",
                m.role === "user" ? "justify-end" : "justify-start",
              )}
            >
              {m.role === "assistant" && (
                <div className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
                  <Bot className="size-4" />
                </div>
              )}
              <div className={cn("min-w-0", m.role === "user" ? "max-w-[85%]" : "max-w-[46rem]")}>
                {m.role === "user" ? (
                  <div className="rounded-2xl rounded-tr-sm bg-primary px-4 py-2.5 text-sm text-primary-foreground">
                    {m.content}
                  </div>
                ) : (
                  <RichText text={m.content} />
                )}
              </div>
              {m.role === "user" && (
                <div className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-border bg-secondary">
                  <User className="size-4 text-muted-foreground" />
                </div>
              )}
            </div>
          ))}

          {pending && (
            <div className="flex items-center gap-3">
              <div className="grid size-8 shrink-0 place-items-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
                <Bot className="size-4" />
              </div>
              <span className="animate-pulse text-sm text-muted-foreground">Nexa is thinking…</span>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <div className="border-t border-border p-4 sm:p-5">
          <div className="scrollbar-slim mb-3 flex gap-2 overflow-x-auto pb-1">
            {getSuggestedPrompts().map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => submit(p)}
                className="shrink-0 rounded-full border border-border bg-secondary/50 px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
              >
                {p}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit(input);
            }}
            className="flex items-end gap-2 rounded-2xl border border-border bg-background/60 p-2"
          >
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void submit(input);
                }
              }}
              rows={1}
              placeholder="Ask about your routine, courses, projects or a concept…"
              className="scrollbar-slim max-h-40 min-h-10 flex-1 resize-none bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground"
            />
            <Button type="submit" size="icon" disabled={pending || !input.trim()} className="shrink-0">
              {pending ? <Square className="size-4" /> : <ArrowUp className="size-4" />}
              <span className="sr-only">Send</span>
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
