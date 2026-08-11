import { createFileRoute } from "@tanstack/react-router";
import { Clock, GraduationCap, Target } from "lucide-react";

import { CourseCard } from "@/components/nexa/cards";
import { Panel, StatTile, Tag } from "@/components/nexa/primitives";
import { PageHeader } from "@/components/layout/page-header";
import { getCourses } from "@/services/nexa";

export const Route = createFileRoute("/learning")({
  head: () => ({
    meta: [
      { title: "Learning & Courses — Nexa" },
      {
        name: "description",
        content:
          "All your active courses with simple progress bars, next lessons and the skills each track builds.",
      },
      { property: "og:title", content: "Learning & Courses — Nexa" },
      {
        property: "og:description",
        content: "Course progress, next lessons and skills in one clean view.",
      },
    ],
  }),
  component: LearningPage,
});

function LearningPage() {
  const courses = getCourses();
  const avg = Math.round(courses.reduce((s, c) => s + c.progress, 0) / courses.length);
  const hours = courses.reduce((s, c) => s + c.hoursLeft, 0);
  const skills = [...new Set(courses.flatMap((c) => c.tags))];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Learning"
        title="Courses in flight"
        description="Four tracks running in parallel. Nexa nudges the one that unblocks your nearest deadline."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile icon={GraduationCap} label="Courses" value={`${courses.length}`} hint="In progress" />
        <StatTile icon={Target} label="Average progress" value={`${avg}%`} />
        <StatTile icon={Clock} label="Hours left" value={`${hours}h`} hint="Across all tracks" />
      </div>

      <Panel title="Skills you're building" hint="Derived from course tags">
        <div className="flex flex-wrap gap-2">
          {skills.map((s) => (
            <Tag key={s}>{s}</Tag>
          ))}
        </div>
      </Panel>

      <Panel title="All courses" hint="Sorted by momentum">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {[...courses]
            .sort((a, b) => b.progress - a.progress)
            .map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
        </div>
      </Panel>
    </div>
  );
}
