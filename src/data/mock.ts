// Mock data layer. Replace with Lovable Cloud / API reads later — the shapes
// here are the contract the service layer (src/services) exposes to the UI.

export type RoutineTask = {
  id: string;
  time: string;
  title: string;
  category: "Study" | "Code" | "Health" | "Personal" | "Career";
  done: boolean;
};

export type Course = {
  id: string;
  title: string;
  provider: string;
  progress: number;
  nextLesson: string;
  tags: string[];
  hoursLeft: number;
};

export type Project = {
  id: string;
  name: string;
  summary: string;
  status: "Building" | "Planning" | "Review" | "Shipped";
  progress: number;
  stack: string[];
  nextStep: string;
  updated: string;
};

export type Internship = {
  id: string;
  role: string;
  company: string;
  location: string;
  stipend: string;
  deadline: string;
  match: number;
  tags: string[];
  status: "New" | "Applied" | "Shortlisted";
};

export type Recommendation = {
  id: string;
  title: string;
  body: string;
  action: string;
  kind: "focus" | "skill" | "career" | "habit";
};

export type Trend = {
  id: string;
  topic: string;
  category: string;
  heat: "Hot" | "Rising" | "Steady";
  why: string;
  keywords: string[];
};

export const student = {
  name: "Akshaya",
  branch: "CSE",
  year: "3rd Year",
  streak: 12,
  focusHours: 4.5,
};

export const routine: RoutineTask[] = [
  { id: "r1", time: "06:30", title: "Morning walk + revision recall", category: "Health", done: true },
  { id: "r2", time: "08:00", title: "DSA — graphs (2 problems)", category: "Code", done: true },
  { id: "r3", time: "10:00", title: "Operating Systems lecture notes", category: "Study", done: true },
  { id: "r4", time: "13:30", title: "Build Nexa UI module", category: "Code", done: false },
  { id: "r5", time: "16:00", title: "System design reading — caching", category: "Study", done: false },
  { id: "r6", time: "18:30", title: "Apply to 2 internships", category: "Career", done: false },
  { id: "r7", time: "21:00", title: "Journal + plan tomorrow", category: "Personal", done: false },
];

export const courses: Course[] = [
  {
    id: "c1",
    title: "Advanced Data Structures & Algorithms",
    provider: "NPTEL",
    progress: 72,
    nextLesson: "Segment trees & lazy propagation",
    tags: ["DSA", "Interview"],
    hoursLeft: 9,
  },
  {
    id: "c2",
    title: "Full-Stack React & TypeScript",
    provider: "Frontend Masters",
    progress: 48,
    nextLesson: "Server state patterns",
    tags: ["React", "TypeScript"],
    hoursLeft: 14,
  },
  {
    id: "c3",
    title: "Machine Learning Foundations",
    provider: "Coursera",
    progress: 31,
    nextLesson: "Regularization & bias-variance",
    tags: ["ML", "Python"],
    hoursLeft: 22,
  },
  {
    id: "c4",
    title: "Cloud & DevOps Essentials",
    provider: "AWS Skill Builder",
    progress: 15,
    nextLesson: "IAM and least privilege",
    tags: ["Cloud", "DevOps"],
    hoursLeft: 26,
  },
];

export const projects: Project[] = [
  {
    id: "p1",
    name: "Nexa Assistant",
    summary: "Personal AI command center for students with routine, courses and career tracking.",
    status: "Building",
    progress: 64,
    stack: ["React", "TypeScript", "Tailwind"],
    nextStep: "Wire chat service layer to real model",
    updated: "2 hours ago",
  },
  {
    id: "p2",
    name: "CampusHire",
    summary: "Internship aggregator that ranks postings by skill match for CSE students.",
    status: "Review",
    progress: 82,
    stack: ["Node", "Postgres"],
    nextStep: "Peer review on ranking logic",
    updated: "Yesterday",
  },
  {
    id: "p3",
    name: "LeetTrack",
    summary: "Spaced-repetition tracker for solved DSA problems with recall prompts.",
    status: "Planning",
    progress: 18,
    stack: ["React Native", "SQLite"],
    nextStep: "Define review interval model",
    updated: "3 days ago",
  },
  {
    id: "p4",
    name: "Notes2Quiz",
    summary: "Turns lecture notes into practice questions and flashcards.",
    status: "Shipped",
    progress: 100,
    stack: ["Python", "FastAPI"],
    nextStep: "Collect feedback from classmates",
    updated: "Last week",
  },
];

