import type { ReactNode } from "react";

type InfoCardProps = {
  title: string;
  meta?: string;
  children?: ReactNode;
  className?: string;
};

export default function InfoCard({ title, meta, children, className = "" }: InfoCardProps) {
  return (
    <article className={`border-t border-ink/15 bg-transparent pt-6 ${className}`}>
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="text-2xl">{title}</h3>
        {meta ? <span className="eyebrow text-muted">{meta}</span> : null}
      </div>
      {children ? <div className="mt-5 text-sm leading-relaxed text-ink/75">{children}</div> : null}
    </article>
  );
}
