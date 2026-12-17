import type { Metadata } from "next";
import Button from "@/components/Button";
import Container from "@/components/Container";
import OrganizationCard from "@/components/OrganizationCard";
import Reveal from "@/components/Reveal";
import { fetchOrganizations } from "@/lib/organizations";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Event planners",
  description: "Event companies on PixGallery: their work, facilities, equipment, workflow and pricing.",
};

export default async function OrganizationsPage() {
  const organizations = await fetchOrganizations();

  return (
    <main className="flex-1 pb-28">
      <Container className="pt-16 md:pt-24">
        <header className="grid gap-10 border-b border-ink/10 pb-14 md:grid-cols-12 md:items-end md:pb-20">
          <div className="md:col-span-8">
            <p className="eyebrow text-bronze">Event planners</p>
            <h1 className="display-xl mt-6">
              The teams behind the <span className="serif-italic">occasion.</span>
            </h1>
          </div>
          <div className="md:col-span-4">
            <p className="text-base leading-relaxed text-muted">
              Compare event companies by their past events, facilities, equipment, workflow and pricing, then get in touch directly.
            </p>
            <p className="tabular mt-6 text-xs uppercase tracking-[0.18em] text-muted">
              {organizations.length} {organizations.length === 1 ? "company" : "companies"}
            </p>
          </div>
        </header>

        {organizations.length === 0 ? (
          <div className="border-b border-ink/10 py-20 text-center">
            <p className="font-display text-3xl">No event companies have published a page yet.</p>
            <p className="mt-3 text-sm text-muted">Run an event company? Yours could be the first.</p>
          </div>
        ) : (
          <div className="mt-14 grid gap-x-8 gap-y-16 sm:grid-cols-2 lg:grid-cols-3">
            {organizations.map((organization, index) => (
              <Reveal key={organization.id} delay={(index % 3) * 100}>
                <OrganizationCard organization={organization} index={index} />
              </Reveal>
            ))}
          </div>
        )}

        <aside className="mt-28 grid gap-8 bg-noir p-8 text-ivory md:grid-cols-12 md:items-center md:p-14">
          <div className="md:col-span-8">
            <h2 className="font-display text-4xl font-light leading-tight md:text-5xl">
              Run an event <span className="serif-italic text-bronze-soft">company?</span>
            </h2>
            <p className="mt-4 max-w-lg text-sm text-ivory/60">
              Publish your events, facilities, equipment and pricing in one place, and build a team of PixGallery photographers.
            </p>
          </div>
          <div className="md:col-span-4 md:text-right">
            <Button href="/auth/register?role=organization" variant="inverse">
              List your company
            </Button>
          </div>
        </aside>
      </Container>
    </main>
  );
}
