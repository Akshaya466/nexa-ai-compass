import { Link, useRouterState } from "@tanstack/react-router";
import {
  Bot,
  Briefcase,
  CalendarCheck,
  FolderKanban,
  FolderOpen,
  GraduationCap,
  LayoutDashboard,
  Settings,
  TrendingUp,
} from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { useQuery } from "@tanstack/react-query";

import { getProfile } from "@/services/profile";

const nav = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "AI Chat", url: "/chat", icon: Bot },
  { title: "Daily Routine", url: "/routine", icon: CalendarCheck },
  { title: "Learning", url: "/learning", icon: GraduationCap },
  { title: "Projects", url: "/projects", icon: FolderKanban },
  { title: "Internships", url: "/internships", icon: Briefcase },
  { title: "Trending", url: "/trending", icon: TrendingUp },
  { title: "Files", url: "/files", icon: FolderOpen },
] as const;

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const isActive = (url: string) => (url === "/" ? pathname === "/" : pathname.startsWith(url));

  // Same ["profile"] query key as Settings → Profile, so saving the form
  // invalidates this card immediately; RLS scopes the row to the signed-in user.
  const profileQuery = useQuery({ queryKey: ["profile"], queryFn: getProfile, retry: false });
  const profile = profileQuery.data ?? null;
  const subtitle = [profile?.branch, profile?.year].filter(Boolean).join(" · ");

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarHeader className="px-3 py-4">
        <div className="flex items-center gap-3">
          <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/12 text-primary accent-glow">
            <span className="font-display text-sm font-bold">N</span>
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-semibold tracking-tight">Nexa</p>
              <p className="truncate text-xs text-muted-foreground">Student AI assistant</p>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="scrollbar-slim">
        <SidebarGroup>
          {!collapsed && <SidebarGroupLabel>Command center</SidebarGroupLabel>}
          <SidebarGroupContent>
            <SidebarMenu>
              {nav.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild isActive={isActive(item.url)} tooltip={item.title}>
                    <Link to={item.url} className="flex items-center gap-3">
                      <item.icon className="size-4 shrink-0" />
                      {!collapsed && <span className="truncate">{item.title}</span>}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="gap-2 px-2 pb-4">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={isActive("/settings")} tooltip="Settings">
              <Link to="/settings" className="flex items-center gap-3">
                <Settings className="size-4 shrink-0" />
                {!collapsed && <span>Settings</span>}
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>

        {!collapsed && (
          <div className="mt-1 rounded-xl border border-sidebar-border bg-background/40 p-3">
            <p className="truncate text-sm font-medium">
              {profileQuery.isLoading ? "…" : (profile?.name ?? "Student")}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {subtitle || "Set up your profile in Settings"}
            </p>
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
