import Link from "next/link";
import Icon, { type IconName } from "@/components/Icon";
import { Progress } from "@/components/dashboard/Charts";
import { parsePayload, relativeDay, type DashNotification } from "@/lib/dashboard";
import { timeAgo } from "@/lib/format";

export type SetupItem = { key: string; label: string; done: boolean; href: string };

/** "Finish setting up" list with progress; hides itself when everything's done. */
export function SetupChecklist({ items, label }: { items: SetupItem[]; label: string }) {
  const done = items.filter((i) => i.done).length;
  return (
    <div>
      <Progress value={done} total={items.length} label={label} />
      <ul className="mt-5 grid gap-1">
        {items.map((item) => (
          <li key={item.key}>
            <Link href={item.href} className="group flex items-center gap-3 py-1.5 text-sm">
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${item.done ? "border-[#3f6b4a] bg-[#3f6b4a] text-ivory" : "border-ink/25"}`}
                aria-hidden="true"
              >
                {item.done ? <Icon name="check" size={12} strokeWidth={2} /> : null}
              </span>
              <span className={item.done ? "text-muted line-through" : "group-hover:text-bronze"}>{item.label}</span>
              <span className="sr-only">{item.done ? "(done)" : "(to do)"}</span>
              {!item.done ? <Icon name="arrowRight" size={14} className="ml-auto text-muted group-hover:text-bronze" /> : null}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

const NOTIFICATION_VIEW: Record<string, { icon: IconName; title: (d: Record<string, string | undefined>) => string }> = {
  booking_request: { icon: "calendar", title: (d) => `New enquiry${d.contactName ? ` from ${d.contactName}` : ""}${d.price ? ` · ${d.price}` : ""}` },
  booking_sent: { icon: "check", title: (d) => `Booking request sent${d.photographerName ? ` to ${d.photographerName}` : ""}` },
  booking_update: { icon: "calendar", title: (d) => d.title ?? "Booking updated" },
  org_invite: { icon: "users", title: (d) => `${d.orgName ?? "An event company"} invited you to their team` },
  org_invite_response: { icon: "users", title: (d) => d.title ?? "Team update" },
};

/** Recent notifications, compact. */
export function ActivityFeed({ items }: { items: DashNotification[] }) {
  if (items.length === 0) return <p className="text-sm text-muted">No activity yet.</p>;
  return (
    <ul className="grid gap-4">
      {items.map((n) => {
        const data = parsePayload(n.payload);
        const view = NOTIFICATION_VIEW[n.type];
        const title = view ? view.title(data) : (data.title ?? n.type.replace(/[_-]+/g, " "));
        return (
          <li key={n.id} className="flex gap-3">
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${n.readAt ? "border border-ink/15 text-muted" : "bg-ink text-ivory"}`}
              aria-hidden="true"
            >
              <Icon name={view?.icon ?? "bell"} size={14} />
            </span>
            <div className="min-w-0">
              <p className="text-sm leading-snug">
                {title}
                {!n.readAt ? <span className="sr-only"> (unread)</span> : null}
              </p>
              <p className="mt-0.5 text-xs text-muted">{timeAgo(n.createdAt)}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Compact upcoming list: date block + title + detail. */
export function AgendaList({
  items,
  empty,
}: {
  items: { id: string; date: string; title: string; detail?: string; href?: string; badge?: string }[];
  empty: string;
}) {
  if (items.length === 0) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <ul className="divide-y divide-ink/10">
      {items.map((item) => {
        const d = new Date(item.date);
        const body = (
          <div className="flex items-center gap-4 py-3">
            <span className="flex w-12 shrink-0 flex-col items-center border border-ink/15 py-1.5 leading-none">
              <span className="text-[0.625rem] uppercase tracking-[0.14em] text-muted">{d.toLocaleDateString("en-IN", { month: "short" })}</span>
              <span className="tabular mt-1 font-display text-xl">{d.getDate()}</span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm">{item.title}</span>
              <span className="block truncate text-xs text-muted">
                {relativeDay(item.date)}
                {item.detail ? ` · ${item.detail}` : ""}
              </span>
            </span>
            {item.badge ? <span className="shrink-0 border border-ink/15 px-2 py-0.5 text-[0.625rem] uppercase tracking-[0.14em] text-muted">{item.badge}</span> : null}
          </div>
        );
        return (
          <li key={item.id}>
            {item.href ? (
              <Link href={item.href} className="block hover:text-bronze">
                {body}
              </Link>
            ) : (
              body
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function Avatar({ name, image, size = "h-9 w-9" }: { name: string; image?: string | null; size?: string }) {
  return image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={image} alt="" referrerPolicy="no-referrer" className={`${size} shrink-0 rounded-full object-cover`} />
  ) : (
    <span aria-hidden="true" className={`${size} flex shrink-0 items-center justify-center rounded-full bg-ink/10 font-display text-base`}>
      {name.charAt(0).toUpperCase()}
    </span>
  );
}
