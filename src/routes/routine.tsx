import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Clock, Pencil, Plus, Trash2 } from "lucide-react";
import type { FormEvent } from "react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Panel, Tag } from "@/components/nexa/primitives";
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
  ROUTINE_BUCKETS,
  bucketOf,
  bucketForTime,
  createTask,
  deleteTask,
  listTasks,
  setCompleted,
  shortTime,
  timeInputValue,
  todayISO,
  timeBelongsToBucket,
  updateTask,
  type RoutineTaskInput,
  type RoutineTaskRow,
  type RoutineBucket,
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
  start_time: ROUTINE_BUCKETS[1].defaultStartTime,
  end_time: ROUTINE_BUCKETS[1].defaultEndTime,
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
  const [selectedBucket, setSelectedBucket] = useState<RoutineBucket>("Morning");
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const saveInFlight = useRef(false);

  const tasksQuery = useQuery({
    queryKey: ["routine_tasks", date],
    queryFn: () => listTasks(date),
    retry: false,
  });

  const tasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data]);
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["routine_tasks", date] });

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
      setFormErrors({});
      toast.success(editing ? "Task updated" : "Task added");
    },
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => {
      saveInFlight.current = false;
    },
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
    () =>
      Object.fromEntries(
        ROUTINE_BUCKETS.map(({ name }) => [name, tasks.filter((task) => bucketOf(task) === name)]),
      ) as Record<RoutineBucket, RoutineTaskRow[]>,
    [tasks],
  );

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm(date));
    setSelectedBucket("Morning");
    setFormErrors({});
    setDialogOpen(true);
  };

  const openEdit = (task: RoutineTaskRow) => {
    setEditing(task);
    setSelectedBucket(bucketOf(task));
    setFormErrors({});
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

  const selectBucket = (bucket: RoutineBucket) => {
    const defaults = ROUTINE_BUCKETS.find((item) => item.name === bucket);
    if (!defaults) return;
    setSelectedBucket(bucket);
    setForm((current) => ({
      ...current,
      start_time: defaults.defaultStartTime,
      end_time: defaults.defaultEndTime,
    }));
    setFormErrors((current) => ({ ...current, start_time: "", end_time: "" }));
  };

  const setFormField = <K extends keyof RoutineTaskInput>(key: K, value: RoutineTaskInput[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setFormErrors((current) => ({ ...current, [key]: "" }));
  };

  const submitTask = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saveInFlight.current || saveMutation.isPending) return;

    const errors: Record<string, string> = {};
    if (!form.task_name.trim()) errors["task_name"] = "Enter a task title.";
    if (!form.task_date) errors["task_date"] = "Choose a date.";
    if (!form.start_time) {
      errors["start_time"] = "Choose a start time.";
    } else if (!timeBelongsToBucket(form.start_time, selectedBucket)) {
      errors["start_time"] = `Choose a start time within ${selectedBucket.toLowerCase()}.`;
    }
    if (form.end_time) {
      if (!form.start_time || form.end_time <= form.start_time) {
        errors["end_time"] = "End time must be later than the start time.";
      } else if (!timeBelongsToBucket(form.end_time, selectedBucket)) {
        errors["end_time"] = `Choose an end time within ${selectedBucket.toLowerCase()}.`;
      }
    }
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    saveInFlight.current = true;
    saveMutation.mutate(form);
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
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {["a", "b", "c", "d"].map((k) => (
            <Panel key={k} title="Loading" className="p-3 sm:p-4">
              <Skeleton className="h-20 w-full" />
            </Panel>
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {ROUTINE_BUCKETS.map(({ name, range }) => {
            const items = groups[name];
            return (
              <Panel key={name} title={name} hint={range} className="p-3 sm:p-4">
                {items.length ? (
                  <ol className="space-y-1">
                    {items.map((task) => (
                      <li
                        key={task.id}
                        className="flex items-start gap-2 rounded-lg px-1 py-1.5 transition-colors hover:bg-secondary/30"
                      >
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={task.completed}
                          aria-label={`${task.completed ? "Mark incomplete" : "Mark complete"}: ${task.task_name}`}
                          disabled={toggleMutation.isPending}
                          onClick={() => toggleMutation.mutate(task)}
                          className={cn(
                            "mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-wait disabled:opacity-60",
                            task.completed
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border hover:border-primary/60",
                          )}
                        >
                          {task.completed && <Check aria-hidden="true" className="size-3.5" />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <p
                            className={cn(
                              "break-words text-sm font-medium leading-snug",
                              task.completed && "text-muted-foreground line-through",
                            )}
                          >
                            {task.task_name}
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                              <Clock aria-hidden="true" className="size-3" />
                              {shortTime(task.start_time) || "Time not set"}
                              {task.end_time ? `–${shortTime(task.end_time)}` : ""}
                            </span>
                            {task.category && <Tag>{task.category}</Tag>}
                            <Tag>{task.priority} priority</Tag>
                          </div>
                          {task.note && (
                            <p className="mt-1.5 break-words text-xs text-muted-foreground">
                              {task.note}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0">
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label={`Edit ${task.task_name}`}
                            onClick={() => openEdit(task)}
                          >
                            <Pencil aria-hidden="true" className="size-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label={`Delete ${task.task_name}`}
                            onClick={() => deleteMutation.mutate(task.id)}
                          >
                            <Trash2 aria-hidden="true" className="size-4" />
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="py-1 text-xs text-muted-foreground">Nothing scheduled.</p>
                )}
              </Panel>
            );
          })}
        </div>
      )}

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (saveMutation.isPending) return;
          setDialogOpen(open);
          if (!open) setFormErrors({});
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit task" : "New task"}</DialogTitle>
            <DialogDescription>
              Choose a time period, then fine-tune the schedule as needed.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={submitTask} noValidate>
            <div className="grid gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="task_name">Task</Label>
                <Input
                  id="task_name"
                  value={form.task_name}
                  aria-invalid={Boolean(formErrors["task_name"])}
                  aria-describedby={formErrors["task_name"] ? "task-name-error" : undefined}
                  onChange={(e) => setFormField("task_name", e.target.value)}
                  placeholder="DSA — graphs (2 problems)"
                />
                {formErrors["task_name"] && (
                  <p id="task-name-error" role="alert" className="text-xs text-destructive">
                    {formErrors["task_name"]}
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="task_date">Date</Label>
                  <Input
                    id="task_date"
                    type="date"
                    value={form.task_date}
                    aria-invalid={Boolean(formErrors["task_date"])}
                    aria-describedby={formErrors["task_date"] ? "task-date-error" : undefined}
                    onChange={(e) => setFormField("task_date", e.target.value)}
                  />
                  {formErrors["task_date"] && (
                    <p id="task-date-error" role="alert" className="text-xs text-destructive">
                      {formErrors["task_date"]}
                    </p>
                  )}
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="task_period">Time period</Label>
                  <Select
                    value={selectedBucket}
                    onValueChange={(value) => selectBucket(value as RoutineBucket)}
                  >
                    <SelectTrigger id="task_period">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ROUTINE_BUCKETS.map(({ name, range }) => (
                        <SelectItem key={name} value={name}>
                          {name} · {range}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="start_time">Start time</Label>
                  <Input
                    id="start_time"
                    type="time"
                    value={form.start_time ?? ""}
                    aria-invalid={Boolean(formErrors["start_time"])}
                    aria-describedby={formErrors["start_time"] ? "start-time-error" : undefined}
                    onChange={(e) => {
                      const value = e.target.value;
                      setFormField("start_time", value);
                      if (value) setSelectedBucket(bucketForTime(value));
                    }}
                  />
                  {formErrors["start_time"] && (
                    <p id="start-time-error" role="alert" className="text-xs text-destructive">
                      {formErrors["start_time"]}
                    </p>
                  )}
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="end_time">End time</Label>
                  <Input
                    id="end_time"
                    type="time"
                    value={form.end_time ?? ""}
                    aria-invalid={Boolean(formErrors["end_time"])}
                    aria-describedby={formErrors["end_time"] ? "end-time-error" : undefined}
                    onChange={(e) => setFormField("end_time", e.target.value)}
                  />
                  {formErrors["end_time"] && (
                    <p id="end-time-error" role="alert" className="text-xs text-destructive">
                      {formErrors["end_time"]}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="task_category">Category</Label>
                  <Select
                    value={form.category ?? ""}
                    onValueChange={(value) => setFormField("category", value)}
                  >
                    <SelectTrigger id="task_category">
                      <SelectValue placeholder="Category" />
                    </SelectTrigger>
                    <SelectContent>
                      {TASK_CATEGORIES.map((category) => (
                        <SelectItem key={category} value={category}>
                          {category}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="task_priority">Priority</Label>
                  <Select
                    value={form.priority}
                    onValueChange={(value) => setFormField("priority", value as TaskPriority)}
                  >
                    <SelectTrigger id="task_priority">
                      <SelectValue placeholder="Priority" />
                    </SelectTrigger>
                    <SelectContent>
                      {TASK_PRIORITIES.map((priority) => (
                        <SelectItem key={priority} value={priority}>
                          {priority}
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
                  onChange={(e) => setFormField("note", e.target.value)}
                  placeholder="Optional details"
                />
              </div>
            </div>

            <DialogFooter className="mt-5">
              <Button
                type="button"
                variant="outline"
                disabled={saveMutation.isPending}
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? "Saving…" : editing ? "Save changes" : "Add task"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
