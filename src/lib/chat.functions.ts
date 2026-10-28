import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export type ChatRole = "user" | "assistant";

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: number;
};

export type ChatConversation = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
};

const SYSTEM_PROMPT = `You are Nexa, a personal AI assistant for an engineering student.
Be concise, warm and practical. Use short markdown: **bold** headings, "- " bullets and numbered lists.

You can read AND change the signed-in student's own saved data with the provided tools (routine, courses, projects).
Rules for tools:
- Whenever the answer depends on the student's real data, call the relevant tool instead of guessing.
- Call only the tools needed for the question, and request the narrowest filter that answers it.
- If a tool returns no rows, say the data is empty rather than inventing entries.
- Creating and updating needs no confirmation: just do it, then confirm what changed, e.g. "Done — React progress is now 85%."
- Deleting ALWAYS needs explicit confirmation. First call the delete tool with confirmed: false, quote the exact item name back and ask "Are you sure...? This cannot be undone." Only after the student clearly says yes, call it again with confirmed: true.
- If a tool result contains needsClarification, list the matching names and ask which one they mean. Never guess.
- Never claim an action succeeded unless the tool result says success. If it returns an error, say plainly what failed.
- Today's date is ${new Date().toISOString().slice(0, 10)}.`;

const HISTORY_LIMIT = 30;

type Row = {
  id: string;
  role: string;
  content: string;
  created_at: string;
};

type ConversationRow = {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
};

const toMessage = (row: Row): ChatMessage => ({
  id: row.id,
  role: row.role === "user" ? "user" : "assistant",
  content: row.content,
  createdAt: new Date(row.created_at).getTime(),
});

const toConversation = (row: ConversationRow): ChatConversation => ({
  id: row.id,
  title: row.title,
  createdAt: new Date(row.created_at).getTime(),
  updatedAt: new Date(row.updated_at).getTime(),
});

function titleFromMessage(content: string): string {
  const title = content.replace(/\s+/g, " ").trim();
  return title.length > 72 ? `${title.slice(0, 69).trimEnd()}…` : title;
}

export const listChatConversations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("chat_conversations")
      .select("id, title, created_at, updated_at")
      .eq("user_id", context.userId)
      .order("updated_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => toConversation(row as ConversationRow));
  });

export const createChatConversation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("chat_conversations")
      .insert({ user_id: context.userId, title: "New chat" })
      .select("id, title, created_at, updated_at")
      .single();
    if (error) throw new Error(error.message);
    return toConversation(data as ConversationRow);
  });

export const renameChatConversation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        conversationId: z.string().uuid(),
        title: z.string().trim().min(1).max(72),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("chat_conversations")
      .update({ title: data.title, updated_at: new Date().toISOString() })
      .eq("id", data.conversationId)
      .eq("user_id", context.userId)
      .select("id, title, created_at, updated_at")
      .single();
    if (error) throw new Error(error.message);
    return toConversation(row as ConversationRow);
  });

export const deleteChatConversation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ conversationId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("chat_conversations")
      .delete()
      .eq("id", data.conversationId)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listChatMessages = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ conversationId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const pageSize = 500;
    const rows: Row[] = [];
    for (let offset = 0; ; offset += pageSize) {
      const { data: page, error } = await context.supabase
        .from("chat_messages")
        .select("id, role, content, created_at")
        .eq("user_id", context.userId)
        .eq("conversation_id", data.conversationId)
        .order("created_at", { ascending: true })
        .order("id", { ascending: true })
        .range(offset, offset + pageSize - 1);
      if (error) throw new Error(error.message);
      rows.push(...((page ?? []) as Row[]));
      if (!page || page.length < pageSize) break;
    }
    return rows.map(toMessage);
  });

export const sendChatMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        content: z.string().trim().min(1).max(4000),
        conversationId: z.string().uuid(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) throw new Error("AI is not configured yet. Please try again later.");

    const { streamText, stepCountIs } = await import("ai");
    const { createLovableResponsesProvider } = await import("@/lib/ai-gateway.server");
    const { createNexaReadTools } = await import("@/lib/nexa-tools.server");
    const { createNexaWriteTools } = await import("@/lib/nexa-write-tools.server");

    const { data: conversation, error: conversationError } = await context.supabase
      .from("chat_conversations")
      .select("id, title")
      .eq("id", data.conversationId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (conversationError) throw new Error(conversationError.message);
    if (!conversation) throw new Error("This conversation could not be found.");

    const nextTitle =
      conversation.title === "New chat" ? titleFromMessage(data.content) : conversation.title;
    const { error: conversationUpdateError } = await context.supabase
      .from("chat_conversations")
      .update({ title: nextTitle, updated_at: new Date().toISOString() })
      .eq("id", data.conversationId)
      .eq("user_id", context.userId)
      .eq("title", conversation.title);
    if (conversationUpdateError) throw new Error(conversationUpdateError.message);

    const { data: historyRows, error: historyError } = await context.supabase
      .from("chat_messages")
      .select("id, role, content, created_at")
      .eq("user_id", context.userId)
      .eq("conversation_id", data.conversationId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(HISTORY_LIMIT);
    if (historyError) throw new Error(historyError.message);

    const history = (historyRows ?? [])
      .map((row) => toMessage(row as Row))
      .reverse()
      .map((m) => ({ role: m.role, content: m.content }));

    const { data: userRow, error: userError } = await context.supabase
      .from("chat_messages")
      .insert({
        user_id: context.userId,
        conversation_id: data.conversationId,
        role: "user",
        content: data.content,
      })
      .select("id, role, content, created_at")
      .single();
    if (userError) throw new Error(userError.message);

    const provider = createLovableResponsesProvider(apiKey);

    let text = "";
    try {
      const result = streamText({
        model: provider.responses("openai/gpt-6-astra"),
        system: SYSTEM_PROMPT,
        messages: [...history, { role: "user" as const, content: data.content }],
        tools: {
          ...createNexaReadTools({
            supabase: context.supabase as never,
            userId: context.userId,
          }),
          ...createNexaWriteTools({
            supabase: context.supabase as never,
            userId: context.userId,
          }),
        },
        stopWhen: stepCountIs(50),
        providerOptions: {
          openai: {
            forceReasoning: true,
            reasoningEffort: "low",
            reasoningSummary: "auto",
            store: false,
            include: ["reasoning.encrypted_content"],
          },
        },
      });
      text = (await result.text).trim();
    } catch (error) {
      const message = error instanceof Error ? error.message : "AI request failed";
      throw new Error(message);
    }

    if (!text) text = "I couldn't produce an answer for that. Could you rephrase it?";

    const { data: assistantRow, error: assistantError } = await context.supabase
      .from("chat_messages")
      .insert({
        user_id: context.userId,
        conversation_id: data.conversationId,
        role: "assistant",
        content: text,
      })
      .select("id, role, content, created_at")
      .single();
    if (assistantError) throw new Error(assistantError.message);

    return {
      user: toMessage(userRow as Row),
      assistant: toMessage(assistantRow as Row),
    };
  });
