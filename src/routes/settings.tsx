import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { GmailConnectCard } from "@/components/nexa/gmail-connect-card";
import { Panel } from "@/components/nexa/primitives";

import { PageHeader } from "@/components/layout/page-header";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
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

function SettingsPage() {
  const student = getStudent();

  return (
    <div className="space-y-6">
      <Toaster />
      <PageHeader
        eyebrow="Settings"
        title="Preferences"
        description="Local-only for now. Accounts, sync and AI keys plug into the same screens later."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Profile" hint="Shown across Nexa">
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" defaultValue={student.name} />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="branch">Branch</Label>
                <Input id="branch" defaultValue={student.branch} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="year">Year</Label>
                <Input id="year" defaultValue={student.year} />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="goal">Primary goal</Label>
              <Input id="goal" defaultValue="Land a frontend engineering internship" />
            </div>
            <Button className="w-fit">Save profile</Button>
          </div>
        </Panel>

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
          {["Cloud sync", "Calendar"].map((item) => (
            <div key={item} className="rounded-xl border border-border bg-secondary/40 p-4">
              <p className="text-sm font-medium">{item}</p>
              <p className="mt-1 text-xs text-muted-foreground">Not connected</p>
            </div>
          ))}
        </div>
      </Panel>

    </div>
  );
}
