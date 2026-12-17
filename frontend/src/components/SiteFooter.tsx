import Link from "next/link";
import Container from "@/components/Container";
import Logo from "@/components/Logo";

const COLUMNS = [
  {
    title: "Explore",
    links: [
      { href: "/discover", label: "Discover" },
      { href: "/photographers", label: "Photographers" },
      { href: "/organizations", label: "Event planners" },
      { href: "/galleries", label: "Collections" },
      { href: "/events", label: "Events" },
    ],
  },
  {
    title: "Work with us",
    links: [
      { href: "/bookings", label: "Book a photographer" },
      { href: "/auth/register?role=photographer", label: "Become a photographer" },
      { href: "/auth/register?role=organization", label: "List your event company" },
      { href: "/onboarding", label: "Studio onboarding" },
      { href: "/dashboard", label: "Dashboard" },
    ],
  },
  {
    title: "PixGallery",
    links: [
      { href: "/about", label: "About" },
      { href: "/contact", label: "Contact" },
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
    ],
  },
];

export default function SiteFooter() {
  return (
    <footer className="bg-noir text-ivory">
      <Container size="wide" className="pb-10 pt-24 md:pt-32">
        <div className="grid gap-16 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Logo />
            <p className="mt-8 max-w-sm font-display text-3xl font-light leading-tight text-ivory/90">
              A home for photography that is made with <span className="serif-italic text-bronze-soft">intention</span>.
            </p>
            <p className="mt-6 max-w-sm text-sm leading-relaxed text-ivory/55">
              Curated galleries, exceptional photographers and private client delivery — synced straight from Google Drive.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 lg:col-span-7">
            {COLUMNS.map((column) => (
              <div key={column.title}>
                <p className="eyebrow text-ivory/45">{column.title}</p>
                <ul className="mt-6 space-y-3.5">
                  {column.links.map((link) => (
                    <li key={link.href}>
                      <Link href={link.href} className="link-underline text-sm text-ivory/80 transition-colors hover:text-ivory">
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <p
          aria-hidden="true"
          className="pointer-events-none mt-24 select-none whitespace-nowrap font-display text-[19vw] font-light leading-[0.8] tracking-[-0.05em] text-ivory/[0.06] md:mt-32"
        >
          Pix<span className="serif-italic">Gallery</span>
        </p>

        <div className="mt-8 flex flex-col gap-4 border-t border-ivory/10 pt-8 text-xs text-ivory/45 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} PixGallery. All photographs remain the property of their authors.</p>
          <p className="eyebrow">Curated visual stories</p>
        </div>
      </Container>
    </footer>
  );
}
