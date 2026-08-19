import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarCheck, Check, CheckCircle2, Clock, ListTodo, Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Panel, StatTile, Tag } from "@/components/nexa/primitives";
import { PageHeader } from "@/components/layout/page-header";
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
import { cn } from "@/lib/utils";
import {
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  bucketOf,
  completionPercent,
  createTask,
  deleteTask,
  listTasks,
  setCompleted,
  shortTime,
  todayISO,
  updateTask,
  type RoutineTaskInput,
  type RoutineTaskRow,
  type TaskPriority,
} from "@/services/routine";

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
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RoutinePage,
});

const emptyForm = (date: string): RoutineTaskInput => ({
  task_name: "",
  task_date: date,
  start_time: "",
  end_time: "",
  category: "Study",
  priority: "Medium",
  completed: false,
  note: "",
});

function RoutinePage() {
  const queryClient = useQueryClient();
  const [date, setDate] = useState(todayISO);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<RoutineTaskRow | null>(null);
  const [form, setForm] = useState<RoutineTaskInput>(() => emptyForm(todayISO()));

  const tasksQuery = useQuery({
    queryKey: ["routine_tasks", date],
    queryFn: () => listTasks(date),
    retry: false,
  });

  const tasks = tasksQuery.data ?? [];
  const completion = completionPercent(tasks);
  const done = tasks.filter((t) => t.completed).length;

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["routine_tasks", date] });

  const saveMutation = useMutation({
    mutationFn: async (input: RoutineTaskInput) => {
      const payload = {
        ...input,
        task_name: input.task_name.trim(),
        start_time: input.start_time ? input.start_time : null,
        end_time: input.end_time ? input.end_time : null,
        category: input.category ? input.category : null,
      };
      return editing ? updateTask(editing.id, payload) : createTask(payload);
    },
    onSuccess: async () => {
      await invalidate();
      setDialogOpen(false);
      setEditing(null);
      toast.success(editing ? "Task updated" : "Task added");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleMutation = useMutation({
    mutationFn: (task: RoutineTaskRow) => setCompleted(task, !task.completed),
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteTask(id),
    onSuccess: async () => {
      await invalidate();
      toast.success("Task deleted");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const groups = useMemo(
    () => ({
      Morning: tasks.filter((t) => bucketOf(t) === "Morning"),
      Afternoon: tasks.filter((t) => bucketOf(t) === "Afternoon"),
      Evening: tasks.filter((t) => bucketOf(t) === "Evening"),
    }),
    [tasks],
  );

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm(date));
    setDialogOpen(true);
  };

  const openEdit = (task: RoutineTaskRow) => {
    setEditing(task);
    setForm({
      task_name: task.task_name,
      task_date: task.task_date,
      start_time: shortTime(task.start_time),
      end_time: shortTime(task.end_time),
      category: task.category ?? "",
      priority: task.priority,
      completed: task.completed,
      note: task.note ?? "",
    });
    setDialogOpen(true);
  };

  const error = tasksQuery.error as Error | null;
  const needsAuth = !!error && error.message.toLowerCase().includes("sign in");

  return (
    <div className="space-y-6">
      <Toaster />
      <PageHeader
        eyebrow="Daily Routine"
        title="Today's plan"
        description="Check blocks off as you finish them. Nexa uses this timeline to shape its recommendations."
      />

      <div className="flex flex-wrap items-end gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="routine-date" className="text-xs text-muted-foreground">
            Date
          </Label>
          <Input
            id="routine-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value || todayISO())}
            className="w-[180px]"
          />
        </div>
        <Button variant="outline" onClick={() => setDate(todayISO())}>
          Today
        </Button>
        <Button className="ml-auto" onClick={openNew}>
          <Plus className="size-4" /> Add task
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile icon={CalendarCheck} label="Completion" value={`${completion}%`} />
        <StatTile icon={CheckCircle2} label="Done" value={`${done}`} hint="Tasks completed" />
        <StatTile
          icon={ListTodo}
          label="Remaining"
          value={`${tasks.length - done}`}
          hint="Still open"
        />
      </div>

      <Panel title="Progress" hint={date === todayISO() ? "Live for today" : date}>
        <ProgressBar value={completion} label="Routine completion" />
      </Panel>

      {needsAuth ? (
        <Panel title="Sign in required">
          <p className="text-sm text-muted-foreground">
            Sign in to load and save your routine.{" "}
            <Link to="/auth" className="text-primary underline">
              Go to sign in
            </Link>
          </p>
        </Panel>
      ) : error ? (
        <Panel title="Something went wrong">
          <p className="text-sm text-muted-foreground">{error.message}</p>
          <Button variant="outline" className="mt-3" onClick={() => tasksQuery.refetch()}>
            Try again
          </Button>
        </Panel>
      ) : tasksQuery.isLoading ? (
        <div className="grid gap-4 lg:grid-cols-3">
          {["a", "b", "c"].map((k) => (
            <Panel key={k} title="Loading">
              <Skeleton className="h-24 w-full" />
            </Panel>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          {Object.entries(groups).map(([label, items]) => (
            <Panel key={label} title={label} hint={`${items.length} blocks`}>
              {items.length ? (
                <ol className="relative space-y-1">
                  {items.map((task) => (
                    <li key={task.id} className="group flex items-start gap-1">
                      <button
                        type="button"
                        onClick={() => toggleMutation.mutate(task)}
                        className="grid w-full grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-xl border border-transparent px-2 py-3 text-left transition-colors hover:border-border hover:bg-secondary/40"
                      >
                        <span
                          className={cn(
                            "mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border transition-colors",
                            task.completed
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border",
                          )}
                        >
                          {task.completed && <Check className="size-3.5" />}
                        </span>
                        <span className="min-w-0">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                              <Clock className="size-3" />
                              {shortTime(task.start_time) || "—"}
                              {task.end_time ? `–${shortTime(task.end_time)}` : ""}
                            </span>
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
                          {task.note && (
                            <span className="mt-1 block text-xs text-muted-foreground">
                              {task.note}
                            </span>
                          )}
                        </span>
                      </button>
                      <div className="mt-3 flex shrink-0 gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Edit ${task.task_name}`}
                          onClick={() => openEdit(task)}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Delete ${task.task_name}`}
                          onClick={() => deleteMutation.mutate(task.id)}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-muted-foreground">Nothing scheduled.</p>
              )}
            </Panel>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit task" : "New task"}</DialogTitle>
            <DialogDescription>
              Blocks are grouped into morning, afternoon and evening by start time.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="task_name">Task</Label>
              <Input
                id="task_name"
                value={form.task_name}
                onChange={(e) => setForm({ ...form, task_name: e.target.value })}
                placeholder="DSA — graphs (2 problems)"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="grid gap-1.5">
                <Label htmlFor="task_date">Date</Label>
                <Input
                  id="task_date"
                  type="date"
                  value={form.task_date}
                  onChange={(e) => setForm({ ...form, task_date: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="start_time">Start time</Label>
                <Input
                  id="start_time"
                  type="time"
                  value={form.start_time ?? ""}
                  onChange={(e) => setForm({ ...form, start_time: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="end_time">End time</Label>
                <Input
                  id="end_time"
                  type="time"
                  value={form.end_time ?? ""}
                  onChange={(e) => setForm({ ...form, end_time: e.target.value })}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label>Category</Label>
                <Select
                  value={form.category ?? ""}
                  onValueChange={(v) => setForm({ ...form, category: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Category" />
                  </SelectTrigger>
                  <SelectContent>
                    {TASK_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label>Priority</Label>
                <Select
                  value={form.priority}
                  onValueChange={(v) => setForm({ ...form, priority: v as TaskPriority })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Priority" />
                  </SelectTrigger>
                  <SelectContent>
                    {TASK_PRIORITIES.map((p) => (
                      <SelectItem key={p} value={p}>
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="note">Notes</Label>
              <Textarea
                id="note"
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                placeholder="Optional details"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!form.task_name.trim() || saveMutation.isPending}
              onClick={() => saveMutation.mutate(form)}
            >
              {editing ? "Save changes" : "Add task"}
            </Button>
          </DialogFooter>
        </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
