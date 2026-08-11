import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarCheck, Flame, GraduationCap, Timer } from "lucide-react";

import {
  CourseCard,
  InternshipCard,
  ProjectCard,
  RecommendationCard,
  RoutineList,
} from "@/components/nexa/cards";
import { Panel, StatTile } from "@/components/nexa/primitives";
import { PageHeader } from "@/components/layout/page-header";
import { ProgressBar } from "@/components/ui/progress-bar";
import {
  getCourses,
  getInternships,
  getProjects,
  getRecommendations,
  getRoutine,
  getStudent,
  routineCompletion,
} from "@/services/nexa";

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

function Dashboard() {
  const student = getStudent();
  const routine = getRoutine();
  const completion = routineCompletion(routine);
  const courses = getCourses().filter((c) => c.progress < 100);
  const projects = getProjects().filter((p) => p.status !== "Shipped");
  const internships = getInternships().slice(0, 3);
  const recs = getRecommendations();
  const done = routine.filter((t) => t.done).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Dashboard"
        title={`Good evening, ${student.name}`}
        description={`${done} of ${routine.length} routine tasks done, ${courses.length} active courses and ${internships.length} fresh internship openings.`}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          icon={CalendarCheck}
          label="Routine today"
          value={`${completion}%`}
          hint={`${done}/${routine.length} tasks complete`}
        />
        <StatTile
          icon={GraduationCap}
          label="Active courses"
          value={`${courses.length}`}
          hint="Learning in progress"
        />
        <StatTile
          icon={Flame}
          label="Streak"
          value={`${student.streak} days`}
          hint="Routine kept without a break"
        />
        <StatTile
          icon={Timer}
          label="Focus today"
          value={`${student.focusHours}h`}
          hint="Deep work logged"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <Panel
          title="Today's routine"
          hint={`${completion}% complete`}
          action={
            <Link to="/routine" className="shrink-0 text-xs font-medium text-primary">
              Open →
            </Link>
          }
        >
          <ProgressBar value={completion} />
          <div className="mt-3">
            <RoutineList tasks={routine} />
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
        title="Active courses"
        hint="Progress across your learning tracks"
        action={
          <Link to="/learning" className="shrink-0 text-xs font-medium text-primary">
            All courses →
          </Link>
        }
      >
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {courses.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </div>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel
          title="Active projects"
          hint="What you're building now"
          action={
            <Link to="/projects" className="shrink-0 text-xs font-medium text-primary">
              All projects →
            </Link>
          }
        >
          <div className="grid gap-3">
            {projects.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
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
          <div className="grid gap-3">
            {internships.map((item) => (
              <InternshipCard key={item.id} item={item} />
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
