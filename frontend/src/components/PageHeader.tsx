import type { ReactNode } from "react";

type PageHeaderProps = {
  eyebrow?: string;
  title: string;
  /** Optional italic serif accent rendered after the title. */
  accent?: string;
  description?: string;
  actions?: ReactNode;
  align?: "left" | "center";
  size?: "lg" | "md";
};

export default function PageHeader({
  eyebrow,
  title,
  accent,
  description,
  actions,
  align = "left",
  size = "md",
}: PageHeaderProps) {
  const centered = align === "center";

  return (
    <header className={`mb-14 md:mb-20 ${centered ? "text-center" : ""}`}>
      {eyebrow ? <p className="eyebrow text-bronze">{eyebrow}</p> : null}
      <div
        className={`mt-5 flex flex-col gap-8 ${centered ? "items-center" : "md:flex-row md:items-end md:justify-between"}`}
      >
        <div className={centered ? "max-w-4xl" : "max-w-4xl"}>
          <h1 className={size === "lg" ? "display-lg" : "display-md"}>
            {title}
            {accent ? (
              <>
                {" "}
                <span className="serif-italic text-bronze">{accent}</span>
              </>
            ) : null}
          </h1>
          {description ? (
            <p className={`mt-6 max-w-xl text-base leading-relaxed text-muted ${centered ? "mx-auto" : ""}`}>
              {description}
            </p>
          ) : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap gap-3">{actions}</div> : null}
      </div>
    </header>
  );
}
