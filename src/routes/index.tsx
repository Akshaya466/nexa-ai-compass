import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { InternshipCard } from "@/components/nexa/cards";
import { Panel, StatusBadge } from "@/components/nexa/primitives";
import { RobotMascot } from "@/components/nexa/RobotMascot";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { listCourses, type CourseRow } from "@/services/courses";
import { listInternships } from "@/services/internships";
import { listProjects, type ProjectRow } from "@/services/projects";
import { listTasks, shortTime, todayISO, type RoutineTaskRow } from "@/services/routine";
import { getProfile } from "@/services/profile";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Nexa — Your AI Student Command Center" },
      {
        name: "description",
        content: "A focused daily command center for your routine, learning, projects and internship opportunities.",
      },
      { property: "og:title", content: "Nexa — Your AI Student Command Center" },
      {
        property: "og:description",
        content: "Your daily focus, latest active learning or project, and internship spotlight.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
});

type ContinueItem =
  | { kind: "course"; title: string; detail: string | null; status: CourseRow["status"]; updatedAt: string }
  | { kind: "project"; title: string; detail: string | null; status: ProjectRow["status"]; updatedAt: string };

function mostRecentlyActive(courses: CourseRow[], projects: ProjectRow[]): ContinueItem | null {
  const candidates: ContinueItem[] = [
    ...courses
      .filter((course) => course.status !== "Completed")
      .map((course) => ({
        kind: "course" as const,
        title: course.title,
        detail: course.next_lesson || course.platform,
        status: course.status,
        updatedAt: course.updated_at,
      })),
    ...projects
      .filter((project) => project.status !== "Shipped")
      .map((project) => ({
        kind: "project" as const,
        title: project.name,
        detail: project.description,
        status: project.status,
        updatedAt: project.updated_at,
      })),
  ];
  candidates.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  return candidates[0] ?? null;
}

function Empty({ children }: { children: string }) {
  return <p className="py-6 text-center text-sm text-muted-foreground">{children}</p>;
}

function LoadingRows() {
  return (
    <div className="grid gap-3">
      <Skeleton className="h-16 w-full rounded-xl" />
      <Skeleton className="h-16 w-full rounded-xl" />
    </div>
  );
}

function Dashboard() {
  const today = todayISO();
  const profileQuery = useQuery({ queryKey: ["profile"], queryFn: getProfile, retry: false });
  const routineQuery = useQuery({
    queryKey: ["routine_tasks", today],
    queryFn: () => listTasks(today),
    retry: false,
  });
  const coursesQuery = useQuery({ queryKey: ["courses"], queryFn: listCourses, retry: false });
  const projectsQuery = useQuery({ queryKey: ["projects"], queryFn: listProjects, retry: false });
  const internshipsQuery = useQuery({
    queryKey: ["internships"],
    queryFn: listInternships,
    retry: false,
  });

  const focusTasks = [...(routineQuery.data ?? [])]
    .sort(
      (a, b) =>
        Number(a.completed) - Number(b.completed) ||
        (a.start_time ?? "99:99").localeCompare(b.start_time ?? "99:99"),
    )
    .slice(0, 3);
  const continueItem = mostRecentlyActive(coursesQuery.data ?? [], projectsQuery.data ?? []);
  const internships = (internshipsQuery.data ?? []).slice(0, 2);
  const name = profileQuery.data?.name?.trim();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Welcome"
        title={name ? `Welcome back, ${name}` : "Welcome back"}
        description="Here's what's important today."
      />

      <section className="panel relative flex min-h-32 items-center justify-between overflow-hidden bg-[radial-gradient(ellipse_at_85%_50%,oklch(0.6_0.12_280_/_14%),transparent_48%)] px-4 py-3 sm:min-h-40 sm:px-6">
        <div className="relative z-10 max-w-md">
          <p className="font-display text-sm font-semibold sm:text-base">Your day, with a little help</p>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            One step at a time. Nexa is here when you need it.
          </p>
        </div>
        <RobotMascot />
      </section>

      <Panel title="Today's Focus" action={<Link to="/routine" className="text-xs font-medium text-primary">Open routine →</Link>}>
        {routineQuery.isLoading ? (
          <LoadingRows />
        ) : routineQuery.isError ? (
          <Empty>Sign in to see today's tasks.</Empty>
        ) : focusTasks.length === 0 ? (
          <Empty>No tasks planned for today.</Empty>
        ) : (
          <ul className="divide-y divide-border">
            {focusTasks.map((task: RoutineTaskRow) => (
              <li key={task.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0">
                <span className="text-sm font-medium">{task.task_name}</span>
                <span className="text-xs text-muted-foreground">
                  {task.start_time ? shortTime(task.start_time) : "Time not set"}
                  {task.end_time ? `–${shortTime(task.end_time)}` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Continue">
          {coursesQuery.isLoading || projectsQuery.isLoading ? (
            <LoadingRows />
          ) : coursesQuery.isError || projectsQuery.isError ? (
            <Empty>Sign in to see your latest course or project.</Empty>
          ) : !continueItem ? (
            <Empty>No active course or project to continue.</Empty>
          ) : (
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold">{continueItem.title}</p>
                {continueItem.detail && (
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{continueItem.detail}</p>
                )}
                <div className="mt-3 flex items-center gap-2">
                  <StatusBadge status={continueItem.status} />
                  <span className="text-xs text-muted-foreground">
                    {continueItem.kind === "course" ? "Course" : "Project"}
                  </span>
                </div>
              </div>
              <Link
                to={continueItem.kind === "course" ? "/learning" : "/projects"}
                className="shrink-0 text-xs font-medium text-primary"
              >
                Continue →
              </Link>
            </div>
          )}
        </Panel>

        <Panel
          title="Internship Spotlight"
          action={<Link to="/internships" className="text-xs font-medium text-primary">Open internships →</Link>}
        >
          {internshipsQuery.isLoading ? (
            <LoadingRows />
          ) : internshipsQuery.isError ? (
            <Empty>Sign in to see your internship opportunities.</Empty>
          ) : internships.length === 0 ? (
            <Empty>No internship opportunities found yet.</Empty>
          ) : (
            <div className="grid gap-3">
              {internships.map((item) => <InternshipCard key={item.id} item={item} />)}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
