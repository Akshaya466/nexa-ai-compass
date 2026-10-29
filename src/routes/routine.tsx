import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Clock, Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Panel, Tag } from "@/components/nexa/primitives";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
  createTask,
  deleteTask,
  listTasks,
  setCompleted,
  shortTime,
  timeInputValue,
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
  const [deleteTarget, setDeleteTarget] = useState<RoutineTaskRow | null>(null);
  const [form, setForm] = useState<RoutineTaskInput>(() => emptyForm(todayISO()));

  const tasksQuery = useQuery({
    queryKey: ["routine_tasks", date],
    queryFn: () => listTasks(date),
    retry: false,
  });

  const sortedTasks = useMemo(
    () =>
      [...(tasksQuery.data ?? [])].sort(
        (a, b) =>
          (a.start_time ?? "99:99").localeCompare(b.start_time ?? "99:99") ||
          a.created_at.localeCompare(b.created_at) ||
          a.id.localeCompare(b.id),
      ),
    [tasksQuery.data],
  );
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
      start_time: timeInputValue(task.start_time),
      end_time: timeInputValue(task.end_time),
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
          <Plus className="size-4" /> Add Task
        </Button>
      </div>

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
        <div className="space-y-3">
          {[1, 2, 3].map((item) => (
            <Skeleton key={item} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <Panel title="Your schedule" hint={`${sortedTasks.length} task${sortedTasks.length === 1 ? "" : "s"}`}>
          {sortedTasks.length > 0 ? (
            <ol className="divide-y divide-border">
              {sortedTasks.map((task) => (
                <li
                  key={task.id}
                  className="flex items-center gap-3 py-3 first:pt-0 last:pb-0 sm:gap-4"
                >
                  <button
                    type="button"
                    aria-label={task.completed ? `Mark ${task.task_name} incomplete` : `Mark ${task.task_name} complete`}
                    onClick={() => toggleMutation.mutate(task)}
                    disabled={toggleMutation.isPending}
                    className={cn(
                      "grid size-5 shrink-0 place-items-center rounded-md border transition-colors",
                      task.completed
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border hover:border-primary",
                    )}
                  >
                    {task.completed && <Check className="size-3.5" />}
                  </button>
                  <span className="flex w-24 shrink-0 items-center gap-1 text-xs font-medium text-muted-foreground sm:w-32 sm:text-sm">
                    <Clock className="size-3.5 shrink-0" />
                    {shortTime(task.start_time) || "Time not set"}
                    {task.end_time ? `–${shortTime(task.end_time)}` : ""}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        "truncate text-sm font-medium",
                        task.completed && "text-muted-foreground line-through",
                      )}
                    >
                      {task.task_name}
                    </p>
                    {(task.category || task.note) && (
                      <p className="mt-1 truncate text-xs text-muted-foreground">
                        {[task.category, task.note].filter(Boolean).join(" · ")}
                      </p>
                    )}
                  </div>
                  <Tag>{task.priority}</Tag>
                  <div className="flex shrink-0">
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
                      onClick={() => setDeleteTarget(task)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <div className="py-8 text-center">
              <p className="text-sm text-muted-foreground">No tasks planned for this day yet.</p>
              <Button variant="outline" className="mt-4" onClick={openNew}>
                <Plus className="size-4" /> Add your first task
              </Button>
            </div>
          )}
        </Panel>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit task" : "New task"}</DialogTitle>
            <DialogDescription>
              Add a task to your schedule. Tasks are ordered by their start time.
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
                  required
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
              disabled={!form.task_name.trim() || !form.start_time || saveMutation.isPending}
              onClick={() => saveMutation.mutate(form)}
            >
              {editing ? "Save changes" : "Add task"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this task?</AlertDialogTitle>
            <AlertDialogDescription>
              “{deleteTarget?.task_name}” will be permanently removed from your routine.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
                setDeleteTarget(null);
              }}
            >
              Delete task
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
