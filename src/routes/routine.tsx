import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { Panel, StatTile } from "@/components/nexa/primitives";
import { RoutineList } from "@/components/nexa/cards";
import { PageHeader } from "@/components/layout/page-header";
import { ProgressBar } from "@/components/ui/progress-bar";
import { getRoutine, routineCompletion } from "@/services/nexa";
import { CalendarCheck, CheckCircle2, ListTodo } from "lucide-react";

export const Route = createFileRoute("/routine")({
  head: () => ({
    meta: [
      { title: "Daily Routine — Nexa" },
      {
        name: "description",
        content:
          "Track your day as a simple timeline of study, code, health and career blocks with live completion.",
      },
      { property: "og:title", content: "Daily Routine — Nexa" },
      {
        property: "og:description",
        content: "A calm timeline of today's study, code and career blocks.",
      },
    ],
  }),
  component: RoutinePage,
});

function RoutinePage() {
  const [tasks, setTasks] = useState(getRoutine);
  const completion = routineCompletion(tasks);
  const done = tasks.filter((t) => t.done).length;

  const groups = useMemo(() => {
    const bucketOf = (time: string) => {
      const hour = Number(time.slice(0, 2));
      return hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : "Evening";
    };
    return {
      Morning: tasks.filter((t) => bucketOf(t.time) === "Morning"),
      Afternoon: tasks.filter((t) => bucketOf(t.time) === "Afternoon"),
      Evening: tasks.filter((t) => bucketOf(t.time) === "Evening"),
    };
  }, [tasks]);

  const toggle = (id: string) =>
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Daily Routine"
        title="Today's plan"
        description="Check blocks off as you finish them. Nexa uses this timeline to shape its recommendations."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile icon={CalendarCheck} label="Completion" value={`${completion}%`} />
        <StatTile icon={CheckCircle2} label="Done" value={`${done}`} hint="Tasks completed" />
        <StatTile
          icon={ListTodo}
          label="Remaining"
          value={`${tasks.length - done}`}
          hint="Still open today"
        />
      </div>

      <Panel title="Progress" hint="Live for today">
        <ProgressBar value={completion} label="Routine completion" />
      </Panel>

      <div className="grid gap-4 lg:grid-cols-3">
        {Object.entries(groups).map(([label, items]) => (
          <Panel key={label} title={label} hint={`${items.length} blocks`}>
            {items.length ? (
              <RoutineList tasks={items} onToggle={toggle} />
            ) : (
              <p className="text-sm text-muted-foreground">Nothing scheduled.</p>
            )}
          </Panel>
        ))}
      </div>
    </div>
  );
}
