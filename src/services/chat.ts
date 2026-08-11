// Mock AI chat service. Replace `sendMessage` with a real model call
// (Lovable AI Gateway server function) without touching the chat UI.

export type ChatRole = "user" | "assistant";

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: number;
};

const canned: { match: RegExp; reply: string }[] = [
  {
    match: /schedul|plan|tomorrow|routine/i,
    reply: `Here's a realistic plan for tomorrow based on your routine and open tasks:

**Morning**
- 06:30 — walk + 10 min active recall on OS scheduling
- 08:00 — 2 graph problems (one BFS, one Dijkstra)

**Afternoon**
- 13:30 — Nexa build block, 90 minutes, phone away
- 16:00 — System design reading: cache invalidation

**Evening**
- 18:30 — apply to Zeta Labs and Orbit Systems
- 21:00 — journal, then plan the next day

Your completion rate is highest when the build block starts on time, so I'd protect 13:30 first.`,
  },
  {
    match: /segment tree|range quer/i,
    reply: `**Segment tree in one pass**

A segment tree stores an aggregate for every interval of an array in a binary tree, so range queries and point updates both cost O(log n).

For \`[2, 1, 5, 3]\` with sum aggregation:
- leaves: 2, 1, 5, 3
- level up: 3 (indices 0-1), 8 (indices 2-3)
- root: 11 (indices 0-3)

Query sum of 1..3 → combine node(1..1)=1 with node(2..3)=8 → 9.

**When to reach for it**
- many queries mixed with updates
- the aggregate is associative (sum, min, max, gcd)

Add lazy propagation when you need range updates too — that's exactly the NPTEL lesson you have queued.`,
  },
  {
    match: /internship|shortlist|apply|rank/i,
    reply: `Ranking your current internship list by skill match and deadline pressure:

1. **Zeta Labs — Frontend Engineering Intern** · 92% match · closes Aug 21
   Your React + TypeScript work on Nexa is directly quotable here. Apply first.
2. **Orbit Systems — SDE Intern** · 84% match · closes Aug 25
   Strong stipend, but the assessment leans on range queries — revise segment trees.
3. **Vertex AI Lab — ML Research Intern** · 71% match · already applied
   Follow up in 5 days if there's no response.
4. **Northwind Cloud — Cloud Infra Intern** · 66% match · shortlisted
   Prep IAM and Docker basics before the interview call.`,
  },
  {
    match: /ml|machine learning|course|finish/i,
    reply: `**7-day plan to close the ML Foundations course (31% → 100%)**

- Day 1 — regularization, then 10 practice questions
- Day 2 — bias-variance tradeoff, write a short note in your own words
- Day 3 — logistic regression lab
- Day 4 — evaluation metrics: precision, recall, ROC
- Day 5 — trees and ensembles
- Day 6 — mini project: predict placement outcome from a small CSV
- Day 7 — final quiz + revision of weak spots

That's about 3 hours a day against the 22 hours remaining — tight but doable if it takes the 16:00 slot.`,
  },
  {
    match: /project|capstone|build|idea/i,
    reply: `Given your stack (React, TypeScript, Node, Postgres) here are three capstone-grade ideas:

**1. Notes → Adaptive Quiz Engine**
Extends Notes2Quiz with spaced repetition and difficulty tuning. Highest reuse of existing code.

**2. Internship Match Ranker**
Turn CampusHire's ranking into an explainable score: show why a posting fits a profile. Great interview story.

**3. Study Agent**
An agent that reads your routine and rewrites the day when you fall behind. Trendy and demoable in 2 minutes.

I'd finish CampusHire's review first — a shipped project beats a third half-built one.`,
  },
];

const fallback = `Here's how I'd approach that:

- Break it into the smallest next action you can finish today
- Attach it to an existing routine block instead of adding a new one
- Write one line about the outcome tonight so tomorrow's plan starts sharper

Ask me about your routine, courses, projects, internships, or a CSE concept and I'll go deeper.`;

export const mockReply = (input: string) =>
  canned.find((c) => c.match.test(input))?.reply ?? fallback;

export async function sendMessage(input: string): Promise<string> {
  await new Promise((resolve) => setTimeout(resolve, 650));
  return mockReply(input);
}

export const greeting: ChatMessage = {
  id: "greeting",
  role: "assistant",
  content: `Good to see you, Akshaya. You're 3 of 7 tasks into today's routine and two internship deadlines are inside the week.

Ask me to plan, explain, or review anything — or pick a prompt below.`,
  createdAt: 0,
};
