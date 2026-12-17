"use client";

import { useState } from "react";

export type BarDatum = { key: string; label: string; fullLabel: string; value: number; current?: boolean };

type ColumnChartProps = {
  data: BarDatum[];
  format: (value: number) => string;
  /** Names the measure for the accessible table, e.g. "Booked revenue". */
  measure: string;
  height?: number;
};

/**
 * One-series column chart (e.g. revenue by month). One hue, thin bars with
 * rounded tops on a baseline, hover/focus tooltip, and an equivalent table
 * for screen readers.
 */
export function ColumnChart({ data, format, measure, height = 180 }: ColumnChartProps) {
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(...data.map((d) => d.value), 0);
  const ticks = max > 0 ? [max, max / 2] : [];
  const active = data.find((d) => d.key === hover);

  return (
    <figure className="m-0">
      <div className="relative" style={{ height }} onMouseLeave={() => setHover(null)}>
        {/* Recessive gridlines */}
        {ticks.map((tick) => (
          <div key={tick} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-ink/10" style={{ bottom: `${(tick / max) * 100}%` }}>
            <span className="tabular absolute -top-2.5 right-0 bg-ivory pl-1 text-[0.625rem] text-muted">{format(tick)}</span>
          </div>
        ))}
        <div className="absolute inset-0 flex items-end gap-[2px] border-b border-ink/30 pr-10" aria-hidden="true">
          {data.map((d) => {
            const pct = max > 0 ? (d.value / max) * 100 : 0;
            return (
              <div
                key={d.key}
                className="group relative flex h-full flex-1 items-end justify-center"
                onMouseEnter={() => setHover(d.key)}
              >
                <div
                  className={`w-full max-w-9 rounded-t-[4px] transition-[height,background-color] duration-500 ${
                    hover === d.key ? "bg-ink" : d.current ? "bg-bronze" : "bg-bronze/60"
                  }`}
                  style={{ height: d.value > 0 ? `max(${pct}%, 3px)` : 0 }}
                />
              </div>
            );
          })}
        </div>
        {active ? (
          <div
            role="status"
            className="pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap bg-ink px-3 py-2 text-xs text-ivory shadow-lg"
            style={{
              left: `calc(${((data.indexOf(active) + 0.5) / data.length) * 100}% - ${(40 * (data.indexOf(active) + 0.5)) / data.length}px)`,
              bottom: `calc(${max > 0 ? (active.value / max) * 100 : 0}% + 8px)`,
            }}
          >
            <span className="block text-ivory/60">{active.fullLabel}</span>
            <span className="tabular font-semibold">{format(active.value)}</span>
          </div>
        ) : null}
      </div>
      <div className="mt-2 flex gap-[2px] pr-10">
        {data.map((d) => (
          <button
            key={d.key}
            type="button"
            onFocus={() => setHover(d.key)}
            onBlur={() => setHover(null)}
            onMouseEnter={() => setHover(d.key)}
            aria-label={`${d.fullLabel}: ${format(d.value)}`}
            className={`flex-1 text-center text-[0.6875rem] focus-visible:outline-offset-2 ${d.current ? "font-semibold text-ink" : "text-muted"}`}
          >
            {d.label}
          </button>
        ))}
      </div>
      <table className="sr-only">
        <caption>{measure}</caption>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col">{measure}</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.key}>
              <th scope="row">{d.fullLabel}</th>
              <td>{format(d.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

type BarListProps = {
  rows: { key: string; label: string; value: number; detail?: string }[];
  format: (value: number) => string;
  measure: string;
};

/** Labelled horizontal bars for a breakdown (e.g. bookings by package). */
export function BarList({ rows, format, measure }: BarListProps) {
  const max = Math.max(...rows.map((r) => r.value), 0);
  return (
    <ul className="grid gap-4" aria-label={measure}>
      {rows.map((row) => (
        <li key={row.key}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span>{row.label}</span>
            <span className="tabular text-ink">
              {format(row.value)}
              {row.detail ? <span className="ml-2 text-xs text-muted">{row.detail}</span> : null}
            </span>
          </div>
          <div className="mt-1.5 h-2 bg-ink/5" aria-hidden="true">
            <div className="h-full rounded-r-[4px] bg-bronze transition-[width] duration-700" style={{ width: max > 0 ? `${(row.value / max) * 100}%` : 0 }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Thin progress bar with a label, for setup completeness. */
export function Progress({ value, total, label }: { value: number; total: number; label: string }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span>{label}</span>
        <span className="tabular text-muted">{pct}%</span>
      </div>
      <div
        className="mt-2 h-1.5 bg-ink/10"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={value}
      >
        <div className="h-full bg-ink transition-[width] duration-700" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
