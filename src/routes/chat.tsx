import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUp, Bot, Loader2, Menu, Plus, Square, Trash2, User } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { Panel } from "@/components/nexa/primitives";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { getSuggestedPrompts } from "@/services/nexa";
import {
  createChatConversation,
  deleteChatConversation,
  generateConversationTitle,
  greetingContent,
  listChatConversations,
  listChatMessages,
  sendChatMessage,
  type ChatConversation,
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

const GREETING: ChatMessage = {
  id: "greeting",
  role: "assistant",
  content: greetingContent,
  createdAt: 0,
};

function ConversationList({
  conversations,
  activeConversationId,
  creating,
  onNewChat,
  onSelect,
  onDelete,
}: {
  conversations: ChatConversation[];
  activeConversationId: string | null;
  creating: boolean;
  onNewChat: () => void;
  onSelect: (conversationId: string) => void;
  onDelete: (conversationId: string) => void;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col p-3">
      <Button
        type="button"
        onClick={onNewChat}
        disabled={creating}
        className="mb-5 w-full justify-start rounded-xl bg-primary/15 text-primary shadow-none hover:bg-primary/25"
      >
        {creating ? <Loader2 className="animate-spin" /> : <Plus />}
        New Chat
      </Button>

      <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Recent
      </p>
      <div className="scrollbar-slim min-h-0 flex-1 space-y-1 overflow-y-auto">
        {conversations.map((conversation) => (
          <div
            key={conversation.id}
            className="group flex items-center gap-1"
          >
            <button
              type="button"
              title={conversation.title || "New conversation"}
              aria-current={activeConversationId === conversation.id ? "page" : undefined}
              onClick={() => onSelect(conversation.id)}
              className={cn(
                "min-w-0 flex-1 truncate rounded-lg px-3 py-2.5 text-left text-sm transition-colors",
                activeConversationId === conversation.id
                  ? "bg-primary/15 font-medium text-primary"
                  : "text-muted-foreground hover:bg-sidebar-accent hover:text-foreground",
              )}
            >
              {conversation.title || "New conversation"}
            </button>
            <button
              type="button"
              aria-label="Delete conversation"
              disabled={creating}
              onClick={(event) => {
                event.stopPropagation();
                onDelete(conversation.id);
              }}
              className="shrink-0 rounded-md p-1.5 text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100 focus:opacity-100"
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>
        ))}
        {conversations.length === 0 && (
          <p className="px-3 py-2 text-sm text-muted-foreground">
            Your conversations will appear here.
          </p>
        )}
      </div>
    </div>
  );
}

function ChatPage() {
  const [input, setInput] = useState("");
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [optimistic, setOptimistic] = useState<{
    conversationId: string;
    message: ChatMessage;
  } | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const initialConversationRequested = useRef<string | null>(null);
  const queryClient = useQueryClient();

  const loadConversations = useServerFn(listChatConversations);
  const createConversation = useServerFn(createChatConversation);
  const deleteConversation = useServerFn(deleteChatConversation);
  const loadMessages = useServerFn(listChatMessages);
  const send = useServerFn(sendChatMessage);

  // Signed-out visitors have no bearer token, so calling the protected server
  // function would throw. Resolve the session first and gate the chat on it.
  const sessionQuery = useQuery({
    queryKey: ["chat-session"],
    queryFn: async () => {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data } = await supabase.auth.getSession();
      return data.session?.user.id ?? null;
    },
    staleTime: 30_000,
  });

  const signedIn = Boolean(sessionQuery.data);

  const conversationsQuery = useQuery({
    queryKey: ["chat-conversations", sessionQuery.data],
    queryFn: () => loadConversations(),
    enabled: signedIn,
  });

  const historyQuery = useQuery({
    queryKey: ["chat-messages", sessionQuery.data, activeConversationId],
    queryFn: () =>
      activeConversationId
        ? loadMessages({ data: { conversationId: activeConversationId } })
        : Promise.resolve([]),
    enabled: signedIn && Boolean(activeConversationId),
  });

  const createConversationMutation = useMutation({
    mutationFn: () => createConversation(),
    onSuccess: async (conversation) => {
      queryClient.setQueryData<ChatConversation[]>(
        ["chat-conversations", sessionQuery.data],
        (current) => [
          conversation,
          ...(current ?? []).filter((item) => item.id !== conversation.id),
        ],
      );
      setActiveConversationId(conversation.id);
      setOptimistic(null);
      setSendError(null);
      await queryClient.invalidateQueries({
        queryKey: ["chat-conversations", sessionQuery.data],
      });
    },
  });
  const deleteConversationMutation = useMutation({
    mutationFn: (conversationId: string) =>
      deleteConversation({ data: { conversationId } }),
    onSuccess: (_result, conversationId) => {
      queryClient.setQueryData<ChatConversation[]>(
        ["chat-conversations", sessionQuery.data],
        (current) => (current ?? []).filter((item) => item.id !== conversationId),
      );

      if (activeConversationId === conversationId) {
        const remaining =
          queryClient.getQueryData<ChatConversation[]>([
            "chat-conversations",
            sessionQuery.data,
          ]) ?? [];
        if (remaining.length > 0) {
          setActiveConversationId(remaining[0]!.id);
        } else {
          createConversationMutation.mutate();
        }
      }

      setOptimistic(null);
      setSendError(null);
      void queryClient.invalidateQueries({
        queryKey: ["chat-conversations", sessionQuery.data],
      });
    },
    onError: (error: Error) => {
      setSendError(error.message || "Could not delete the conversation.");
    },
  });



  useEffect(() => {
    if (!signedIn || !conversationsQuery.isSuccess) return;

    const conversations = conversationsQuery.data;
    if (activeConversationId && conversations.some((item) => item.id === activeConversationId)) {
      return;
    }

    if (conversations.length > 0) {
      setActiveConversationId(conversations[0]!.id);
      return;
    }

    if (
      initialConversationRequested.current !== sessionQuery.data &&
      !createConversationMutation.isPending &&
      !createConversationMutation.isSuccess
    ) {
      initialConversationRequested.current = sessionQuery.data ?? null;
      createConversationMutation.mutate();
    }
  }, [
    activeConversationId,
    conversationsQuery.data,
    conversationsQuery.isSuccess,
    createConversationMutation,
    sessionQuery.data,
    signedIn,
  ]);

  const authError =
    (sessionQuery.isSuccess && !signedIn) ||
    /unauthorized/i.test(
      `${(conversationsQuery.error as Error | null)?.message ?? ""} ${(historyQuery.error as Error | null)?.message ?? ""} ${(createConversationMutation.error as Error | null)?.message ?? ""}`,
    );

  const sendMutation = useMutation({
    mutationFn: ({ content, conversationId }: { content: string; conversationId: string }) =>
      send({ data: { content, conversationId } }),
    onSuccess: async (result, variables) => {
      setOptimistic(null);
      queryClient.setQueryData<ChatConversation[]>(
        ["chat-conversations", sessionQuery.data],
        (current) =>
          current?.map((conversation) =>
            conversation.id === variables.conversationId
              ? { ...conversation, title: result.conversationTitle }
              : conversation,
          ),
      );
      await queryClient.invalidateQueries({
        queryKey: ["chat-messages", sessionQuery.data, variables.conversationId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["chat-conversations", sessionQuery.data],
      });
      // Nexa can change projects/courses/routine, so refresh the pages that read them.
      for (const key of [["projects"], ["courses"], ["routine_tasks"], ["profile"]]) {
        void queryClient.invalidateQueries({ queryKey: key });
      }
    },
    onError: (error: Error, variables) => {
      void queryClient.invalidateQueries({
        queryKey: ["chat-conversations", sessionQuery.data],
      });
      setOptimistic((current) =>
        current?.conversationId === variables.conversationId ? null : current,
      );
      if (variables.conversationId !== activeConversationId) return;
      setSendError(error.message || "The AI request failed. Please try again.");
    },
  });

  const messages = useMemo(() => {
    const stored = historyQuery.data ?? [];
    const base = stored.length > 0 ? stored : [GREETING];
    return optimistic?.conversationId === activeConversationId
      ? [...base, optimistic.message]
      : base;
  }, [activeConversationId, historyQuery.data, optimistic]);

  const pending = sendMutation.isPending;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, pending]);

  const submit = (raw: string) => {
    const text = raw.trim();
    if (!text || pending || !activeConversationId) return;
    setInput("");
    setSendError(null);
    setOptimistic({
      conversationId: activeConversationId,
      message: { id: `u-${Date.now()}`, role: "user", content: text, createdAt: Date.now() },
    });
    const conversationKey = ["chat-conversations", sessionQuery.data];
    const conversation = queryClient
      .getQueryData<ChatConversation[]>(conversationKey)
      ?.find((item) => item.id === activeConversationId);
    if (
      historyQuery.isSuccess &&
      !(historyQuery.data ?? []).some((message) => message.role === "user")
    ) {
      const title = generateConversationTitle(text);
      queryClient.setQueryData<ChatConversation[]>(conversationKey, (current) =>
        current?.map((item) =>
          item.id === activeConversationId ? { ...item, title } : item,
        ),
      );
    }
    sendMutation.mutate({ content: text, conversationId: activeConversationId });
  };

  const loading =
    sessionQuery.isLoading ||
    (signedIn &&
      (conversationsQuery.isLoading ||
        createConversationMutation.isPending ||
        (Boolean(activeConversationId) && historyQuery.isLoading)));

  if (
    authError ||
    conversationsQuery.isError ||
    historyQuery.isError ||
    createConversationMutation.isError
  ) {
    const loadError =
      conversationsQuery.error ??
      historyQuery.error ??
      createConversationMutation.error;
    return (
      <div className="flex flex-col gap-5">
        <PageHeader eyebrow="AI Chat" title="Ask Nexa" description="Your personal student assistant." />
        <Panel
          title={authError ? "Sign in to chat" : "Can't load your conversation"}
          hint="Something needs your attention"
        >
          <p className="text-sm text-muted-foreground">
            {authError
              ? "Your chats are saved to your account, so sign in to continue."
              : (loadError as Error | null)?.message ?? "Please try again."}
          </p>
          <div className="mt-4 flex gap-2">
            {authError ? (
              <Button asChild>
                <Link to="/auth">Sign in</Link>
              </Button>
            ) : createConversationMutation.isError ? (
              <Button onClick={() => createConversationMutation.mutate()}>Try again</Button>
            ) : (
              <Button
                onClick={() => {
                  void conversationsQuery.refetch();
                  if (activeConversationId) void historyQuery.refetch();
                }}
              >
                Try again
              </Button>
            )}
          </div>
        </Panel>
      </div>
    );
  }

  const conversations = conversationsQuery.data ?? [];
  const selectConversation = (conversationId: string) => {
    setActiveConversationId(conversationId);
    setOptimistic(null);
    setSendError(null);
    setMobileSidebarOpen(false);
  };
  const startNewChat = () => createConversationMutation.mutate();

  return (
    <div className="flex min-h-[calc(100svh-7rem)] gap-5">
      <aside className="hidden h-[calc(100svh-9rem)] w-64 shrink-0 flex-col overflow-hidden rounded-2xl border border-sidebar-border bg-sidebar md:flex">
        <div className="border-b border-sidebar-border px-4 py-4">
          <p className="font-display text-sm font-semibold">Your Chats</p>
        </div>
        <ConversationList
          conversations={conversations}
          activeConversationId={activeConversationId}
          creating={createConversationMutation.isPending}
          onNewChat={startNewChat}
          onSelect={selectConversation}
          onDelete={(conversationId) => deleteConversationMutation.mutate(conversationId)}
        />
      </aside>

      <Sheet open={mobileSidebarOpen} onOpenChange={setMobileSidebarOpen}>
        <SheetContent side="left" className="flex w-[min(20rem,85vw)] flex-col gap-0 border-sidebar-border bg-sidebar p-0">
          <SheetTitle className="border-b border-sidebar-border px-4 py-4 pr-12 font-display text-sm font-semibold">
            Your Chats
          </SheetTitle>
          <ConversationList
            conversations={conversations}
            activeConversationId={activeConversationId}
            creating={createConversationMutation.isPending}
            onNewChat={() => {
              startNewChat();
              setMobileSidebarOpen(false);
            }}
            onSelect={selectConversation}
            onDelete={(conversationId) => deleteConversationMutation.mutate(conversationId)}
          />
        </SheetContent>
      </Sheet>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col gap-5">
        <div className="flex items-start gap-3">
          <Button
            type="button"
            size="icon"
            variant="outline"
            aria-label="Open conversations"
            className="mt-1 shrink-0 md:hidden"
            onClick={() => setMobileSidebarOpen(true)}
          >
            <Menu />
          </Button>
          <div className="min-w-0 flex-1">
            <PageHeader
              eyebrow="AI Chat"
              title="Ask Nexa"
              description="Your conversations are saved to your account."
            />
          </div>
        </div>

      <div className="panel flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="scrollbar-slim flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
          {loading && (
            <div className="flex items-center gap-3">
              <div className="grid size-8 shrink-0 place-items-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
                <Loader2 className="size-4 animate-spin" />
              </div>
              <span className="text-sm text-muted-foreground">Loading your conversation…</span>
            </div>
          )}
          {!loading &&
            messages.map((m) => (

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
                <Loader2 className="size-4 animate-spin" />
              </div>
              <span className="animate-pulse text-sm text-muted-foreground">Nexa is thinking…</span>
            </div>
          )}

          {sendError && (
            <div className="flex gap-3">
              <div className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-destructive/30 bg-destructive/10 text-destructive">
                <Bot className="size-4" />
              </div>
              <div className="min-w-0 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
                {sendError}
              </div>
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
            <Button
              type="submit"
              size="icon"
              disabled={pending || loading || !activeConversationId || !input.trim()}
              className="shrink-0"
            >
              {pending ? <Square className="size-4" /> : <ArrowUp className="size-4" />}
              <span className="sr-only">Send</span>
            </Button>
          </form>
        </div>
      </div>
      </main>
    </div>
  );
}
