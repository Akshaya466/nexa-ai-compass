import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { generateConversationTitle } from "@/lib/chat-title";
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

type Row = { id: string; role: string; content: string; created_at: string };

const toMessage = (row: Row): ChatMessage => ({
  id: row.id,
  role: row.role === "user" ? "user" : "assistant",
  content: row.content,
  createdAt: new Date(row.created_at).getTime(),
});

export const listChatMessages = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ conversationId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("chat_messages")
      .select("id, role, content, created_at")
      .eq("user_id", context.userId)
      .eq("conversation_id", data.conversationId)
      .order("created_at", { ascending: true })
      .limit(200);

    if (error) throw new Error(error.message);
    return (rows ?? []).map((row) => toMessage(row as Row));
  });

export const listChatConversations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("chat_conversations")
      .select("id, title")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const createChatConversation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("chat_conversations")
      .insert({ user_id: context.userId })
      .select("id, title")
      .single();

    if (error) throw new Error(error.message);
    return data;
  });

export const sendChatMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      content: z.string().trim().min(1).max(4000),
      conversationId: z.string().uuid(),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const apiKey = process.env["GROQ_API_KEY"];
    if (!apiKey) throw new Error("AI is not configured yet. Please try again later.");

    const { streamText, stepCountIs } = await import("ai");
    const { createGroqProvider } = await import("@/lib/ai-gateway.server");
    const { createNexaReadTools } = await import("@/lib/nexa-tools.server");
    const { createNexaWriteTools } = await import("@/lib/nexa-write-tools.server");

    const { data: historyRows, error: historyError } = await context.supabase
      .from("chat_messages")
      .select("id, role, content, created_at")
      .eq("user_id", context.userId)
      .eq("conversation_id", data.conversationId)
      .order("created_at", { ascending: false })
      .limit(HISTORY_LIMIT);
    if (historyError) throw new Error(historyError.message);

    const { data: conversation, error: conversationError } = await context.supabase
      .from("chat_conversations")
      .select("title")
      .eq("id", data.conversationId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (conversationError) throw new Error(conversationError.message);
    if (!conversation) throw new Error("Conversation not found.");

    const history = (historyRows ?? [])
      .map((row) => toMessage(row as Row))
      .reverse()
      .map((m) => ({ role: m.role, content: m.content }));

    const { data: userRow, error: userError } = await context.supabase
      .from("chat_messages")
      .insert({ user_id: context.userId, conversation_id: data.conversationId, role: "user", content: data.content })
      .select("id, role, content, created_at")
      .single();
    if (userError) throw new Error(userError.message);

    let conversationTitle = conversation.title?.trim() ?? "";
    if (
      !conversationTitle ||
      ["new chat", "new conversation"].includes(conversationTitle.toLowerCase())
    ) {
      const firstMessage =
        [...(historyRows ?? [])].reverse().find((row) => row.role === "user")?.content ??
        data.content;
      const title = generateConversationTitle(firstMessage);
      const { data: updatedConversation, error: titleError } = await context.supabase
        .from("chat_conversations")
        .update({ title })
        .eq("id", data.conversationId)
        .eq("user_id", context.userId)
        .eq("title", conversation.title)
        .select("title")
        .maybeSingle();
      if (titleError) throw new Error(titleError.message);

      if (updatedConversation) {
        conversationTitle = updatedConversation.title;
      } else {
        const { data: currentConversation, error: currentTitleError } = await context.supabase
          .from("chat_conversations")
          .select("title")
          .eq("id", data.conversationId)
          .eq("user_id", context.userId)
          .single();
        if (currentTitleError) throw new Error(currentTitleError.message);
        conversationTitle = currentConversation.title;
        if (
          !conversationTitle.trim() ||
          ["new chat", "new conversation"].includes(conversationTitle.trim().toLowerCase())
        ) {
          throw new Error("Could not save the conversation title. Please try again.");
        }
      }
    }

    const groq = createGroqProvider(apiKey);

    let text = "";
    try {
      const result = streamText({
        model: groq("openai/gpt-oss-20b"),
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
      conversationTitle,
    };
  });
