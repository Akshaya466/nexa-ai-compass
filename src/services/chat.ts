// Real chat service. Calls server functions (Groq + Supabase persistence).
export type { ChatConversation, ChatMessage, ChatRole } from "@/lib/chat.functions";
export {
  createChatConversation,
  deleteChatConversation,
  listChatConversations,
  listChatMessages,
  sendChatMessage,
} from "@/lib/chat.functions";
export { generateConversationTitle } from "@/lib/chat-title";

export const greetingContent = `Good to see you. I'm Nexa — ask me to plan your day, explain a concept, or think through a decision.`;
