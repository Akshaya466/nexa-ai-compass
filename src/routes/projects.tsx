import { createFileRoute } from "@tanstack/react-router";
import { FolderKanban, Rocket, Wrench } from "lucide-react";

import { ProjectCard } from "@/components/nexa/cards";
import { Panel, StatTile } from "@/components/nexa/primitives";
import { PageHeader } from "@/components/layout/page-header";
import { getProjects } from "@/services/nexa";

export const Route = createFileRoute("/projects")({
  head: () => ({
    meta: [
      { title: "Projects — Nexa" },
      {
        name: "description",
        content:
          "Track every build with status badges, progress bars and the single next step that moves it forward.",
      },
      { property: "og:title", content: "Projects — Nexa" },
      {
        property: "og:description",
        content: "Status, progress and next steps for every project you're building.",
      },
    ],
  }),
  component: ProjectsPage,
});

function ProjectsPage() {
  const projects = getProjects();
  const active = projects.filter((p) => p.status !== "Shipped");
  const shipped = projects.filter((p) => p.status === "Shipped");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Projects"
        title="Your build board"
        description="Each project carries one next step, so you always know what to open first."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile icon={FolderKanban} label="Total" value={`${projects.length}`} />
        <StatTile icon={Wrench} label="Active" value={`${active.length}`} hint="Being built now" />
        <StatTile icon={Rocket} label="Shipped" value={`${shipped.length}`} hint="Ready to show" />
      </div>

      <Panel title="Active" hint="Needs your attention">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {active.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      </Panel>

      <Panel title="Shipped" hint="Portfolio ready">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {shipped.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      </Panel>
    </div>
  );
}
