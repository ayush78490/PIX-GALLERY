/**
 * Where each kind of account lands. Clients (and signed-out visitors) get the
 * public site; photographers and event companies get their own dashboards.
 */
export const STUDIO_HOME = "/studio";
export const PLANNER_HOME = "/planner";

export function dashboardFor(role?: string | null): string | null {
  if (role === "photographer") return STUDIO_HOME;
  if (role === "organization") return PLANNER_HOME;
  return null;
}

/** Landing page after sign-in: the role's dashboard, or the public site. */
export function homeFor(role?: string | null) {
  return dashboardFor(role) ?? "/";
}

/**
 * Professionals can still browse the public site: following a "View public
 * site" link sets this for the rest of the tab session, so "/" stops bouncing
 * them back to their dashboard.
 */
export const VIEW_SITE_KEY = "pixgallery-view-site";

export function rememberViewSite() {
  if (typeof window !== "undefined") window.sessionStorage.setItem(VIEW_SITE_KEY, "1");
}

export function prefersSite() {
  return typeof window !== "undefined" && window.sessionStorage.getItem(VIEW_SITE_KEY) === "1";
}

export function clearViewSite() {
  if (typeof window !== "undefined") window.sessionStorage.removeItem(VIEW_SITE_KEY);
}
