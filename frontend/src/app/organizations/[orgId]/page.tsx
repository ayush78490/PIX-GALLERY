import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Button from "@/components/Button";
import CollectionCard from "@/components/CollectionCard";
import Container from "@/components/Container";
import FadeImage from "@/components/FadeImage";
import GalleryViewer from "@/components/GalleryViewer";
import HideForOwner from "@/components/HideForOwner";
import Icon from "@/components/Icon";
import { OrgLogo } from "@/components/OrganizationCard";
import Parallax from "@/components/Parallax";
import { Monogram } from "@/components/PhotographerCard";
import Reveal from "@/components/Reveal";
import { getAllCollections, getDrivePhotos } from "@/lib/api";
import { driveImage } from "@/lib/images";
import { externalUrl, fetchOrganization, groupEquipment, memberName, orgCover, orgName } from "@/lib/organizations";

export const dynamic = "force-dynamic";

type OrganizationPageProps = {
  params: Promise<{ orgId: string }>;
};

export async function generateMetadata({ params }: OrganizationPageProps): Promise<Metadata> {
  const { orgId } = await params;
  const organization = await fetchOrganization(orgId);
  return organization
    ? { title: orgName(organization), description: organization.tagline ?? `Event company${organization.city ? ` in ${organization.city}` : ""}` }
    : { title: "Event company not found" };
}

function SectionHeading({ id, eyebrow, title, accent, count }: { id: string; eyebrow: string; title: string; accent: string; count?: number }) {
  return (
    <div>
      <p className="eyebrow text-bronze">{eyebrow}</p>
      <h2 id={id} className="display-md mt-5">
        {title} <span className="serif-italic">{accent}</span>
        {typeof count === "number" ? <span className="tabular font-sans text-base text-muted"> ({count})</span> : null}
      </h2>
    </div>
  );
}

