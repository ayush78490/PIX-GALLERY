import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/Container";
import Icon from "@/components/Icon";
import PageHeader from "@/components/PageHeader";

export const metadata: Metadata = { title: "Studio onboarding" };

const STEPS = [
  {
    title: "Complete your profile",
    body: "Add your display name, portrait, services, pricing tier and contact details so clients know who they're booking.",
    href: "/profile",
    cta: "Edit profile",
  },
  {
    title: "Connect a Google Drive folder",
    body: "Paste the link to the Drive folder that holds a shoot. PixGallery syncs the photographs into a gallery.",
    href: "/events/new",
    cta: "Connect Drive",
  },
  {
    title: "Publish your first event",
    body: "Choose private, unlisted or public visibility and share the gallery link with your client.",
    href: "/events/new",
    cta: "Create event",
  },
];

export default function OnboardingPage() {
  return (
    <main className="flex-1 pb-28">
      <Container className="pt-16 md:pt-24">
        <PageHeader
          eyebrow="Studio setup"
          title="Three steps to"
          accent="your first gallery."
          description="Set up your profile, connect Google Drive, and publish an event your clients will love."
          size="lg"
        />
        <ol className="grid gap-12 md:grid-cols-3 md:gap-8">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex flex-col border-t border-ink pt-6">
              <span className="tabular font-display text-6xl font-light text-ink/25">0{index + 1}</span>
              <h2 className="mt-6 font-display text-3xl leading-tight">{step.title}</h2>
              <p className="mt-4 flex-1 text-sm leading-relaxed text-muted">{step.body}</p>
              <Link href={step.href} className="eyebrow mt-8 inline-flex items-center gap-3 self-start border-b border-ink pb-1 hover:text-bronze">
                {step.cta} <Icon name="arrowRight" size={14} />
              </Link>
            </li>
          ))}
        </ol>
      </Container>
    </main>
  );
}
