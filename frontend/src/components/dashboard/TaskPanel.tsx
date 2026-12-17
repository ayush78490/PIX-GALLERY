"use client";

import { useMemo, useState } from "react";
import Icon from "@/components/Icon";
import { authFetch } from "@/lib/auth-client";
import { daysUntil, relativeDay, type DashEvent, type DashTask } from "@/lib/dashboard";

type TaskPanelProps = {
  initialTasks: DashTask[];
  /** Events tasks can be linked to (event companies plan per event). */
  events?: DashEvent[];
  placeholder?: string;
};

/** To-do list with due dates: add, tick off, delete. Overdue items are flagged. */
export default function TaskPanel({ initialTasks, events = [], placeholder = "Add a task…" }: TaskPanelProps) {
  const [tasks, setTasks] = useState(initialTasks);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [eventId, setEventId] = useState("");
  const [showDone, setShowDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const eventTitles = useMemo(() => new Map(events.map((e) => [e.id, e.title])), [events]);
  const open = tasks.filter((t) => !t.done);
  const done = tasks.filter((t) => t.done);

  async function request(path: string, init: RequestInit) {
    const response = await authFetch(path, { ...init, headers: { "Content-Type": "application/json" } });
    const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; data?: DashTask; message?: string };
    if (!response.ok || payload.ok === false) throw new Error(payload.message || "Something went wrong.");
    return payload.data;
  }

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const task = await request("/api/tasks", {
        method: "POST",
        body: JSON.stringify({ title, dueDate: dueDate || null, eventId: eventId || null }),
      });
      if (task) setTasks((prev) => [task, ...prev]);
      setTitle("");
      setDueDate("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function toggle(task: DashTask) {
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t)));
    try {
      await request(`/api/tasks/${task.id}`, { method: "PATCH", body: JSON.stringify({ done: !task.done }) });
    } catch (err) {
      setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
      setError((err as Error).message);
    }
  }

  async function remove(task: DashTask) {
    setTasks((prev) => prev.filter((t) => t.id !== task.id));
    try {
      await request(`/api/tasks/${task.id}`, { method: "DELETE" });
    } catch (err) {
      setTasks((prev) => [task, ...prev]);
      setError((err as Error).message);
    }
  }

  const row = (task: DashTask) => {
    const overdue = !task.done && task.dueDate && daysUntil(task.dueDate) < 0;
    const linked = task.eventId ? eventTitles.get(task.eventId) : null;
    return (
      <li key={task.id} className="group flex items-start gap-3 py-2.5">
        <button
          type="button"
          role="checkbox"
          aria-checked={task.done}
          onClick={() => void toggle(task)}
          aria-label={`${task.done ? "Reopen" : "Complete"}: ${task.title}`}
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border transition-colors ${task.done ? "border-ink bg-ink text-ivory" : "border-ink/30 hover:border-ink"}`}
        >
          {task.done ? <Icon name="check" size={13} strokeWidth={2} /> : null}
        </button>
        <div className="min-w-0 flex-1">
          <p className={`text-sm ${task.done ? "text-muted line-through" : ""}`}>{task.title}</p>
          {task.dueDate || linked ? (
            <p className={`mt-0.5 text-xs ${overdue ? "text-[#a1392b]" : "text-muted"}`}>
              {task.dueDate ? `${overdue ? "Overdue · " : ""}${relativeDay(task.dueDate)}` : ""}
              {task.dueDate && linked ? " · " : ""}
              {linked ?? ""}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => void remove(task)}
          aria-label={`Delete task: ${task.title}`}
          className="text-muted opacity-60 transition-opacity hover:text-[#a1392b] group-hover:opacity-100 focus-visible:opacity-100"
        >
          <Icon name="close" size={14} />
        </button>
      </li>
    );
  };

  return (
    <div>
      <form onSubmit={(e) => void add(e)} className="grid gap-2">
        <div className="flex gap-2">
          <input aria-label="New task" className="field min-w-0 flex-1" placeholder={placeholder} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
          <button
            type="submit"
            disabled={busy || !title.trim()}
            aria-label="Add task"
            className="flex h-11 w-11 shrink-0 items-center justify-center self-end bg-ink text-ivory transition-opacity disabled:opacity-40"
          >
            <Icon name="plus" size={17} />
          </button>
        </div>
        <div className="flex flex-wrap gap-3">
          <label className="flex items-center gap-2 text-xs text-muted">
            Due
            <input type="date" className="border-b border-ink/20 bg-transparent py-1 text-xs text-ink" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </label>
          {events.length > 0 ? (
            <label className="flex items-center gap-2 text-xs text-muted">
              Event
              <select className="max-w-44 border-b border-ink/20 bg-transparent py-1 text-xs text-ink" value={eventId} onChange={(e) => setEventId(e.target.value)}>
                <option value="">None</option>
                {events.map((event) => (
                  <option key={event.id} value={event.id}>
                    {event.title}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      </form>
      {error ? (
        <p role="alert" className="mt-3 text-xs text-[#a1392b]">
          {error}
        </p>
      ) : null}

      {open.length === 0 ? (
        <p className="mt-5 text-sm text-muted">Nothing on your list. Nice.</p>
      ) : (
        <ul className="mt-3 divide-y divide-ink/10">{open.map(row)}</ul>
      )}
      {done.length > 0 ? (
        <div className="mt-3 border-t border-ink/10 pt-3">
          <button type="button" onClick={() => setShowDone((v) => !v)} className="text-xs text-muted hover:text-ink" aria-expanded={showDone}>
            {showDone ? "Hide" : "Show"} {done.length} completed
          </button>
          {showDone ? <ul className="mt-1 divide-y divide-ink/10">{done.map(row)}</ul> : null}
        </div>
      ) : null}
    </div>
  );
}
