import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/Container";
import Icon from "@/components/Icon";

export const metadata: Metadata = { title: "Contact" };

const ROUTES = [
  {
    title: "Hire a photographer",
    body: "Send a booking request directly to a PixGallery photographer. They reply personally with availability.",
    href: "/bookings",
    cta: "Start a booking",
  },
  {
    title: "Join as a photographer",
    body: "Create a photographer account, connect Google Drive and publish your first gallery.",
    href: "/auth/register?role=photographer",
    cta: "Create an account",
  },
  {
    title: "Account & galleries",
    body: "Manage your profile, password and email verification, or review your notifications.",
    href: "/profile",
    cta: "Open your profile",
  },
];

export default function ContactPage() {
  return (
    <main className="flex-1 pb-28">
      <Container className="pt-16 md:pt-24">
        <header className="max-w-4xl border-b border-ink/10 pb-14">
          <p className="eyebrow text-bronze">Contact</p>
          <h1 className="display-lg mt-6">
            How can we <span className="serif-italic">help?</span>
          </h1>
        </header>
        <ul className="mt-14 grid gap-12 md:grid-cols-3 md:gap-8">
          {ROUTES.map((route) => (
            <li key={route.title} className="flex flex-col border-t border-ink pt-6">
              <h2 className="font-display text-3xl leading-tight">{route.title}</h2>
              <p className="mt-4 flex-1 text-sm leading-relaxed text-muted">{route.body}</p>
              <Link href={route.href} className="eyebrow mt-8 inline-flex items-center gap-3 self-start border-b border-ink pb-1 hover:text-bronze">
                {route.cta} <Icon name="arrowRight" size={14} />
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </main>
  );
}
