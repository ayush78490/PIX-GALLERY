import Link from "next/link";
import FadeImage from "@/components/FadeImage";
import Icon from "@/components/Icon";
import { Monogram } from "@/components/PhotographerCard";
import { orgCover, orgName, type ApiOrganizationSummary } from "@/lib/organizations";

type OrganizationCardProps = {
  organization: ApiOrganizationSummary;
  index?: number;
};

export function OrgLogo({ name, logo, className = "h-14 w-14" }: { name: string; logo?: string | null; className?: string }) {
  return logo ? (
    // Logos are small data URLs; next/image adds nothing here.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={logo} alt={`${name} logo`} className={`${className} shrink-0 rounded-full bg-ivory object-cover`} />
  ) : (
    <span
      aria-hidden="true"
      className={`${className} flex shrink-0 items-center justify-center rounded-full bg-ink font-display text-xl text-ivory`}
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

export default function OrganizationCard({ organization, index }: OrganizationCardProps) {
  const name = orgName(organization);
  const href = `/organizations/${organization.id}`;
  const cover = orgCover(organization, 1200);
  const location = organization.city?.trim() || organization.address?.trim() || "";
  const startingPlan = organization.pricingPlans[0];
  const counts = [
    organization._count.photographers ? `${organization._count.photographers} photographers` : null,
    organization._count.facilities ? `${organization._count.facilities} facilities` : null,
    organization._count.pricingPlans ? `${organization._count.pricingPlans} plans` : null,
  ].filter(Boolean);

  return (
    <article className="group relative">
      <Link href={href} className="block focus-visible:outline-offset-4" aria-label={`View ${name}`}>
        <div className="relative aspect-[5/4] overflow-hidden bg-stone">
          {cover ? (
            <FadeImage src={cover} alt="" sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" imgClassName="img-zoom" />
          ) : (
            <Monogram name={name} />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-black/0 to-black/0" />
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 text-ivory md:p-6">
            <OrgLogo name={name} logo={organization.logo} className="h-12 w-12 border border-ivory/40" />
            <span className="flex h-11 w-11 items-center justify-center rounded-full border border-ivory/50 transition-all duration-700 ease-editorial group-hover:rotate-45 group-hover:bg-ivory group-hover:text-ink">
              <Icon name="arrowUpRight" size={18} />
            </span>
          </div>
        </div>
      </Link>

      <div className="mt-5 flex items-start justify-between gap-6">
        <div className="min-w-0">
          {typeof index === "number" ? <p className="tabular mb-2 text-xs text-muted">{String(index + 1).padStart(2, "0")}</p> : null}
          <h3 className="font-display text-3xl leading-none transition-transform duration-700 ease-editorial group-hover:translate-x-1">
            <Link href={href}>{name}</Link>
          </h3>
          {organization.tagline ? <p className="mt-3 line-clamp-2 text-sm text-ink/80">{organization.tagline}</p> : null}
        </div>
        <div className="shrink-0 text-right text-xs text-muted">
          {location ? (
            <p className="flex items-center justify-end gap-1.5">
              <Icon name="pin" size={13} />
              {location}
            </p>
          ) : null}
          {startingPlan?.price ? (
            <p className="tabular mt-2">
              From {startingPlan.price}
              {startingPlan.priceUnit ? ` ${startingPlan.priceUnit}` : ""}
            </p>
          ) : null}
        </div>
      </div>

      {organization.eventTypes.length > 0 ? (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Event types">
          {organization.eventTypes.slice(0, 5).map((type) => (
            <li key={type} className="border border-ink/15 px-2.5 py-1 text-[0.6875rem] uppercase tracking-[0.14em] text-ink/75">
              {type}
            </li>
          ))}
        </ul>
      ) : null}
      {counts.length > 0 ? <p className="mt-4 text-xs text-muted">{counts.join(" · ")}</p> : null}
    </article>
  );
}
