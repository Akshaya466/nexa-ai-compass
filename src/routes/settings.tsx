import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import { GmailConnectCard } from "@/components/nexa/gmail-connect-card";
import { Panel } from "@/components/nexa/primitives";

import { PageHeader } from "@/components/layout/page-header";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { deleteAccount } from "@/lib/account.functions";
import { Trash2 } from "lucide-react";
import { getProfile, saveProfile } from "@/services/profile";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Nexa" },
      {
        name: "description",
        content:
          "Tune your profile, focus preferences and Nexa's assistant behaviour. Integrations connect later.",
      },
      { property: "og:title", content: "Settings — Nexa" },
      {
        property: "og:description",
        content: "Profile, focus preferences and assistant behaviour.",
      },
    ],
  }),
  component: SettingsPage,
});

function ToggleRow({
  title,
  description,
  defaultOn,
}: {
  title: string;
  description: string;
  defaultOn?: boolean;
}) {
  const [on, setOn] = useState(Boolean(defaultOn));
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-border py-4 last:border-0 last:pb-0">
      <div className="min-w-0">
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      </div>
      <Switch checked={on} onCheckedChange={setOn} aria-label={title} />
    </div>
  );
}

function ProfilePanel() {
  const queryClient = useQueryClient();
  const profileQuery = useQuery({ queryKey: ["profile"], queryFn: getProfile, retry: false });

  const [name, setName] = useState("");
  const [branch, setBranch] = useState("");
  const [year, setYear] = useState("");
  const [goal, setGoal] = useState("");

  // Hydrate the form from the saved profile once it loads (and after refetches).
  useEffect(() => {
    const p = profileQuery.data;
    if (!p) return;
    setName(p.name ?? "");
    setBranch(p.branch ?? "");
    setYear(p.year ?? "");
    setGoal(p.primary_goal ?? "");
  }, [profileQuery.data]);

  const saveMutation = useMutation({
    mutationFn: saveProfile,
    onSuccess: (saved) => {
      queryClient.setQueryData(["profile"], saved);
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      toast.success("Profile saved.");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not save your profile.");
    },
  });

  if (profileQuery.isLoading) {
    return (
      <Panel title="Profile" hint="Shown across Nexa">
        <p className="text-sm text-muted-foreground">Loading your profile…</p>
      </Panel>
    );
  }

  if (profileQuery.isError) {
    return (
      <Panel title="Profile" hint="Shown across Nexa">
        <p className="text-sm text-muted-foreground">
          {profileQuery.error instanceof Error
            ? profileQuery.error.message
            : "Could not load your profile."}
        </p>
      </Panel>
    );
  }

  return (
    <Panel title="Profile" hint="Shown across Nexa">
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          saveMutation.mutate({ name, branch, year, primary_goal: goal });
        }}
      >
        <div className="grid gap-2">
          <Label htmlFor="name">Name</Label>
          <Input id="name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="branch">Branch</Label>
            <Input id="branch" value={branch} onChange={(e) => setBranch(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="year">Year</Label>
            <Input id="year" value={year} onChange={(e) => setYear(e.target.value)} />
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="goal">Primary goal</Label>
          <Input id="goal" value={goal} onChange={(e) => setGoal(e.target.value)} />
        </div>
        <Button type="submit" className="w-fit" disabled={saveMutation.isPending}>
          {saveMutation.isPending ? "Saving…" : "Save profile"}
        </Button>
      </form>
    </Panel>
  );
}

function DeleteAccountPanel() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");

  const deleteAccountFn = useServerFn(deleteAccount);
  const deletion = useMutation({
    mutationFn: async () => {
      if (confirmation !== "DELETE MY ACCOUNT") {
        throw new Error(
          'Please type "DELETE MY ACCOUNT" to confirm irreversible deletion.',
        );
      }
      return deleteAccountFn({ data: undefined });
    },
    onSuccess: async () => {
      toast.success("Account deleted.");
      await supabase.auth.signOut();
      queryClient.clear();
      navigate({ to: "/auth" });
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Could not delete your account.",
      );
    },
  });

  return (
    <Panel title="Delete Account" hint="Permanently remove your Nexa account and all data">
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogTrigger asChild>
          <Button variant="destructive" size="sm" disabled={deletion.isPending}>
            {deletion.isPending ? "Deleting…" : <><Trash2 className="mr-2 size-4" />Delete my account</>}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogPortal>
          <AlertDialogOverlay />
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete your account?</AlertDialogTitle>
              <AlertDialogDescription>
                This action is irreversible. All your data — profile, chat
                history, routines, courses, projects, internships, trends,
                uploaded files, and Gmail connection — will be permanently
                deleted from Nexa.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <div className="space-y-3">
                <Label htmlFor="delete-confirmation">Type "DELETE MY ACCOUNT"</Label>
                <Input
                  id="delete-confirmation"
                  value={confirmation}
                  onChange={(e) => setConfirmation(e.target.value)}
                  disabled={deletion.isPending}
                />
                <AlertDialogFooter>
                  <AlertDialogCancel asChild>
                    <Button variant="outline" disabled={deletion.isPending}>
                      Cancel
                    </Button>
                  </AlertDialogCancel>
                  <AlertDialogAction asChild>
                    <Button
                      variant="destructive"
                      onClick={() => deletion.mutate()}
                      disabled={
                        deletion.isPending || confirmation !== "DELETE MY ACCOUNT"
                      }
                    >
                      {deletion.isPending ? "Deleting…" : "Delete my account"}
                    </Button>
                  </AlertDialogAction>
                </AlertDialogFooter>
              </div>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogPortal>
      </AlertDialog>
    </Panel>
  );
}

function SettingsPage() {
  return (
    <div className="space-y-6">
      <Toaster />
      <PageHeader
        eyebrow="Settings"
        title="Preferences"
        description="Local-only for now. Accounts, sync and AI keys plug into the same screens later."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <ProfilePanel />

        <Panel title="Assistant behaviour" hint="How Nexa talks to you">
          <div>
            <ToggleRow
              title="Proactive recommendations"
              description="Let Nexa surface focus and skill-gap cards on the dashboard."
              defaultOn
            />
            <ToggleRow
              title="Routine reminders"
              description="Nudge me when a scheduled block starts."
              defaultOn
            />
            <ToggleRow
              title="Internship alerts"
              description="Notify me about roles above an 80% skill match."
              defaultOn
            />
            <ToggleRow
              title="Concise replies"
              description="Prefer short, list-first answers in AI Chat."
            />
          </div>
        </Panel>
      </div>

      <Panel title="Integrations" hint="Connect your own accounts">
        <div className="grid gap-3 sm:grid-cols-3">
          <GmailConnectCard />
        </div>
      </Panel>

      <DeleteAccountPanel />

    </div>
  );
}
