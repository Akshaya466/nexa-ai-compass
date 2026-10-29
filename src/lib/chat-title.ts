export function generateConversationTitle(content: string): string {
  const words = content
    .replace(/[\r\n]+/g, " ")
    .replace(/[`*_#>]/g, "")
    .split(/\s+/)
    .map((word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""))
    .filter(Boolean);

  if (words.length < 2) {
    return words.length === 0 ? "New conversation" : "Quick question";
  }

  return words
    .slice(0, 6)
    .map((word) => `${word.charAt(0).toLocaleUpperCase()}${word.slice(1)}`)
    .join(" ");
}