export default async function OrganizationPage({ params }: OrganizationPageProps) {
  const { orgId } = await params;
  const organization = await fetchOrganization(orgId);
  if (!organization) {
    notFound();
  }

  const name = orgName(organization);
  const [collections, portfolio] = await Promise.all([
    getAllCollections().then((all) => all.filter((c) => c.photographerUserId === organization.userId)),
    getDrivePhotos(organization.portfolioDriveFolderId, name),
  ]);
  const heroImage = orgCover(organization) ?? portfolio[0]?.full ?? collections[0]?.cover ?? null;
  const location = [organization.address, organization.city].filter(Boolean).join(", ");
  const equipmentGroups = groupEquipment(organization.equipment);
  const team = organization.photographers;

  const enquireHref = (subject: string) =>
    organization.contactEmail
      ? `mailto:${organization.contactEmail}?subject=${encodeURIComponent(subject)}`
      : organization.website
        ? externalUrl(organization.website)
        : null;
  const generalEnquiry = enquireHref(`Event enquiry via PixGallery`);

  const details = [
    organization.city ? { label: "Based in", value: organization.city } : null,
    organization.foundedYear ? { label: "Since", value: String(organization.foundedYear) } : null,
    { label: "Events published", value: String(collections.length) },
    { label: "Photographers", value: String(team.length) },
  ].filter((item): item is { label: string; value: string } => item !== null);

  const sectionLinks = [
    collections.length + portfolio.length > 0 ? { href: "#work", label: "Events" } : null,
    organization.facilities.length ? { href: "#facilities", label: "Facilities" } : null,
    organization.equipment.length ? { href: "#instruments", label: "Instruments" } : null,
    organization.workflowSteps.length ? { href: "#workflow", label: "Workflow" } : null,
    organization.pricingPlans.length ? { href: "#pricing", label: "Pricing" } : null,
    team.length ? { href: "#team", label: "Team" } : null,
  ].filter((item): item is { href: string; label: string } => item !== null);

  return (
    <main className="flex-1">
      {/* Hero */}
      <section aria-label={name} className="grain relative isolate flex min-h-[min(88svh,940px)] flex-col justify-end overflow-hidden bg-noir text-ivory">
        {heroImage ? (
          <Parallax speed={-0.1} className="absolute -inset-y-16 inset-x-0 -z-10">
            <FadeImage src={heroImage} alt="" priority sizes="100vw" />
          </Parallax>
        ) : null}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-noir via-noir/50 to-noir/25" />

        <Container size="wide" className="grid gap-10 pb-14 pt-40 md:pb-20 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-9">
            <div className="animate-rise flex flex-wrap items-center gap-4">
              <OrgLogo name={name} logo={organization.logo} className="h-14 w-14 border border-ivory/30" />
              <span className="eyebrow text-ivory/70">Event company</span>
            </div>
            <h1 className="animate-rise display-xl mt-8" style={{ ["--rise-delay" as string]: "120ms" }}>
              {name}
            </h1>
            {organization.tagline ? (
              <p className="animate-rise mt-6 max-w-2xl font-display text-2xl font-light text-ivory/80" style={{ ["--rise-delay" as string]: "200ms" }}>
                {organization.tagline}
              </p>
            ) : null}
            {organization.eventTypes.length > 0 ? (
              <ul className="animate-rise mt-8 flex flex-wrap gap-2" aria-label="Event types" style={{ ["--rise-delay" as string]: "280ms" }}>
                {organization.eventTypes.map((type) => (
                  <li key={type} className="border border-ivory/30 px-3 py-1 text-[0.6875rem] uppercase tracking-[0.16em] text-ivory/85">
                    {type}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <div className="animate-rise flex flex-wrap gap-3 lg:col-span-3 lg:justify-end" style={{ ["--rise-delay" as string]: "360ms" }}>
            <HideForOwner
              ownerUserId={organization.userId}
              ownerFallback={
                <Button href="/workspace" variant="inverse">
                  Edit workspace
                </Button>
              }
            >
              {generalEnquiry ? (
                <Button href={generalEnquiry} variant="inverse" external={!organization.contactEmail}>
                  Plan an event
                </Button>
              ) : null}
            </HideForOwner>
            {organization.pricingPlans.length > 0 ? (
              <Button href="#pricing" variant="outlineLight">
                See pricing
              </Button>
            ) : null}
          </div>
        </Container>
      </section>

      {sectionLinks.length > 1 ? (
        <nav aria-label="On this page" className="sticky top-16 z-20 border-b border-ink/10 bg-ivory/90 backdrop-blur">
          <Container size="wide" className="no-scrollbar flex gap-8 overflow-x-auto py-4 text-[0.8125rem]">
            {sectionLinks.map((link) => (
              <a key={link.href} href={link.href} className="link-underline shrink-0">
                {link.label}
              </a>
            ))}
          </Container>
        </nav>
      ) : null}

      {/* About */}
      <section aria-labelledby="about-title" className="py-20 md:py-28">
        <Container className="grid gap-14 md:grid-cols-12">
          <Reveal className="md:col-span-5">
            <p className="eyebrow text-bronze">About</p>
            <h2 id="about-title" className="display-md mt-5">
              Who <span className="serif-italic">we are.</span>
            </h2>
          </Reveal>
          <Reveal delay={120} className="md:col-span-7">
            <p className="whitespace-pre-line font-display text-2xl font-light leading-snug text-ink/85 md:text-[1.75rem]">
              {organization.description || `${name} plans and produces events${organization.city ? ` in ${organization.city}` : ""}. Get in touch to discuss yours.`}
            </p>
            <dl className="mt-12 grid grid-cols-2 gap-x-8 gap-y-8 lg:grid-cols-4">
              {details.map((item) => (
                <div key={item.label} className="border-t border-ink/15 pt-4">
                  <dt className="eyebrow text-muted">{item.label}</dt>
                  <dd className="mt-3 text-sm leading-snug">{item.value}</dd>
                </div>
              ))}
            </dl>
            <ul className="mt-10 flex flex-wrap gap-x-8 gap-y-4 text-sm">
              {organization.contactEmail ? (
                <li>
                  <a href={`mailto:${organization.contactEmail}`} className="link-underline inline-flex items-center gap-2">
                    <Icon name="mail" size={16} /> {organization.contactEmail}
                  </a>
                </li>
              ) : null}
              {organization.contactPhone ? (
                <li>
                  <a href={`tel:${organization.contactPhone.replace(/\s+/g, "")}`} className="link-underline inline-flex items-center gap-2">
                    <Icon name="phone" size={16} /> {organization.contactPhone}
                  </a>
                </li>
              ) : null}
              {organization.website ? (
                <li>
                  <a href={externalUrl(organization.website)} target="_blank" rel="noopener noreferrer" className="link-underline inline-flex items-center gap-2">
                    <Icon name="globe" size={16} /> Website
                  </a>
                </li>
              ) : null}
              {location ? (
                <li className="inline-flex items-center gap-2 text-ink/75">
                  <Icon name="pin" size={16} /> {location}
                </li>
              ) : null}
            </ul>
          </Reveal>
        </Container>
      </section>

      {/* Events work */}
      {collections.length > 0 || portfolio.length > 0 ? (
        <section id="work" aria-labelledby="work-title" className="scroll-mt-32 bg-stone py-20 md:py-28">
          <Container size="wide">
            <SectionHeading id="work-title" eyebrow="Our work" title="Past" accent="events" count={collections.length || undefined} />
            {collections.length > 0 ? (
              <div className="mt-14 grid gap-14 md:grid-cols-2 md:gap-10">
                {collections.map((collection, index) => (
                  <Reveal key={collection.id} delay={(index % 2) * 120} className={index % 2 === 1 ? "md:mt-24" : ""}>
                    <CollectionCard collection={collection} aspect={index % 2 === 0 ? "aspect-[4/3]" : "aspect-[4/5]"} sizes="(min-width: 768px) 50vw, 100vw" />
                  </Reveal>
                ))}
              </div>
            ) : null}
            {portfolio.length > 0 ? (
              <div className={collections.length > 0 ? "mt-20" : "mt-12"}>
                {collections.length > 0 ? <h3 className="mb-8 font-display text-3xl">Highlights</h3> : null}
                <GalleryViewer photos={portfolio} title={`${name} — Events`} credit={{ name, userId: organization.userId, portrait: organization.logo ?? null }} />
              </div>
            ) : null}
          </Container>
        </section>
      ) : null}

      {/* Facilities */}
      {organization.facilities.length > 0 ? (
        <section id="facilities" aria-labelledby="facilities-title" className="scroll-mt-32 py-20 md:py-28">
          <Container>
            <SectionHeading id="facilities-title" eyebrow="What we provide" title="Facilities &" accent="services" />
            <ul className="mt-14 grid gap-px border border-ink/10 bg-ink/10 sm:grid-cols-2 lg:grid-cols-3">
              {organization.facilities.map((facility, index) => (
                <li key={facility.id ?? index} className="bg-ivory p-7 md:p-9">
                  <span className="tabular text-xs text-muted">{String(index + 1).padStart(2, "0")}</span>
                  <h3 className="mt-4 font-display text-2xl leading-tight">{facility.name}</h3>
                  {facility.description ? <p className="mt-3 text-sm leading-relaxed text-ink/75">{facility.description}</p> : null}
                </li>
              ))}
            </ul>
          </Container>
        </section>
      ) : null}

      {/* Instruments & equipment */}
      {equipmentGroups.length > 0 ? (
        <section id="instruments" aria-labelledby="instruments-title" className="scroll-mt-32 bg-noir py-20 text-ivory md:py-28">
          <Container>
            <div>
              <p className="eyebrow text-bronze-soft">Kit list</p>
              <h2 id="instruments-title" className="display-md mt-5">
                Instruments & <span className="serif-italic text-bronze-soft">equipment</span>
              </h2>
            </div>
            <div className="mt-14 grid gap-14 md:grid-cols-2">
              {equipmentGroups.map((group) => (
                <div key={group.category}>
                  <h3 className="eyebrow text-ivory/60">{group.category}</h3>
                  <ul className="mt-5 divide-y divide-ivory/10 border-y border-ivory/10">
                    {group.items.map((item, index) => (
                      <li key={item.id ?? index} className="flex items-start justify-between gap-6 py-4">
                        <div>
                          <p className="text-base">{item.name}</p>
                          {item.description ? <p className="mt-1 text-sm text-ivory/55">{item.description}</p> : null}
                        </div>
                        {item.quantity ? <span className="tabular shrink-0 text-sm text-ivory/60">×{item.quantity}</span> : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Container>
        </section>
      ) : null}

      {/* Workflow */}
      {organization.workflowSteps.length > 0 ? (
        <section id="workflow" aria-labelledby="workflow-title" className="scroll-mt-32 py-20 md:py-28">
          <Container>
            <SectionHeading id="workflow-title" eyebrow="How we work" title="From brief to" accent="final frame" />
            <ol className="mt-14 grid gap-0 md:grid-cols-2 lg:grid-cols-4">
              {organization.workflowSteps.map((step, index) => (
                <Reveal as="li" key={step.id ?? index} delay={(index % 4) * 100} className="relative border-t border-ink/15 pb-10 pt-6 md:pr-8">
                  <span className="font-display text-5xl font-light text-bronze">{String(index + 1).padStart(2, "0")}</span>
                  <h3 className="mt-4 font-display text-2xl leading-tight">{step.title}</h3>
                  {step.duration ? (
                    <p className="mt-2 flex items-center gap-1.5 text-xs uppercase tracking-[0.14em] text-muted">
                      <Icon name="clock" size={13} /> {step.duration}
                    </p>
                  ) : null}
                  {step.description ? <p className="mt-4 text-sm leading-relaxed text-ink/75">{step.description}</p> : null}
                </Reveal>
              ))}
            </ol>
          </Container>
        </section>
      ) : null}

      {/* Pricing */}
      {organization.pricingPlans.length > 0 ? (
        <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-32 bg-stone py-20 md:py-28">
          <Container>
            <SectionHeading id="pricing-title" eyebrow="Pricing" title="Plans &" accent="packages" />
            <div className={`mt-14 grid gap-6 ${organization.pricingPlans.length >= 3 ? "lg:grid-cols-3" : "md:grid-cols-2"}`}>
              {organization.pricingPlans.map((plan, index) => {
                const href = enquireHref(`Enquiry: ${plan.name} plan`);
                return (
                  <article
                    key={plan.id ?? index}
                    className={`flex flex-col border p-8 md:p-10 ${plan.highlighted ? "border-ink bg-ink text-ivory" : "border-ink/15 bg-ivory"}`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <h3 className="font-display text-3xl leading-tight">{plan.name}</h3>
                      {plan.highlighted ? <span className="eyebrow shrink-0 text-bronze-soft">Most popular</span> : null}
                    </div>
                    {plan.price ? (
                      <p className="mt-6">
                        <span className="tabular font-display text-4xl">{plan.price}</span>
                        {plan.priceUnit ? <span className={`ml-2 text-sm ${plan.highlighted ? "text-ivory/60" : "text-muted"}`}>{plan.priceUnit}</span> : null}
                      </p>
                    ) : (
                      <p className={`mt-6 text-sm ${plan.highlighted ? "text-ivory/60" : "text-muted"}`}>Price on request</p>
                    )}
                    {plan.description ? (
                      <p className={`mt-6 whitespace-pre-line text-sm leading-relaxed ${plan.highlighted ? "text-ivory/75" : "text-ink/75"}`}>{plan.description}</p>
                    ) : null}
                    {plan.features.length > 0 ? (
                      <ul className={`mt-8 grid gap-3 border-t pt-6 text-sm ${plan.highlighted ? "border-ivory/15" : "border-ink/10"}`}>
                        {plan.features.map((feature) => (
                          <li key={feature} className="flex items-start gap-3">
                            <Icon name="check" size={16} className={`mt-0.5 shrink-0 ${plan.highlighted ? "text-bronze-soft" : "text-bronze"}`} />
                            {feature}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {href ? (
                      <HideForOwner ownerUserId={organization.userId}>
                        <div className="mt-auto pt-10">
                          <Button href={href} variant={plan.highlighted ? "inverse" : "outline"} className="w-full" external={!organization.contactEmail}>
                            Enquire about {plan.name}
                          </Button>
                        </div>
                      </HideForOwner>
                    ) : null}
                  </article>
                );
              })}
            </div>
          </Container>
        </section>
      ) : null}

      {/* Team */}
      {team.length > 0 ? (
        <section id="team" aria-labelledby="team-title" className="scroll-mt-32 py-20 md:py-28">
          <Container>
            <SectionHeading id="team-title" eyebrow="Our photographers" title="The" accent="team" count={team.length} />
            <ul className="mt-14 grid grid-cols-2 gap-x-6 gap-y-12 md:grid-cols-3 lg:grid-cols-4">
              {team.map((member) => {
                const memberLabel = memberName(member);
                const image = member.photographer.image ?? (member.photographer.profile?.coverDriveFileId ? driveImage(member.photographer.profile.coverDriveFileId, 800) : null);
                return (
                  <li key={member.id} className="group">
                    <Link href={`/photographers/${member.photographer.id}`} className="block">
                      <div className="relative aspect-[4/5] overflow-hidden bg-stone">
                        {image ? <FadeImage src={image} alt={`Portrait of ${memberLabel}`} sizes="(min-width: 1024px) 25vw, 50vw" imgClassName="img-zoom" /> : <Monogram name={memberLabel} />}
                      </div>
                      <p className="mt-4 font-display text-2xl leading-tight group-hover:text-bronze">{memberLabel}</p>
                      <p className="mt-1 text-sm text-muted">{member.roleTitle || member.photographer.profile?.servicesOffered || "Photographer"}</p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Container>
        </section>
      ) : null}

      {/* Enquiry CTA */}
      {generalEnquiry ? (
        <HideForOwner ownerUserId={organization.userId}>
          <section aria-labelledby="enquire-title" className="bg-noir text-ivory">
            <Container className="grid gap-10 py-20 md:grid-cols-12 md:items-center md:py-28">
              <div className="md:col-span-8">
                <p className="eyebrow text-bronze-soft">Enquire</p>
                <h2 id="enquire-title" className="display-lg mt-5">
                  Plan your event with <span className="serif-italic text-bronze-soft">{name}.</span>
                </h2>
                <p className="mt-6 max-w-md text-ivory/60">Share your date, guest count and the kind of event you have in mind.</p>
              </div>
              <div className="flex flex-wrap gap-3 md:col-span-4 md:justify-end">
                <Button href={generalEnquiry} variant="inverse" size="lg" external={!organization.contactEmail}>
                  Get in touch
                </Button>
              </div>
            </Container>
          </section>
        </HideForOwner>
      ) : null}
    </main>
  );
}
