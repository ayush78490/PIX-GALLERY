"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import Icon from "@/components/Icon";

export type CalendarItem = { id: string; date: string; title: string; detail?: string; href?: string; kind: "primary" | "secondary" };

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Month grid with marked days; picking a day lists what's on it. */
export default function MiniCalendar({ items, legend }: { items: CalendarItem[]; legend: { primary: string; secondary?: string } }) {
  const today = new Date();
  const [cursor, setCursor] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState<string>(dayKey(today));

  const byDay = useMemo(() => {
    const map = new Map<string, CalendarItem[]>();
    for (const item of items) {
      const key = dayKey(new Date(item.date));
      map.set(key, [...(map.get(key) ?? []), item]);
    }
    return map;
  }, [items]);

  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const lead = (first.getDay() + 6) % 7; // Monday-first
  const daysInMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((lead + daysInMonth) / 7) * 7 }, (_, i) => {
    const day = i - lead + 1;
    return day >= 1 && day <= daysInMonth ? new Date(cursor.getFullYear(), cursor.getMonth(), day) : null;
  });
  const selectedItems = byDay.get(selected) ?? [];
  const selectedDate = (() => {
    const [y, m, d] = selected.split("-").map(Number);
    return new Date(y, m, d);
  })();

  const shift = (by: number) => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + by, 1));

  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="font-display text-xl">{cursor.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</p>
        <div className="flex gap-1">
          <button type="button" onClick={() => shift(-1)} aria-label="Previous month" className="flex h-8 w-8 items-center justify-center border border-ink/15 hover:border-ink">
            <Icon name="chevronLeft" size={15} />
          </button>
          <button type="button" onClick={() => shift(1)} aria-label="Next month" className="flex h-8 w-8 items-center justify-center border border-ink/15 hover:border-ink">
            <Icon name="chevronRight" size={15} />
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-7 text-center text-[0.6875rem] text-muted" aria-hidden="true">
        {WEEKDAYS.map((d) => (
          <span key={d} className="py-1">
            {d}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-0.5">
        {cells.map((date, i) => {
          if (!date) return <span key={`blank-${i}`} />;
          const key = dayKey(date);
          const marks = byDay.get(key) ?? [];
          const isToday = key === dayKey(today);
          const isSelected = key === selected;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelected(key)}
              aria-pressed={isSelected}
              aria-label={`${date.toLocaleDateString("en-IN", { day: "numeric", month: "long" })}${marks.length ? `, ${marks.length} scheduled` : ""}`}
              className={`relative flex aspect-square flex-col items-center justify-center text-xs transition-colors ${
                isSelected ? "bg-ink text-ivory" : isToday ? "border border-ink" : "hover:bg-ink/5"
              }`}
            >
              <span className="tabular">{date.getDate()}</span>
              {marks.length ? (
                <span className="absolute bottom-1 flex gap-0.5" aria-hidden="true">
                  {marks.slice(0, 3).map((m) => (
                    <span
                      key={m.id}
                      className={`h-1 w-1 rounded-full ${m.kind === "primary" ? (isSelected ? "bg-ivory" : "bg-bronze") : isSelected ? "bg-ivory/60" : "bg-ink/40"}`}
                    />
                  ))}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex gap-4 text-[0.6875rem] text-muted">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-bronze" aria-hidden="true" /> {legend.primary}
        </span>
        {legend.secondary ? (
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-ink/40" aria-hidden="true" /> {legend.secondary}
          </span>
        ) : null}
      </div>

      <div className="mt-4 border-t border-ink/10 pt-4" aria-live="polite">
        <p className="eyebrow text-muted">{selectedDate.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</p>
        {selectedItems.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Nothing scheduled.</p>
        ) : (
          <ul className="mt-2 grid gap-2">
            {selectedItems.map((item) => {
              const body = (
                <>
                  <span className="block text-sm">{item.title}</span>
                  {item.detail ? <span className="block text-xs text-muted">{item.detail}</span> : null}
                </>
              );
              return (
                <li key={item.id} className={`border-l-2 pl-3 ${item.kind === "primary" ? "border-bronze" : "border-ink/30"}`}>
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
        )}
      </div>
    </div>
  );
}
