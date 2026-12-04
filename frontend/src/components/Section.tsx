import type { ReactNode } from "react";

type SectionProps = {
  children: ReactNode;
  className?: string;
  padded?: boolean;
  id?: string;
  "aria-labelledby"?: string;
};

export default function Section({ children, className = "", padded = true, id, ...rest }: SectionProps) {
  return (
    <section id={id} aria-labelledby={rest["aria-labelledby"]} className={`${padded ? "py-20 md:py-28" : ""} ${className}`.trim()}>
      {children}
    </section>
  );
}
