import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ExternalLink,
  Figma,
  FolderKanban,
  Github,
  Pencil,
  Plus,
  Rocket,
  Search,
  Trash2,
  Wrench,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/layout/page-header";
import { Panel, StatTile, StatusBadge, Tag } from "@/components/nexa/primitives";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ProgressBar } from "@/components/ui/progress-bar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Toaster } from "@/components/ui/sonner";
import {
  PROJECT_STATUSES,
  createProject,
  deleteProject,
  listProjects,
  updateProject,
  type ProjectInput,
  type ProjectRow,
  type ProjectStatus,
} from "@/services/projects";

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
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProjectsPage,
});

const emptyForm: ProjectInput = {
  name: "",
  description: "",
  tech_stack: [],
  github_url: null,
  live_url: null,
  figma_url: null,
  status: "Planning",
  notes: "",
  progress: 0,
  next_step: "",
};

function toForm(project: ProjectRow): ProjectInput {
  return {
    name: project.name,
    description: project.description ?? "",
    tech_stack: project.tech_stack ?? [],
    github_url: project.github_url,
    live_url: project.live_url,
    figma_url: project.figma_url,
    status: project.status,
    notes: project.notes ?? "",
    progress: project.progress,
    next_step: project.next_step ?? "",
  };
}

function ProjectsPage() {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ProjectStatus>("all");
  const [editing, setEditing] = useState<ProjectRow | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<ProjectInput>(emptyForm);
  const [stackText, setStackText] = useState("");

  const projectsQuery = useQuery({ queryKey: ["projects"], queryFn: listProjects, retry: false });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["projects"] });

  const saveMutation = useMutation({
    mutationFn: (payload: { id: string | undefined; input: ProjectInput }) =>
      payload.id ? updateProject(payload.id, payload.input) : createProject(payload.input),
    onSuccess: (_d, vars) => {
      invalidate();
      setDialogOpen(false);
      toast.success(vars.id ? "Project updated" : "Project added");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ProjectStatus }) =>
      updateProject(id, { status }),
    onSuccess: () => {
      invalidate();
      toast.success("Status updated");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteProject(id),
    onSuccess: () => {
      invalidate();
      toast.success("Project deleted");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const projects = projectsQuery.data ?? [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (!q) return true;
      return [p.name, p.description ?? "", p.notes ?? "", ...(p.tech_stack ?? [])]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [projects, query, statusFilter]);

  const active = filtered.filter((p) => p.status !== "Shipped");
  const shipped = filtered.filter((p) => p.status === "Shipped");

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setStackText("");
    setDialogOpen(true);
  }

  function openEdit(project: ProjectRow) {
    setEditing(project);
    const next = toForm(project);
    setForm(next);
    setStackText(next.tech_stack.join(", "));
    setDialogOpen(true);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error("Project name is required.");
      return;
    }
    const input: ProjectInput = {
      ...form,
      name: form.name.trim(),
      tech_stack: stackText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      github_url: form.github_url?.trim() || null,
      live_url: form.live_url?.trim() || null,
      figma_url: form.figma_url?.trim() || null,
    };
    saveMutation.mutate({ id: editing?.id, input });
  }

  const authError =
    projectsQuery.error instanceof Error && projectsQuery.error.message.includes("sign in");

  return (
    <div className="space-y-6">
      <Toaster />
      <PageHeader
        eyebrow="Projects"
        title="Your build board"
        description="Each project carries one next step, so you always know what to open first."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile icon={FolderKanban} label="Total" value={`${projects.length}`} />
        <StatTile
          icon={Wrench}
          label="Active"
          value={`${projects.filter((p) => p.status !== "Shipped").length}`}
          hint="Being built now"
        />
        <StatTile
          icon={Rocket}
          label="Shipped"
          value={`${projects.filter((p) => p.status === "Shipped").length}`}
          hint="Ready to show"
        />
      </div>

      <div className="panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects, stack or notes"
            className="pl-9"
            aria-label="Search projects"
          />
        </div>
        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as "all" | ProjectStatus)}
        >
          <SelectTrigger className="sm:w-44" aria-label="Filter by status">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {PROJECT_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button onClick={openCreate} className="shrink-0">
          <Plus className="size-4" />
          New project
        </Button>
      </div>

      {projectsQuery.isLoading && (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-44 rounded-2xl" />
          ))}
        </div>
      )}

      {projectsQuery.isError && (
        <Panel title="Can't load projects" hint="Something needs your attention">
          <p className="text-sm text-muted-foreground">{(projectsQuery.error as Error).message}</p>
          <div className="mt-4 flex gap-2">
            {authError ? (
              <Button asChild>
                <Link to="/auth">Sign in</Link>
              </Button>
            ) : (
              <Button onClick={() => projectsQuery.refetch()}>Try again</Button>
            )}
          </div>
        </Panel>
      )}

      {projectsQuery.isSuccess && projects.length === 0 && (
        <Panel title="No projects yet" hint="Start your build board">
          <p className="text-sm text-muted-foreground">
            Add your first project to track status, stack and the next step that moves it forward.
          </p>
          <Button className="mt-4" onClick={openCreate}>
            <Plus className="size-4" />
            Add project
          </Button>
        </Panel>
      )}

      {projectsQuery.isSuccess && projects.length > 0 && filtered.length === 0 && (
        <Panel title="No matches" hint="Try a different search or filter">
          <p className="text-sm text-muted-foreground">
            Nothing matches your current search and status filter.
          </p>
        </Panel>
      )}

      {projectsQuery.isSuccess && active.length > 0 && (
        <Panel title="Active" hint="Needs your attention">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {active.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                onEdit={openEdit}
                onDelete={(id) => deleteMutation.mutate(id)}
                onStatus={(id, status) => statusMutation.mutate({ id, status })}
              />
            ))}
          </div>
        </Panel>
      )}

      {projectsQuery.isSuccess && shipped.length > 0 && (
        <Panel title="Shipped" hint="Portfolio ready">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {shipped.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                onEdit={openEdit}
                onDelete={(id) => deleteMutation.mutate(id)}
                onStatus={(id, status) => statusMutation.mutate({ id, status })}
              />
            ))}
          </div>
        </Panel>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit project" : "New project"}</DialogTitle>
            <DialogDescription>
              Projects are private to your account and saved to your workspace.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                rows={3}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <Select
                  value={form.status}
                  onValueChange={(v) => setForm({ ...form, status: v as ProjectStatus })}
                >
                  <SelectTrigger id="status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PROJECT_STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="progress">Progress %</Label>
                <Input
                  id="progress"
                  type="number"
                  min={0}
                  max={100}
                  value={form.progress}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      progress: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                    })
                  }
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="stack">Tech stack (comma separated)</Label>
              <Input
                id="stack"
                value={stackText}
                onChange={(e) => setStackText(e.target.value)}
                placeholder="React, TypeScript, Postgres"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="next">Next step</Label>
              <Input
                id="next"
                value={form.next_step}
                onChange={(e) => setForm({ ...form, next_step: e.target.value })}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="github">GitHub URL</Label>
                <Input
                  id="github"
                  value={form.github_url ?? ""}
                  onChange={(e) => setForm({ ...form, github_url: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="live">Live URL</Label>
                <Input
                  id="live"
                  value={form.live_url ?? ""}
                  onChange={(e) => setForm({ ...form, live_url: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="figma">Figma URL</Label>
                <Input
                  id="figma"
                  value={form.figma_url ?? ""}
                  onChange={(e) => setForm({ ...form, figma_url: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                rows={3}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setDialogOpen(false)}
                disabled={saveMutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? "Saving…" : editing ? "Save changes" : "Add project"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ProjectCard({
  project,
  onEdit,
  onDelete,
  onStatus,
}: {
  project: ProjectRow;
  onEdit: (p: ProjectRow) => void;
  onDelete: (id: string) => void;
  onStatus: (id: string, status: ProjectStatus) => void;
}) {
  const links: { href: string | null; label: string; icon: typeof Github }[] = [
    { href: project.github_url, label: "GitHub", icon: Github },
    { href: project.live_url, label: "Live demo", icon: ExternalLink },
    { href: project.figma_url, label: "Figma", icon: Figma },
  ];

  return (
    <article className="panel hover-lift p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <h3 className="min-w-0 truncate text-sm font-semibold">{project.name}</h3>
        <StatusBadge status={project.status} />
      </div>
      {project.description && (
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{project.description}</p>
      )}
      <ProgressBar value={project.progress} className="mt-3" />
      {project.next_step && (
        <p className="mt-3 text-xs text-foreground/80">Next step · {project.next_step}</p>
      )}
      {project.notes && <p className="mt-2 text-xs text-muted-foreground">{project.notes}</p>}
      {project.tech_stack?.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {project.tech_stack.map((s) => (
            <Tag key={s}>{s}</Tag>
          ))}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-1">
        {links
          .filter((l) => !!l.href)
          .map((l) => (
            <Button key={l.label} asChild size="sm" variant="ghost">
              <a href={l.href!} target="_blank" rel="noreferrer noopener">
                <l.icon className="size-3.5" />
                {l.label}
              </a>
            </Button>
          ))}
      </div>

      <div className="mt-3 flex items-center gap-2 border-t border-border pt-3">
        <Select
          value={project.status}
          onValueChange={(v) => onStatus(project.id, v as ProjectStatus)}
        >
          <SelectTrigger className="h-8 flex-1 text-xs" aria-label={`Status for ${project.name}`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PROJECT_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button size="icon" variant="ghost" onClick={() => onEdit(project)} aria-label="Edit project">
          <Pencil className="size-4" />
        </Button>
        <Button
          size="icon"
          variant="ghost"
          onClick={() => onDelete(project.id)}
          aria-label="Delete project"
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
    </article>
  );
}
