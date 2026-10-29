
import { createOpenAI } from "@ai-sdk/openai";

export function createGroqProvider(apiKey: string) {
  return createOpenAI({
    baseURL: "https://api.groq.com/openai/v1",
    apiKey,
  });
}
