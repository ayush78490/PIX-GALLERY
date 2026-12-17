"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import Icon, { type IconName } from "@/components/Icon";
import { rememberViewSite } from "@/lib/roles";

export type DashNavItem = { id: string; label: string; icon: IconName };
export type DashLink = { href: string; label: string; icon: IconName };

type DashboardShellProps = {
  eyebrow: string;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  /** In-page sections; the sidebar highlights the one in view. */
  sections: DashNavItem[];
  /** Other pages of the professional's workspace. */
  links: DashLink[];
  children: ReactNode;
};

/** App-style layout for the studio and planner dashboards: section sidebar + content. */
export default function DashboardShell({ eyebrow, title, subtitle, actions, sections, links, children }: DashboardShellProps) {
  const [active, setActive] = useState(sections[0]?.id);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-90px 0px -60% 0px" },
    );
    for (const section of sections) {
      const node = document.getElementById(section.id);
      if (node) observer.observe(node);
    }
    return () => observer.disconnect();
  }, [sections]);

  const navLink = (item: DashNavItem) =>
    `flex items-center gap-3 rounded-sm px-3 py-2 text-sm transition-colors ${
      active === item.id ? "bg-ink text-ivory" : "text-ink/70 hover:bg-ink/5 hover:text-ink"
    }`;

  return (
    <main className="flex-1 bg-stone/50 pb-24">
      <div className="mx-auto grid w-full max-w-[1600px] gap-8 px-4 pt-8 sm:px-6 md:px-10 lg:grid-cols-[220px_1fr] lg:gap-10 lg:pt-10">
        <aside className="hidden lg:block">
          <div className="sticky top-24 grid gap-8">
            <nav aria-label="Dashboard sections">
              <p className="eyebrow mb-3 px-3 text-muted">Overview</p>
              <ul className="grid gap-0.5">
                {sections.map((item) => (
                  <li key={item.id}>
                    <a href={`#${item.id}`} className={navLink(item)} aria-current={active === item.id ? "true" : undefined}>
                      <Icon name={item.icon} size={16} />
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
            <nav aria-label="Workspace">
              <p className="eyebrow mb-3 px-3 text-muted">Manage</p>
              <ul className="grid gap-0.5">
                {links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="flex items-center gap-3 rounded-sm px-3 py-2 text-sm text-ink/70 transition-colors hover:bg-ink/5 hover:text-ink">
                      <Icon name={link.icon} size={16} />
                      {link.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link
                    href="/discover"
                    onClick={rememberViewSite}
                    className="flex items-center gap-3 rounded-sm px-3 py-2 text-sm text-ink/70 transition-colors hover:bg-ink/5 hover:text-ink"
                  >
                    <Icon name="arrowUpRight" size={16} />
                    View public site
                  </Link>
                </li>
              </ul>
            </nav>
          </div>
        </aside>

        <div className="min-w-0">
          <header className="flex flex-col gap-6 border-b border-ink/10 pb-8 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="eyebrow text-bronze">{eyebrow}</p>
              <h1 className="mt-3 font-display text-4xl leading-tight md:text-5xl">{title}</h1>
              {subtitle ? <p className="mt-2 text-sm text-muted">{subtitle}</p> : null}
            </div>
            {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
          </header>

          {/* Section jump links on small screens */}
          <nav aria-label="Dashboard sections" className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 lg:hidden">
            {sections.map((item) => (
              <a key={item.id} href={`#${item.id}`} className="shrink-0 border border-ink/15 bg-ivory px-3 py-1.5 text-xs">
                {item.label}
              </a>
            ))}
            {links.map((link) => (
              <Link key={link.href} href={link.href} className="shrink-0 border border-ink/15 px-3 py-1.5 text-xs text-muted">
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="mt-8 grid gap-6">{children}</div>
        </div>
      </div>
    </main>
  );
}

type PanelProps = {
  id?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
};

/** A dashboard card. Panels with an id are sidebar targets. */
export function Panel({ id, title, description, action, className = "", children }: PanelProps) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-title` : undefined} className={`scroll-mt-24 border border-ink/10 bg-ivory p-5 md:p-6 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id={id ? `${id}-title` : undefined} className="font-display text-2xl leading-tight">
            {title}
          </h2>
          {description ? <p className="mt-1 text-xs text-muted">{description}</p> : null}
        </div>
        {action}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

type KpiProps = {
  label: string;
  value: string;
  hint?: ReactNode;
  icon: IconName;
  tone?: "neutral" | "positive" | "warning";
};

/** Headline number tile. */
export function Kpi({ label, value, hint, icon, tone = "neutral" }: KpiProps) {
  const toneClass = tone === "positive" ? "text-[#3f6b4a]" : tone === "warning" ? "text-[#a1392b]" : "text-muted";
  return (
    <article className="border border-ink/10 bg-ivory p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="eyebrow text-muted">{label}</p>
        <Icon name={icon} size={17} className="text-bronze" />
      </div>
      <p className="tabular mt-4 font-display text-4xl leading-none">{value}</p>
      {hint ? <p className={`mt-2 text-xs ${toneClass}`}>{hint}</p> : null}
    </article>
  );
}

/** Pill filter for reporting ranges. */
export function RangeFilter<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { key: T; label: string }[];
  onChange: (key: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1 border border-ink/10 bg-ivory p-1">
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          role="radio"
          aria-checked={value === option.key}
          onClick={() => onChange(option.key)}
          className={`px-3 py-1.5 text-xs transition-colors ${value === option.key ? "bg-ink text-ivory" : "text-ink/70 hover:text-ink"}`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="border border-dashed border-ink/20 px-5 py-8 text-center text-sm text-muted">{children}</div>;
}
