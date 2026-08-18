import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Clock,
  ExternalLink,
  GraduationCap,
  Pencil,
  Plus,
  Search,
  Target,
  Trash2,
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
  COURSE_STATUSES,
  createCourse,
  deleteCourse,
  listCourses,
  statusForProgress,
  updateCourse,
  type CourseInput,
  type CourseRow,
  type CourseStatus,
} from "@/services/courses";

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
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LearningPage,
});

const emptyForm: CourseInput = {
  name: "",
  platform: null,
  url: null,
  category: null,
  progress: 0,
  status: "Not Started",
  start_date: null,
  completed_at: null,
  notes: "",
  next_lesson: "",
  tags: [],
};

function toForm(course: CourseRow): CourseInput {
  return {
    name: course.title,
    platform: course.platform,
    url: course.url,
    category: course.category,
    progress: course.progress,
    status: course.status,
    start_date: course.start_date,
    completed_at: course.completed_at,
    notes: course.notes ?? "",
    next_lesson: course.next_lesson ?? "",
    tags: course.tags ?? [],
  };
}

function LearningPage() {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | CourseStatus>("all");
  const [editing, setEditing] = useState<CourseRow | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<CourseInput>(emptyForm);
  const [tagsText, setTagsText] = useState("");

  const coursesQuery = useQuery({ queryKey: ["courses"], queryFn: listCourses, retry: false });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["courses"] });

  const saveMutation = useMutation({
    mutationFn: (payload: { course: CourseRow | null; input: CourseInput }) =>
      payload.course ? updateCourse(payload.course, payload.input) : createCourse(payload.input),
    onSuccess: (_d, vars) => {
      invalidate();
      setDialogOpen(false);
      toast.success(vars.course ? "Course updated" : "Course added");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const progressMutation = useMutation({
    mutationFn: ({ course, progress }: { course: CourseRow; progress: number }) =>
      updateCourse(course, { progress }),
    onSuccess: (row) => {
      invalidate();
      toast.success(row.progress >= 100 ? "Course completed" : "Progress updated");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteCourse(id),
    onSuccess: () => {
      invalidate();
      toast.success("Course deleted");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const courses = coursesQuery.data ?? [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return courses.filter((c) => {
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (!q) return true;
      return [
        c.title,
        c.platform ?? "",
        c.category ?? "",
        c.notes ?? "",
        c.next_lesson ?? "",
        ...(c.tags ?? []),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [courses, query, statusFilter]);

  const avg =
    courses.length === 0
      ? 0
      : Math.round(courses.reduce((s, c) => s + c.progress, 0) / courses.length);
  const hours = courses.reduce((s, c) => s + Number(c.hours_spent ?? 0), 0);
  const skills = [...new Set(courses.flatMap((c) => c.tags ?? []))];

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setTagsText("");
    setDialogOpen(true);
  }

  function openEdit(course: CourseRow) {
    setEditing(course);
    const next = toForm(course);
    setForm(next);
    setTagsText(next.tags.join(", "));
    setDialogOpen(true);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error("Course name is required.");
      return;
    }
    const input: CourseInput = {
      ...form,
      name: form.name.trim(),
      platform: form.platform?.trim() || null,
      url: form.url?.trim() || null,
      category: form.category?.trim() || null,
      start_date: form.start_date || null,
      tags: tagsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    };
    saveMutation.mutate({ course: editing, input });
  }

  const authError =
    coursesQuery.error instanceof Error && coursesQuery.error.message.includes("sign in");

  return (
    <div className="space-y-6">
      <Toaster />
      <PageHeader
        eyebrow="Learning"
        title="Courses in flight"
        description="Every track you're running, with progress that updates status automatically."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile
          icon={GraduationCap}
          label="Courses"
          value={`${courses.length}`}
          hint={`${courses.filter((c) => c.status === "In Progress").length} in progress`}
        />
        <StatTile icon={Target} label="Average progress" value={`${avg}%`} />
        <StatTile icon={Clock} label="Hours spent" value={`${hours}h`} hint="Across all tracks" />
      </div>

      <div className="panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search courses, platform or tags"
            className="pl-9"
            aria-label="Search courses"
          />
        </div>
        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as "all" | CourseStatus)}
        >
          <SelectTrigger className="sm:w-44" aria-label="Filter by status">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {COURSE_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button onClick={openCreate} className="shrink-0">
          <Plus className="size-4" />
          New course
        </Button>
      </div>

      {coursesQuery.isLoading && (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-44 rounded-2xl" />
          ))}
        </div>
      )}

      {coursesQuery.isError && (
        <Panel title="Can't load courses" hint="Something needs your attention">
          <p className="text-sm text-muted-foreground">{(coursesQuery.error as Error).message}</p>
          <div className="mt-4 flex gap-2">
            {authError ? (
              <Button asChild>
                <Link to="/auth">Sign in</Link>
              </Button>
            ) : (
              <Button onClick={() => coursesQuery.refetch()}>Try again</Button>
            )}
          </div>
        </Panel>
      )}

      {coursesQuery.isSuccess && courses.length === 0 && (
        <Panel title="No courses yet" hint="Start your learning board">
          <p className="text-sm text-muted-foreground">
            Add your first course to track progress, platform and the next lesson to open.
          </p>
          <Button className="mt-4" onClick={openCreate}>
            <Plus className="size-4" />
            Add course
          </Button>
        </Panel>
      )}

      {coursesQuery.isSuccess && courses.length > 0 && skills.length > 0 && (
        <Panel title="Skills you're building" hint="Derived from course tags">
          <div className="flex flex-wrap gap-2">
            {skills.map((s) => (
              <Tag key={s}>{s}</Tag>
            ))}
          </div>
        </Panel>
      )}

      {coursesQuery.isSuccess && courses.length > 0 && filtered.length === 0 && (
        <Panel title="No matches" hint="Try a different search or filter">
          <p className="text-sm text-muted-foreground">
            Nothing matches your current search and status filter.
          </p>
        </Panel>
      )}

      {coursesQuery.isSuccess && filtered.length > 0 && (
        <Panel title="All courses" hint="Sorted by momentum">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {[...filtered]
              .sort((a, b) => b.progress - a.progress)
              .map((course) => (
                <CourseCard
                  key={course.id}
                  course={course}
                  onEdit={openEdit}
                  onDelete={(id) => deleteMutation.mutate(id)}
                  onProgress={(c, progress) => progressMutation.mutate({ course: c, progress })}
                />
              ))}
          </div>
        </Panel>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit course" : "New course"}</DialogTitle>
            <DialogDescription>
              Courses are private to your account and saved to your workspace.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="course-name">Course name</Label>
              <Input
                id="course-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="platform">Platform</Label>
                <Input
                  id="platform"
                  value={form.platform ?? ""}
                  onChange={(e) => setForm({ ...form, platform: e.target.value })}
                  placeholder="Coursera, NPTEL…"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="category">Category</Label>
                <Input
                  id="category"
                  value={form.category ?? ""}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  placeholder="DSA, ML, Cloud…"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="url">Course URL</Label>
              <Input
                id="url"
                value={form.url ?? ""}
                onChange={(e) => setForm({ ...form, url: e.target.value })}
                placeholder="https://…"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="progress">Progress %</Label>
                <Input
                  id="progress"
                  type="number"
                  min={0}
                  max={100}
                  value={form.progress}
                  onChange={(e) => {
                    const progress = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                    setForm({ ...form, progress, status: statusForProgress(progress) });
                  }}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <Input
                  id="status"
                  value={statusForProgress(form.progress)}
                  readOnly
                  aria-describedby="status-hint"
                />
                <p id="status-hint" className="text-xs text-muted-foreground">
                  Set automatically from progress.
                </p>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="start-date">Start date</Label>
                <Input
                  id="start-date"
                  type="date"
                  value={form.start_date ?? ""}
                  onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="next-lesson">Next lesson</Label>
                <Input
                  id="next-lesson"
                  value={form.next_lesson}
                  onChange={(e) => setForm({ ...form, next_lesson: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="tags">Tags (comma separated)</Label>
              <Input
                id="tags"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="React, TypeScript"
              />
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
                {saveMutation.isPending ? "Saving…" : editing ? "Save changes" : "Add course"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const PROGRESS_STEPS = [0, 25, 50, 75, 100];

function CourseCard({
  course,
  onEdit,
  onDelete,
  onProgress,
}: {
  course: CourseRow;
  onEdit: (c: CourseRow) => void;
  onDelete: (id: string) => void;
  onProgress: (course: CourseRow, progress: number) => void;
}) {
  return (
    <article className="panel hover-lift p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold">{course.title}</h3>
          <p className="truncate text-xs text-muted-foreground">
            {[course.platform, course.category].filter(Boolean).join(" · ") || "Self-paced"}
          </p>
        </div>
        <StatusBadge status={course.status} />
      </div>
      <div className="mt-3 flex items-center gap-3">
        <ProgressBar value={course.progress} className="min-w-0 flex-1" />
        <span className="shrink-0 font-display text-sm font-semibold text-primary">
          {course.progress}%
        </span>
      </div>
      {course.next_lesson && (
        <p className="mt-3 text-xs text-muted-foreground">Next · {course.next_lesson}</p>
      )}
      {course.notes && <p className="mt-2 text-xs text-muted-foreground">{course.notes}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {(course.tags ?? []).map((t) => (
          <Tag key={t}>{t}</Tag>
        ))}
        {course.start_date && <Tag>Started {course.start_date}</Tag>}
        {course.completed_at && (
          <Tag>Completed {new Date(course.completed_at).toLocaleDateString()}</Tag>
        )}
      </div>

      {course.url && (
        <div className="mt-3">
          <Button asChild size="sm" variant="ghost">
            <a href={course.url} target="_blank" rel="noreferrer noopener">
              <ExternalLink className="size-3.5" />
              Open course
            </a>
          </Button>
        </div>
      )}

      <div className="mt-3 flex items-center gap-2 border-t border-border pt-3">
        <Select
          value={String(course.progress)}
          onValueChange={(v) => onProgress(course, Number(v))}
        >
          <SelectTrigger className="h-8 flex-1 text-xs" aria-label={`Progress for ${course.title}`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PROGRESS_STEPS.map((p) => (
              <SelectItem key={p} value={String(p)}>
                {p}%
              </SelectItem>
            ))}
            {!PROGRESS_STEPS.includes(course.progress) && (
              <SelectItem value={String(course.progress)}>{course.progress}%</SelectItem>
            )}
          </SelectContent>
        </Select>
        <Button size="icon" variant="ghost" aria-label="Edit course" onClick={() => onEdit(course)}>
          <Pencil className="size-4" />
        </Button>
        <Button
          size="icon"
          variant="ghost"
          aria-label="Delete course"
          onClick={() => onDelete(course.id)}
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
    </article>
  );
}
