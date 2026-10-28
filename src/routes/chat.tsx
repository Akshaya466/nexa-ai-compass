import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowUp,
  Bot,
  Loader2,
  MessageSquarePlus,
  Pencil,
  Square,
  Trash2,
  User,
} from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { Panel } from "@/components/nexa/primitives";
import { Button } from "@/components/ui/button";
import { getSuggestedPrompts } from "@/services/nexa";
import {
  createChatConversation,
  deleteChatConversation,
  listChatConversations,
  listChatMessages,
  renameChatConversation,
  sendChatMessage,
  type ChatConversation,
  type ChatMessage,
} from "@/services/chat";
import { cn } from "@/lib/utils";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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
                    <span className="shrink-0 font-display text-xs text-primary">{ordered[1]}</span>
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
  const [input, setInput] = useState("");
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [optimistic, setOptimistic] = useState<{
    conversationId: string;
    message: ChatMessage;
  } | null>(null);
  const [sendError, setSendError] = useState<{
    conversationId: string | null;
    message: string;
  } | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<ChatConversation | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ChatConversation | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  const loadConversations = useServerFn(listChatConversations);
  const createConversation = useServerFn(createChatConversation);
  const loadMessages = useServerFn(listChatMessages);
  const send = useServerFn(sendChatMessage);
  const rename = useServerFn(renameChatConversation);
  const remove = useServerFn(deleteChatConversation);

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
    queryKey: ["chat-conversations"],
    queryFn: () => loadConversations(),
    enabled: signedIn,
  });

  const authError =
    (sessionQuery.isSuccess && !signedIn) ||
    /unauthorized/i.test((conversationsQuery.error as Error | null)?.message ?? "");

  const conversations = useMemo(() => conversationsQuery.data ?? [], [conversationsQuery.data]);
  useEffect(() => {
    if (activeConversationId || conversationsQuery.isLoading) return;
    setActiveConversationId(conversations[0]?.id ?? null);
  }, [activeConversationId, conversations, conversationsQuery.isLoading]);

  const historyQuery = useQuery({
    queryKey: ["chat-messages", activeConversationId],
    queryFn: () => loadMessages({ data: { conversationId: activeConversationId! } }),
    enabled: signedIn && Boolean(activeConversationId),
  });

  const createMutation = useMutation({
    mutationFn: () => createConversation(),
    onSuccess: (conversation) => {
      queryClient.setQueryData<ChatConversation[]>(["chat-conversations"], (current = []) => [
        conversation,
        ...current,
      ]);
    },
    onError: (error: Error) => {
      setSendError({
        conversationId: activeConversationId,
        message: error.message || "Could not create a new chat.",
      });
    },
  });

  const sendMutation = useMutation({
    mutationFn: (variables: { content: string; conversationId: string }) =>
      send({ data: variables }),
    onSuccess: async (_result, variables) => {
      setOptimistic((current) =>
        current?.conversationId === variables.conversationId ? null : current,
      );
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["chat-messages", variables.conversationId],
        }),
        queryClient.invalidateQueries({ queryKey: ["chat-conversations"] }),
      ]);
      // Nexa can change projects/courses/routine, so refresh the pages that read them.
      for (const key of [["projects"], ["courses"], ["routine_tasks"], ["profile"]]) {
        void queryClient.invalidateQueries({ queryKey: key });
      }
    },
    onError: (error: Error, variables) => {
      setOptimistic((current) =>
        current?.conversationId === variables.conversationId ? null : current,
      );
      setSendError({
        conversationId: variables.conversationId,
        message: error.message || "The AI request failed. Please try again.",
      });
    },
  });

  const renameMutation = useMutation({
    mutationFn: (variables: { conversationId: string; title: string }) =>
      rename({ data: variables }),
    onSuccess: async (conversation) => {
      queryClient.setQueryData<ChatConversation[]>(["chat-conversations"], (current = []) =>
        current
          .map((item) => (item.id === conversation.id ? conversation : item))
          .sort((a, b) => b.updatedAt - a.updatedAt),
      );
      setRenameTarget(null);
    },
    onError: (error: Error) => setSendError({ conversationId: null, message: error.message }),
  });

  const deleteMutation = useMutation({
    mutationFn: (conversationId: string) => remove({ data: { conversationId } }),
    onSuccess: async (_result, conversationId) => {
      const remaining = (
        queryClient.getQueryData<ChatConversation[]>(["chat-conversations"]) ?? []
      ).filter((conversation) => conversation.id !== conversationId);
      queryClient.setQueryData(["chat-conversations"], remaining);
      if (activeConversationId === conversationId) {
        setActiveConversationId(remaining[0]?.id ?? null);
      }
      await queryClient.removeQueries({ queryKey: ["chat-messages", conversationId] });
      setDeleteTarget(null);
    },
    onError: (error: Error) => setSendError({ conversationId: null, message: error.message }),
  });

  const messages = useMemo(() => {
    const stored = historyQuery.data ?? [];
    const pendingMessage =
      optimistic?.conversationId === activeConversationId ? optimistic.message : null;
    return pendingMessage ? [...stored, pendingMessage] : stored;
  }, [activeConversationId, historyQuery.data, optimistic]);

  const pending =
    sendMutation.isPending && sendMutation.variables?.conversationId === activeConversationId;
  const visibleSendError =
    sendError &&
    (sendError.conversationId === activeConversationId || sendError.conversationId === null)
      ? sendError.message
      : null;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, pending]);

  const submit = async (raw: string) => {
    const text = raw.trim();
    if (!text || pending || createMutation.isPending) return;
    setInput("");
    setSendError(null);
    try {
      const conversationId = activeConversationId ?? (await createMutation.mutateAsync()).id;
      setActiveConversationId(conversationId);
      setOptimistic({
        conversationId,
        message: {
          id: `u-${Date.now()}`,
          role: "user",
          content: text,
          createdAt: Date.now(),
        },
      });
      sendMutation.mutate({ content: text, conversationId });
    } catch (error) {
      setSendError({
        conversationId: activeConversationId,
        message: error instanceof Error ? error.message : "Could not start a new chat.",
      });
    }
  };

  const startNewChat = () => {
    if (createMutation.isPending) return;
    setSendError(null);
    setOptimistic(null);
    createMutation.mutate(undefined, {
      onSuccess: (conversation) => {
        setActiveConversationId(conversation.id);
        setHistoryOpen(false);
      },
    });
  };

  const loading =
    sessionQuery.isLoading ||
    (signedIn &&
      (conversationsQuery.isLoading ||
        (Boolean(activeConversationId) &&
          historyQuery.isLoading &&
          optimistic?.conversationId !== activeConversationId)));

  if (authError || conversationsQuery.isError) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader eyebrow="AI Chat" title="Ask Nexa" />
        <Panel
          title={authError ? "Sign in to chat" : "Can't load your conversation"}
          hint="Something needs your attention"
        >
          <p className="text-sm text-muted-foreground">
            {authError
              ? "Your conversations are saved to your account, so sign in to continue."
              : ((conversationsQuery.error as Error | null)?.message ?? "Please try again.")}
          </p>
          <div className="mt-4 flex gap-2">
            {authError ? (
              <Button asChild>
                <Link to="/auth">Sign in</Link>
              </Button>
            ) : (
              <Button onClick={() => conversationsQuery.refetch()}>Try again</Button>
            )}
          </div>
        </Panel>
      </div>
    );
  }

  const renderConversationList = () => (
    <div className="space-y-1">
      {conversationsQuery.isLoading ? (
        <p className="px-2 py-3 text-xs text-muted-foreground">Loading chats…</p>
      ) : conversations.length === 0 ? (
        <p className="px-2 py-3 text-xs leading-relaxed text-muted-foreground">
          Your saved conversations will appear here.
        </p>
      ) : (
        conversations.map((conversation) => (
          <div
            key={conversation.id}
            className={cn(
              "group flex min-w-0 items-center gap-1 rounded-lg transition-colors",
              activeConversationId === conversation.id
                ? "bg-primary/10 text-foreground"
                : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
            )}
          >
            <button
              type="button"
              onClick={() => {
                setActiveConversationId(conversation.id);
                setOptimistic(null);
                setSendError(null);
                setHistoryOpen(false);
              }}
              className="min-w-0 flex-1 truncate px-2.5 py-2 text-left text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-current={activeConversationId === conversation.id ? "page" : undefined}
            >
              {conversation.title}
            </button>
            <div className="flex shrink-0 pr-1 opacity-70 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-7"
                aria-label={`Rename ${conversation.title}`}
                onClick={() => {
                  setRenameTarget(conversation);
                  setRenameValue(conversation.title);
                }}
              >
                <Pencil aria-hidden="true" className="size-3.5" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-7"
                aria-label={`Delete ${conversation.title}`}
                onClick={() => setDeleteTarget(conversation)}
              >
                <Trash2 aria-hidden="true" className="size-3.5" />
              </Button>
            </div>
          </div>
        ))
      )}
    </div>
  );

  const startButton = (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={createMutation.isPending}
      onClick={startNewChat}
      className="shrink-0"
    >
      {createMutation.isPending ? (
        <Loader2 aria-hidden="true" className="size-4 animate-spin" />
      ) : (
        <MessageSquarePlus aria-hidden="true" className="size-4" />
      )}
      <span>New chat</span>
    </Button>
  );

  return (
    <div className="flex min-h-[calc(100svh-9rem)] flex-col gap-4">
      <PageHeader eyebrow="AI Chat" title="Ask Nexa" action={startButton} />

      <div className="flex min-h-0 flex-1 flex-col gap-3 md:flex-row">
        <div className="flex items-center justify-between md:hidden">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-expanded={historyOpen}
            aria-controls="mobile-chat-history"
            onClick={() => setHistoryOpen((open) => !open)}
          >
            {historyOpen ? "Hide history" : "Chat history"}
          </Button>
        </div>

        {historyOpen && (
          <div id="mobile-chat-history" className="md:hidden">
            <Panel title="Your chats" className="p-3">
              <div className="scrollbar-slim max-h-[40svh] overflow-y-auto">
                {renderConversationList()}
              </div>
            </Panel>
          </div>
        )}

        <aside className="hidden w-64 shrink-0 md:block">
          <Panel title="Your chats" className="h-full p-3">
            <div className="scrollbar-slim max-h-[calc(100svh-17rem)] overflow-y-auto">
              {renderConversationList()}
            </div>
          </Panel>
        </aside>

        <section
          aria-label="Chat conversation"
          className="panel flex min-h-[24rem] min-w-0 flex-1 flex-col overflow-hidden"
        >
          <div className="scrollbar-slim flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
            {loading && (
              <div className="flex items-center gap-3">
                <div className="grid size-8 shrink-0 place-items-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
                  <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                </div>
                <span className="text-sm text-muted-foreground">Loading conversation…</span>
              </div>
            )}

            {!loading && historyQuery.isError && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4">
                <p className="text-sm text-destructive">
                  {(historyQuery.error as Error).message || "Could not load this conversation."}
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="mt-3"
                  onClick={() => historyQuery.refetch()}
                >
                  Try again
                </Button>
              </div>
            )}

            {!loading && !historyQuery.isError && messages.length === 0 && (
              <div className="flex max-w-lg items-start gap-3 py-5">
                <div className="grid size-9 shrink-0 place-items-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
                  <Bot aria-hidden="true" className="size-4" />
                </div>
                <div>
                  <p className="font-display text-sm font-semibold">Start a conversation</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    Ask Nexa to plan your day, explain a concept, or think through a decision.
                  </p>
                </div>
              </div>
            )}

            {!loading &&
              messages.map((message) => (
                <div
                  key={message.id}
                  className={cn(
                    "flex animate-fade-in gap-3",
                    message.role === "user" ? "justify-end" : "justify-start",
                  )}
                >
                  {message.role === "assistant" && (
                    <div className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
                      <Bot aria-hidden="true" className="size-4" />
                    </div>
                  )}
                  <div
                    className={cn(
                      "min-w-0",
                      message.role === "user" ? "max-w-[85%]" : "max-w-[46rem]",
                    )}
                  >
                    {message.role === "user" ? (
                      <div className="rounded-2xl rounded-tr-sm bg-primary px-4 py-2.5 text-sm text-primary-foreground">
                        {message.content}
                      </div>
                    ) : (
                      <RichText text={message.content} />
                    )}
                  </div>
                  {message.role === "user" && (
                    <div className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-border bg-secondary">
                      <User aria-hidden="true" className="size-4 text-muted-foreground" />
                    </div>
                  )}
                </div>
              ))}

            {pending && (
              <div className="flex items-center gap-3">
                <div className="grid size-8 shrink-0 place-items-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
                  <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                </div>
                <span className="animate-pulse text-sm text-muted-foreground">
                  Nexa is thinking…
                </span>
              </div>
            )}

            {visibleSendError && (
              <div className="flex gap-3">
                <div className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-destructive/30 bg-destructive/10 text-destructive">
                  <Bot aria-hidden="true" className="size-4" />
                </div>
                <div className="min-w-0 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
                  {visibleSendError}
                </div>
              </div>
            )}

            <div ref={endRef} />
          </div>

          <div className="border-t border-border p-3 sm:p-5">
            <div className="mb-3 flex flex-wrap gap-2">
              {getSuggestedPrompts().map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void submit(prompt)}
                  className="max-w-full whitespace-normal rounded-full border border-border bg-secondary/50 px-3 py-1.5 text-left text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <form
              onSubmit={(event) => {
                event.preventDefault();
                void submit(input);
              }}
              className="flex items-end gap-2 rounded-2xl border border-border bg-background/60 p-2"
            >
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void submit(input);
                  }
                }}
                aria-label="Message Nexa"
                rows={1}
                placeholder="Ask about your routine, courses, projects or a concept…"
                className="scrollbar-slim max-h-40 min-h-10 min-w-0 flex-1 resize-none bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground"
              />
              <Button
                type="submit"
                size="icon"
                disabled={pending || createMutation.isPending || !input.trim()}
                className="shrink-0"
                aria-label={pending ? "Nexa is responding" : "Send message"}
              >
                {pending ? (
                  <Square aria-hidden="true" className="size-4" />
                ) : (
                  <ArrowUp aria-hidden="true" className="size-4" />
                )}
              </Button>
            </form>
          </div>
        </section>
      </div>

      <Dialog
        open={Boolean(renameTarget)}
        onOpenChange={(open) => {
          if (!renameMutation.isPending && !open) setRenameTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename conversation</DialogTitle>
            <DialogDescription>Choose a clear title for this chat.</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (!renameTarget || renameMutation.isPending) return;
              renameMutation.mutate({
                conversationId: renameTarget.id,
                title: renameValue.trim(),
              });
            }}
          >
            <div className="grid gap-2">
              <Label htmlFor="conversation-title">Title</Label>
              <Input
                id="conversation-title"
                maxLength={72}
                value={renameValue}
                onChange={(event) => setRenameValue(event.target.value)}
              />
            </div>
            <DialogFooter className="mt-4">
              <Button
                type="button"
                variant="outline"
                disabled={renameMutation.isPending}
                onClick={() => setRenameTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={!renameValue.trim() || renameMutation.isPending}>
                {renameMutation.isPending ? "Saving…" : "Save title"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!deleteMutation.isPending && !open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this conversation?</AlertDialogTitle>
            <AlertDialogDescription>
              “{deleteTarget?.title}” and all of its messages will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteMutation.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? "Deleting…" : "Delete conversation"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
