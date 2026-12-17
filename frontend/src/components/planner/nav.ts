import type { DashLink } from "@/components/dashboard/DashboardShell";

/** "Manage" links shared by every page of the planner's workspace. */
export const PLANNER_LINKS: DashLink[] = [
  { href: "/planner", label: "Dashboard", icon: "grid" },
  { href: "/planner/events", label: "Managed events", icon: "calendar" },
  { href: "/planner/events/new", label: "New event", icon: "plus" },
  { href: "/workspace", label: "Company workspace", icon: "flag" },
  { href: "/workspace#team", label: "Hire photographers", icon: "users" },
  { href: "/photographers", label: "Browse photographers", icon: "search" },
  { href: "/notifications", label: "Notifications", icon: "bell" },
  { href: "/profile", label: "Account", icon: "user" },
];
