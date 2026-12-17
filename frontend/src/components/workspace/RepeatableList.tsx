"use client";

import type { ReactNode } from "react";
import Icon from "@/components/Icon";

type RepeatableListProps<T> = {
  items: T[];
  onChange: (items: T[]) => void;
  /** Makes a blank entry for the "Add" button. */
  create: () => T;
  /** Fields for one entry. `update` patches that entry. */
  renderItem: (item: T, update: (patch: Partial<T>) => void, index: number) => ReactNode;
  /** Short name for one entry, used in labels ("Add facility", "Remove facility 2"). */
  noun: string;
  emptyText: string;
  max?: number;
};

/** An ordered list of editable entries with add, move up/down and remove. */
export default function RepeatableList<T>({ items, onChange, create, renderItem, noun, emptyText, max = 40 }: RepeatableListProps<T>) {
  function update(index: number, patch: Partial<T>) {
    onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  function move(index: number, by: -1 | 1) {
    const target = index + by;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  const controlClass =
    "flex h-9 w-9 items-center justify-center border border-ink/15 text-ink/70 transition-colors hover:border-ink hover:text-ink disabled:pointer-events-none disabled:opacity-30";

  return (
    <div>
      {items.length === 0 ? <p className="border border-dashed border-ink/20 px-5 py-6 text-sm text-muted">{emptyText}</p> : null}
      <ol className="grid gap-4">
        {items.map((item, index) => (
          <li key={index} className="border border-ink/10 bg-ivory p-5 md:p-6">
            <div className="mb-4 flex items-center justify-between gap-4">
              <span className="tabular text-xs uppercase tracking-[0.16em] text-muted">
                {noun} {String(index + 1).padStart(2, "0")}
              </span>
              <div className="flex gap-1.5">
                <button type="button" className={controlClass} onClick={() => move(index, -1)} disabled={index === 0} aria-label={`Move ${noun} ${index + 1} up`}>
                  <Icon name="chevronLeft" size={16} className="rotate-90" />
                </button>
                <button
                  type="button"
                  className={controlClass}
                  onClick={() => move(index, 1)}
                  disabled={index === items.length - 1}
                  aria-label={`Move ${noun} ${index + 1} down`}
                >
                  <Icon name="chevronRight" size={16} className="rotate-90" />
                </button>
                <button
                  type="button"
                  className={`${controlClass} hover:border-[#a1392b] hover:text-[#a1392b]`}
                  onClick={() => onChange(items.filter((_, i) => i !== index))}
                  aria-label={`Remove ${noun} ${index + 1}`}
                >
                  <Icon name="close" size={15} />
                </button>
              </div>
            </div>
            <div className="grid gap-4">{renderItem(item, (patch) => update(index, patch), index)}</div>
          </li>
        ))}
      </ol>
      {items.length < max ? (
        <button
          type="button"
          onClick={() => onChange([...items, create()])}
          className="mt-4 inline-flex h-11 items-center gap-2 border border-ink/80 px-5 text-[0.6875rem] font-semibold uppercase tracking-[0.2em] transition-colors duration-500 hover:bg-ink hover:text-ivory"
        >
          <Icon name="plus" size={15} /> Add {noun}
        </button>
      ) : null}
    </div>
  );
}
