import type { ReactNode } from "react";
import Container from "@/components/Container";

type EditorialPageProps = {
  eyebrow: string;
  title: ReactNode;
  intro?: string;
  children: ReactNode;
};

/** Long-form text page (about, privacy, terms…). */
export default function EditorialPage({ eyebrow, title, intro, children }: EditorialPageProps) {
  return (
    <main className="flex-1 pb-28">
      <Container className="pt-16 md:pt-24">
        <header className="max-w-4xl border-b border-ink/10 pb-14">
          <p className="eyebrow text-bronze">{eyebrow}</p>
          <h1 className="display-lg mt-6">{title}</h1>
          {intro ? <p className="mt-8 max-w-2xl font-display text-2xl font-light leading-snug text-ink/80">{intro}</p> : null}
        </header>
        <div className="mt-14 max-w-2xl space-y-6 text-base leading-relaxed text-ink/80 [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mt-14 [&_h2]:font-display [&_h2]:text-3xl [&_h2]:text-ink">
          {children}
        </div>
      </Container>
    </main>
  );
}
