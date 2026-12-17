/** Shared limits and parsing for dashboard to-dos. */
export const TASK_LIMIT = 200;

/** Parses a YYYY-MM-DD or ISO date; null clears it, undefined leaves it unchanged. */
export function parseDueDate(value: unknown): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value !== "string") throw new Error("Invalid due date.");
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) throw new Error("Invalid due date.");
  return date;
}