export const internships: Internship[] = [
  {
    id: "i1",
    role: "Frontend Engineering Intern",
    company: "Zeta Labs",
    location: "Remote",
    stipend: "₹35,000 / mo",
    deadline: "Aug 21",
    match: 92,
    tags: ["React", "TypeScript", "UI"],
    status: "New",
  },
  {
    id: "i2",
    role: "SDE Intern — Platform",
    company: "Orbit Systems",
    location: "Bengaluru",
    stipend: "₹50,000 / mo",
    deadline: "Aug 25",
    match: 84,
    tags: ["Java", "DSA", "Backend"],
    status: "New",
  },
  {
    id: "i3",
    role: "ML Research Intern",
    company: "Vertex AI Lab",
    location: "Hybrid — Chennai",
    stipend: "₹40,000 / mo",
    deadline: "Sep 02",
    match: 71,
    tags: ["Python", "PyTorch"],
    status: "Applied",
  },
  {
    id: "i4",
    role: "Cloud Infra Intern",
    company: "Northwind Cloud",
    location: "Hyderabad",
    stipend: "₹38,000 / mo",
    deadline: "Sep 08",
    match: 66,
    tags: ["AWS", "Docker"],
    status: "Shortlisted",
  },
];

export const recommendations: Recommendation[] = [
  {
    id: "a1",
    title: "Protect your 13:30 build block",
    body: "You complete 3x more coding tasks when Nexa work starts before 14:00. Two tasks are still open today.",
    action: "Start focus block",
    kind: "focus",
  },
  {
    id: "a2",
    title: "Segment trees before the Orbit test",
    body: "Orbit Systems' online assessment leans on range queries. One NPTEL lesson closes that gap.",
    action: "Open lesson",
    kind: "skill",
  },
  {
    id: "a3",
    title: "Ship CampusHire this week",
    body: "A shipped project raises your internship match score — CampusHire only needs review fixes.",
    action: "View project",
    kind: "career",
  },
  {
    id: "a4",
    title: "12-day streak — keep the evening journal",
    body: "Your planning habit is the strongest predictor of a fully completed routine day.",
    action: "Open routine",
    kind: "habit",
  },
];

export const trends: Trend[] = [
  {
    id: "t1",
    topic: "AI agents in production",
    category: "AI / Systems",
    heat: "Hot",
    why: "Tool-calling agents are showing up in intern job descriptions across product teams.",
    keywords: ["agents", "tool calling", "evals"],
  },
  {
    id: "t2",
    topic: "Edge runtimes & serverless React",
    category: "Web",
    heat: "Rising",
    why: "SSR at the edge is becoming default for new frontend stacks — good portfolio signal.",
    keywords: ["edge", "SSR", "workers"],
  },
  {
    id: "t3",
    topic: "Vector databases for RAG",
    category: "Data",
    heat: "Hot",
    why: "Retrieval pipelines are the most common AI side-project asked about in interviews.",
    keywords: ["embeddings", "RAG", "pgvector"],
  },
  {
    id: "t4",
    topic: "Rust for systems coursework",
    category: "Systems",
    heat: "Steady",
    why: "Memory-safety topics increasingly replace pure C in OS labs and open-source issues.",
    keywords: ["rust", "ownership", "OS"],
  },
  {
    id: "t5",
    topic: "On-device ML",
    category: "ML",
    heat: "Rising",
    why: "Quantized models running locally make lightweight capstone projects feasible.",
    keywords: ["quantization", "mobile", "inference"],
  },
];

export const suggestedPrompts = [
  "Plan my study schedule for tomorrow",
  "Explain segment trees with a small example",
  "Review my internship shortlist and rank them",
  "Give me a 7-day plan to finish the ML course",
  "Suggest a capstone project using my current stack",
  "What should I revise before the Orbit assessment?",
];
