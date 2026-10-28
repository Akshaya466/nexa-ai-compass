// Real chat service. Calls server functions (Lovable AI + Supabase persistence).
export type { ChatMessage, ChatRole } from "@/lib/chat.functions";
export type { ChatConversation } from "@/lib/chat.functions";
export {
  createChatConversation,
  deleteChatConversation,
  listChatConversations,
  listChatMessages,
  renameChatConversation,
  sendChatMessage,
} from "@/lib/chat.functions";

export const greetingContent = `Good to see you. I'm Nexa — ask me to plan your day, explain a concept, or think through a decision.

Pick a prompt below or just type your question.`;
