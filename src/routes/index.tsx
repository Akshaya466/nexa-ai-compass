import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarCheck, CheckCircle2, GraduationCap, Rocket } from "lucide-react";

import { InternshipCard, RecommendationCard } from "@/components/nexa/cards";
import { Panel, StatTile, StatusBadge, Tag } from "@/components/nexa/primitives";
import { PageHeader } from "@/components/layout/page-header";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Skeleton } from "@/components/ui/skeleton";
import { getRecommendations } from "@/services/nexa";
import { listCourses, type CourseRow } from "@/services/courses";
import { listInternships, type InternshipRow } from "@/services/internships";
import { listProjects, type ProjectRow } from "@/services/projects";
import {
  completionPercent,
  listTasks,
  shortTime,
  todayISO,
  type RoutineTaskRow,
} from "@/services/routine";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Nexa — Your AI Student Command Center" },
      {
        name: "description",
        content:
          "Nexa brings your daily routine, courses, projects, internships and AI recommendations into one calm dashboard for CSE students.",
      },
      { property: "og:title", content: "Nexa — Your AI Student Command Center" },
      {
        property: "og:description",
        content: "Routine, courses, projects and internships in one AI-guided dashboard.",
      },
    ],
  }),
  component: Dashboard,
});

function Empty({ children }: { children: string }) {
  return <p className="py-6 text-center text-xs text-muted-foreground">{children}</p>;
}

function Rows({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-3">
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className="h-20 w-full rounded-xl" />
      ))}
    </div>
  );
}

