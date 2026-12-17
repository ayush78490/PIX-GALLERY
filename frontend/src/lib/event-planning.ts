/** Managed events for event planners: crew assignments, Drive deliveries and the client photo library. */

export type CrewRole = "photographer" | "assistant";

export type CrewPerson = {
  id: string;
  name?: string | null;
  image?: string | null;
  role?: string | null;
  profile?: { displayName?: string | null } | null;
};

export type Assignment = {
  id: string;
  eventId: string;
  userId: string | null;
  name: string | null;
  role: CrewRole;
  leadId: string | null;
  driveFolderId: string | null;
  driveLink: string | null;
  note: string | null;
  submittedAt: string | null;
  sortOrder: number;
  createdAt: string;
  user: CrewPerson | null;
};

export type PlannerEventSummary = {
  id: string;
  title: string;
  location: string | null;
  eventDate: string | null;
  endDate: string | null;
  clientName: string | null;
  libraryCode: string | null;
  createdAt: string;
  crew: number;
  photographers: number;
  delivered: number;
};

export type PlannerEventDetail = {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  eventDate: string | null;
  endDate: string | null;
  clientName: string | null;
  clientEmail: string | null;
  clientPhone: string | null;
  libraryCode: string | null;
  createdAt: string;
  updatedAt: string;
  assignments: Assignment[];
};

export type MyAssignment = Assignment & {
  assistants: Assignment[];
  event: {
    id: string;
    title: string;
    location: string | null;
    eventDate: string | null;
    endDate: string | null;
    clientName: string | null;
    owner: { id: string; name: string | null; organization: { id: string; orgName: string | null; logo: string | null } | null };
  };
};

export type LibraryContributor = {
  id: string;
  role: CrewRole;
  name: string;
  userId: string | null;
  image: string | null;
  driveFolderId: string;
  submittedAt: string | null;
};

export type LibraryData = {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  eventDate: string | null;
  endDate: string | null;
  clientName: string | null;
  organization: { id: string | null; name: string; logo: string | null };
  contributors: LibraryContributor[];
};

/** Name shown for a crew member: profile name, account name, or the typed name. */
export function crewName(assignment: Pick<Assignment, "name" | "user">) {
  return assignment.user?.profile?.displayName?.trim() || assignment.user?.name?.trim() || assignment.name?.trim() || "Crew member";
}

export const ROLE_LABEL: Record<CrewRole, string> = { photographer: "Photographer", assistant: "Assistant" };

export type EventStage = "unscheduled" | "upcoming" | "today" | "delivering" | "delivered";

/**
 * Where an event stands: before it (upcoming / today), after it while links
 * are still coming in (delivering), or with every link in (delivered).
 */
export function eventStage(event: { eventDate: string | null; endDate: string | null }, crew: number, delivered: number): EventStage {
  if (!event.eventDate) return "unscheduled";
  const start = new Date(event.eventDate);
  const end = new Date(event.endDate ?? event.eventDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const endDay = new Date(end);
  endDay.setHours(0, 0, 0, 0);
  const startDay = new Date(start);
  startDay.setHours(0, 0, 0, 0);
  if (startDay > today) return "upcoming";
  if (endDay >= today) return "today";
  return crew > 0 && delivered >= crew ? "delivered" : "delivering";
}

export const STAGE_LABEL: Record<EventStage, string> = {
  unscheduled: "No date yet",
  upcoming: "Upcoming",
  today: "Happening now",
  delivering: "Awaiting photos",
  delivered: "All photos in",
};

/** Literal classes per stage (Tailwind can't see built-up class names). */
export const STAGE_TONE: Record<EventStage, string> = {
  unscheduled: "border-ink/15 text-muted",
  upcoming: "border-ink/20 text-ink",
  today: "border-bronze/50 bg-bronze/10 text-ink",
  delivering: "border-[#a1392b]/30 bg-[#a1392b]/5 text-[#7d2c21]",
  delivered: "border-[#2f6b47]/30 bg-[#2f6b47]/10 text-[#24533a]",
};

export function libraryPath(code: string) {
  return `/library/${code}`;
}

export function libraryUrl(code: string) {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}${libraryPath(code)}`;
}

/** "12 Feb 2027", or "12 – 14 Feb 2027" for multi-day events. */
export function formatEventDates(eventDate: string | null, endDate: string | null) {
  if (!eventDate) return "Date not set";
  const start = new Date(eventDate);
  const format = (d: Date, opts: Intl.DateTimeFormatOptions) => d.toLocaleDateString("en-IN", opts);
  if (!endDate) return format(start, { day: "numeric", month: "short", year: "numeric" });
  const end = new Date(endDate);
  if (start.toDateString() === end.toDateString()) return format(start, { day: "numeric", month: "short", year: "numeric" });
  const sameMonth = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();
  return sameMonth
    ? `${start.getDate()} – ${format(end, { day: "numeric", month: "short", year: "numeric" })}`
    : `${format(start, { day: "numeric", month: "short" })} – ${format(end, { day: "numeric", month: "short", year: "numeric" })}`;
}

/** yyyy-mm-dd for <input type="date">, in local time. */
export function toDateInput(value: string | null) {
  if (!value) return "";
  const d = new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** <input type="date"> value → ISO string at local midnight (so the day doesn't shift by time zone). */
export function fromDateInput(value: string) {
  return value ? new Date(`${value}T00:00`).toISOString() : null;
}
