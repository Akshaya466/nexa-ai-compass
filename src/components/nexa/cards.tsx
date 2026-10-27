import { Check, Clock } from "lucide-react";

import { Panel, StatusBadge, Tag } from "@/components/nexa/primitives";
import { ProgressBar } from "@/components/ui/progress-bar";
import type { Course, Project, Recommendation, RoutineTask, Trend } from "@/data/mock";
import { formatDeadline, type InternshipRow } from "@/services/internships";
import { cn } from "@/lib/utils";
import type { GmailInternshipOpportunity } from "@/server/googleGmail.server";

export function RoutineList({
  tasks,
  onToggle,
}: {
  tasks: RoutineTask[];
  onToggle?: (id: string) => void;
}) {
  return (
    <ol className="relative space-y-1">
      {tasks.map((task) => (
        <li key={task.id}>
          <button
            type="button"
            onClick={() => onToggle?.(task.id)}
            className={cn(
              "grid w-full grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-xl border border-transparent px-2 py-3 text-left transition-colors hover:border-border hover:bg-secondary/40",
              !onToggle && "cursor-default",
            )}
          >
            <span
              className={cn(
                "mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border transition-colors",
                task.done ? "border-primary bg-primary text-primary-foreground" : "border-border",
              )}
            >
              {task.done && <Check className="size-3.5" />}
            </span>
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="size-3" />
                  {task.time}
                </span>
                <Tag>{task.category}</Tag>
              </span>
              <span
                className={cn(
                  "mt-1 block text-sm",
                  task.done ? "text-muted-foreground line-through" : "text-foreground",
                )}
              >
                {task.title}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

export function CourseCard({ course }: { course: Course }) {
  return (
    <article className="panel hover-lift p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold">{course.title}</h3>
          <p className="truncate text-xs text-muted-foreground">{course.provider}</p>
        </div>
        <span className="shrink-0 font-display text-sm font-semibold text-primary">
          {course.progress}%
        </span>
      </div>
      <ProgressBar value={course.progress} className="mt-3" />
      <p className="mt-3 text-xs text-muted-foreground">Next · {course.nextLesson}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {course.tags.map((t) => (
          <Tag key={t}>{t}</Tag>
        ))}
        <Tag>{course.hoursLeft}h left</Tag>
      </div>
    </article>
  );
}

export function ProjectCard({ project }: { project: Project }) {
  return (
    <article className="panel hover-lift p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <h3 className="min-w-0 truncate text-sm font-semibold">{project.name}</h3>
        <StatusBadge status={project.status} />
      </div>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{project.summary}</p>
      <ProgressBar value={project.progress} className="mt-3" />
      <p className="mt-3 text-xs text-foreground/80">Next step · {project.nextStep}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {project.stack.map((s) => (
          <Tag key={s}>{s}</Tag>
        ))}
        <Tag>Updated {project.updated}</Tag>
      </div>
    </article>
  );
}

export function InternshipCard({ item, href }: { item: InternshipRow; href?: string | undefined }) {
  const meta = [item.company, item.location ?? item.mode].filter(Boolean).join(" · ");
  return (
    <article className="panel hover-lift p-4">
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${item.role} at ${item.company}`}
          className="block cursor-pointer rounded-lg transition-colors hover:bg-secondary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <InternshipCardContent item={item} meta={meta} />
        </a>
      ) : (
        <InternshipCardContent item={item} meta={meta} />
      )}
    </article>
  );
}

function InternshipCardContent({ item, meta }: { item: InternshipRow; meta: string }) {
  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold">{item.role}</h3>
          <p className="truncate text-xs text-muted-foreground">{meta}</p>
        </div>
        <StatusBadge status={item.status} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {item.stipend && <span className="text-foreground">{item.stipend}</span>}
        <span>Closes {formatDeadline(item.deadline)}</span>
      </div>
      {item.skills.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {item.skills.map((t) => (
            <Tag key={t}>{t}</Tag>
          ))}
        </div>
      )}
    </>
  );
}

export function GmailInternshipCard({
  opportunity,
  href,
  saved,
}: {
  opportunity: GmailInternshipOpportunity;
  href: string;
  saved?: InternshipRow | undefined;
}) {
  const meta = [opportunity.company, opportunity.location ?? saved?.location ?? saved?.mode]
    .filter(Boolean)
    .join(" · ");
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Open ${opportunity.role} at ${opportunity.company}`}
      className="panel hover-lift block cursor-pointer rounded-xl p-4 transition-colors hover:bg-secondary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold">{opportunity.role}</h3>
          <p className="truncate text-xs text-muted-foreground">{meta}</p>
        </div>
        {saved && <StatusBadge status={saved.status} />}
      </div>
      {saved?.stipend && <p className="mt-3 text-xs text-foreground">{saved.stipend}</p>}
      <p className="mt-3 truncate text-xs text-muted-foreground" title={opportunity.sourceEmail}>
        Source · {opportunity.sourceEmail}
      </p>
      {saved?.skills.length ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {saved.skills.map((skill) => (
            <Tag key={skill}>{skill}</Tag>
          ))}
        </div>
      ) : null}
    </a>
  );
}

const kindLabel: Record<Recommendation["kind"], string> = {
  focus: "Focus",
  skill: "Skill gap",
  career: "Career",
  habit: "Habit",
};

export function RecommendationCard({ rec }: { rec: Recommendation }) {
  return (
    <article className="panel hover-lift relative overflow-hidden p-4">
      <div className="absolute inset-x-0 top-0 h-px bg-primary/40" />
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
          {kindLabel[rec.kind]}
        </span>
      </div>
      <h3 className="mt-3 text-sm font-semibold">{rec.title}</h3>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{rec.body}</p>
      <p className="mt-3 text-xs font-medium text-primary">{rec.action} →</p>
    </article>
  );
}

export function TrendCard({ trend }: { trend: Trend }) {
  return (
    <article className="panel hover-lift p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold">{trend.topic}</h3>
          <p className="truncate text-xs text-muted-foreground">{trend.category}</p>
        </div>
        <StatusBadge status={trend.heat} />
      </div>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{trend.why}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {trend.keywords.map((k) => (
          <Tag key={k}>#{k}</Tag>
        ))}
      </div>
    </article>
  );
}

export { Panel };