function Dashboard() {
  const today = todayISO();

  const profileQuery = useQuery({
    queryKey: ["profile"],
    retry: false,
    queryFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return null;
      const { data } = await supabase
        .from("profiles")
        .select("name, streak, focus_hours")
        .eq("id", auth.user.id)
        .maybeSingle();
      return data ?? null;
    },
  });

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
  const tasks: RoutineTaskRow[] = routineQuery.data ?? [];
  const courses: CourseRow[] = coursesQuery.data ?? [];
  const projects: ProjectRow[] = projectsQuery.data ?? [];
  const internships: InternshipRow[] = (internshipsQuery.data ?? []).slice(0, 3);
  const recs = getRecommendations();

  const totalTasks = tasks.length;
  const doneTasks = tasks.filter((t) => t.completed).length;
  const completion = completionPercent(tasks);

  const activeCourses = courses.filter((c) => c.status !== "Completed");
  const avgProgress =
    courses.length === 0
      ? 0
      : Math.round(courses.reduce((sum, c) => sum + (c.progress ?? 0), 0) / courses.length);
  const recentCourses = courses.slice(0, 6);

  const activeProjects = projects.filter((p) => p.status !== "Shipped");
  const shippedProjects = projects.filter((p) => p.status === "Shipped");
  const recentProjects = projects.slice(0, 4);
  const name = profileQuery.data?.name ?? "Student";

  const loading = routineQuery.isLoading || coursesQuery.isLoading || projectsQuery.isLoading;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Dashboard"
        title={`Welcome back, ${name}`}
        description={
          loading
            ? "Loading your latest routine, courses and projects…"
            : `${doneTasks} of ${totalTasks} routine tasks done today, ${activeCourses.length} active courses and ${activeProjects.length} projects in flight.`
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          icon={CalendarCheck}
          label="Routine today"
          value={routineQuery.isLoading ? "—" : `${completion}%`}
          hint={`${doneTasks}/${totalTasks} tasks complete`}
        />
        <StatTile
          icon={GraduationCap}
          label="Active courses"
          value={coursesQuery.isLoading ? "—" : `${activeCourses.length}`}
          hint={`${avgProgress}% average progress`}
        />
        <StatTile
          icon={Rocket}
          label="Active projects"
          value={projectsQuery.isLoading ? "—" : `${activeProjects.length}`}
          hint="Currently building"
        />
        <StatTile
          icon={CheckCircle2}
          label="Shipped projects"
          value={projectsQuery.isLoading ? "—" : `${shippedProjects.length}`}
          hint="Completed and live"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <Panel
          title="Today's routine"
          hint={routineQuery.isLoading ? "Loading…" : `${completion}% complete`}
          action={
            <Link to="/routine" className="shrink-0 text-xs font-medium text-primary">
              Open →
            </Link>
          }
        >
          <ProgressBar value={completion} />
          <div className="mt-3">
            {routineQuery.isLoading ? (
              <Rows />
            ) : routineQuery.isError ? (
              <Empty>Sign in to see today's routine.</Empty>
            ) : tasks.length === 0 ? (
              <Empty>No tasks planned for today yet.</Empty>
            ) : (
              <ol className="space-y-1">
                {tasks.map((task) => (
                  <li
                    key={task.id}
                    className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-xl px-2 py-3"
                  >
                    <span
                      className={cn(
                        "mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border",
                        task.completed
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border",
                      )}
                    >
                      {task.completed && <CheckCircle2 className="size-3.5" />}
                    </span>
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2">
                        {task.start_time && (
                          <span className="text-xs text-muted-foreground">
                            {shortTime(task.start_time)}
                          </span>
                        )}
                        {task.category && <Tag>{task.category}</Tag>}
                        <Tag>{task.priority}</Tag>
                      </span>
                      <span
                        className={cn(
                          "mt-1 block text-sm",
                          task.completed
                            ? "text-muted-foreground line-through"
                            : "text-foreground",
                        )}
                      >
                        {task.task_name}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </Panel>

        <Panel
          title="AI recommendations"
          hint="Generated from your routine and goals"
          action={
            <Link to="/chat" className="shrink-0 text-xs font-medium text-primary">
              Ask Nexa →
            </Link>
          }
        >
          <div className="grid gap-3">
            {recs.map((rec) => (
              <RecommendationCard key={rec.id} rec={rec} />
            ))}
          </div>
        </Panel>
      </div>

      <Panel
        title="Recent courses"
        hint={coursesQuery.isLoading ? "Loading…" : `${avgProgress}% average progress`}
        action={
          <Link to="/learning" className="shrink-0 text-xs font-medium text-primary">
            All courses →
          </Link>
        }
      >
        {coursesQuery.isLoading ? (
          <Rows />
        ) : coursesQuery.isError ? (
          <Empty>Sign in to see your courses.</Empty>
        ) : recentCourses.length === 0 ? (
          <Empty>No courses yet — add your first one on the Learning page.</Empty>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {recentCourses.map((course) => (
              <article key={course.id} className="panel hover-lift p-4">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold">{course.title}</h3>
                    <p className="truncate text-xs text-muted-foreground">
                      {course.platform ?? "Self-paced"}
                    </p>
                  </div>
                  <span className="shrink-0 font-display text-sm font-semibold text-primary">
                    {course.progress}%
                  </span>
                </div>
                <ProgressBar value={course.progress} className="mt-3" />
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <StatusBadge status={course.status} />
                  {course.category && <Tag>{course.category}</Tag>}
                </div>
              </article>
            ))}
          </div>
        )}
      </Panel>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel
          title="Recent projects"
          hint={
            projectsQuery.isLoading
              ? "Loading…"
              : `${activeProjects.length} active · ${shippedProjects.length} shipped`
          }
          action={
            <Link to="/projects" className="shrink-0 text-xs font-medium text-primary">
              All projects →
            </Link>
          }
        >
          {projectsQuery.isLoading ? (
            <Rows />
          ) : projectsQuery.isError ? (
            <Empty>Sign in to see your projects.</Empty>
          ) : recentProjects.length === 0 ? (
            <Empty>No projects yet — start one on the Projects page.</Empty>
          ) : (
            <div className="grid gap-3">
              {recentProjects.map((project) => (
                <article key={project.id} className="panel hover-lift p-4">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                    <h3 className="min-w-0 truncate text-sm font-semibold">{project.name}</h3>
                    <StatusBadge status={project.status} />
                  </div>
                  {project.description && (
                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                      {project.description}
                    </p>
                  )}
                  <ProgressBar value={project.progress} className="mt-3" />
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {project.tech_stack.map((s: string) => (
                      <Tag key={s}>{s}</Tag>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
        </Panel>

        <Panel
          title="Recent internship opportunities"
          hint="Ranked by skill match"
          action={
            <Link to="/internships" className="shrink-0 text-xs font-medium text-primary">
              All roles →
            </Link>
          }
        >
          {internshipsQuery.isLoading ? (
            <Rows />
          ) : internships.length === 0 ? (
            <Empty>No internship opportunities found yet.</Empty>
          ) : (
            <div className="grid gap-3">
              {internships.map((item) => (
                <InternshipCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
