"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

type SideNavLink = {
  href: string;
  label: string;
};

type SideNavProps = {
  title?: string;
  links: SideNavLink[];
  footer?: ReactNode;
};

export default function SideNav({ title, links, footer }: SideNavProps) {
  const pathname = usePathname();

  return (
    <aside className="lg:sticky lg:top-28 lg:self-start">
      {title ? <p className="eyebrow text-bronze">{title}</p> : null}
      <nav aria-label={title ?? "Section"} className="no-scrollbar mt-5 flex gap-6 overflow-x-auto border-b border-ink/10 pb-3 lg:flex-col lg:gap-1 lg:border-b-0 lg:pb-0">
        {links.map((link) => {
          const active = pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={`shrink-0 whitespace-nowrap py-2 text-sm transition-colors lg:border-l lg:pl-4 ${
                active ? "text-ink lg:border-ink" : "text-muted hover:text-ink lg:border-ink/10"
              }`}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
      {footer ? <div className="eyebrow mt-8 hidden text-muted lg:block">{footer}</div> : null}
    </aside>
  );
}
