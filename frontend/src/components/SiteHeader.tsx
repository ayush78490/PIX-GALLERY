"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";
import Logo from "@/components/Logo";
import SearchOverlay from "@/components/SearchOverlay";
import { authFetch, getSession, signOut, type AuthSession } from "@/lib/auth-client";
import { dashboardFor } from "@/lib/roles";

const NAV_LINKS = [
  { href: "/discover", label: "Discover" },
  { href: "/photographers", label: "Photographers" },
  { href: "/organizations", label: "Planners" },
  { href: "/galleries", label: "Collections" },
  { href: "/events", label: "Events" },
];

/** Routes that open with a full-bleed dark hero, where the header starts transparent. */
const OVERLAY_ROUTES = [/^\/$/, /^\/photographers\/[^/]+$/, /^\/organizations\/[^/]+$/, /^\/galleries\/[^/]+$/, /^\/events\/[^/]+\/gallery$/];

export default function SiteHeader() {
  const pathname = usePathname() ?? "/";
  const overlayRoute = OVERLAY_ROUTES.some((pattern) => pattern.test(pathname));

  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [unread, setUnread] = useState(0);
  const [signingOut, setSigningOut] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  // Only the newest session check may update the header, so a slow reply from
  // before a sign-in or sign-out can't bring back the old account.
  const sessionRequest = useRef(0);

  const refreshSession = useCallback(async () => {
    const request = ++sessionRequest.current;
    try {
      const current = await getSession();
      if (request !== sessionRequest.current) return;
      setSession(current);
      if (current?.user) {
        const response = await authFetch("/api/notifications");
        if (response.ok) {
          const payload = (await response.json()) as { data?: { readAt?: string | null }[] };
          if (request === sessionRequest.current) setUnread((payload.data ?? []).filter((n) => !n.readAt).length);
        }
      } else {
        setUnread(0);
      }
    } catch {
      if (request === sessionRequest.current) setSession(null);
    }
  }, []);

  useEffect(() => {
    // Async fetch from the auth backend; state is only set after the response arrives.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshSession();
    const handle = () => void refreshSession();
    window.addEventListener("pixgallery-auth-changed", handle);
    window.addEventListener("pixgallery-notifications-changed", handle);
    window.addEventListener("storage", handle);
    return () => {
      window.removeEventListener("pixgallery-auth-changed", handle);
      window.removeEventListener("pixgallery-notifications-changed", handle);
      window.removeEventListener("storage", handle);
    };
  }, [refreshSession]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close transient UI on navigation (adjusting state during render, not in an effect).
  const [lastPathname, setLastPathname] = useState(pathname);
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    setMenuOpen(false);
    setAccountOpen(false);
  }

  // Keyboard: "/" or Ctrl/Cmd+K opens search.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if ((event.key === "k" && (event.metaKey || event.ctrlKey)) || (event.key === "/" && !typing)) {
        event.preventDefault();
        setSearchOpen(true);
      }
      if (event.key === "Escape") {
        setMenuOpen(false);
        setAccountOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!accountOpen) {
      return;
    }
    const onClick = (event: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [accountOpen]);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  const closeSearch = useCallback(() => setSearchOpen(false), []);

  async function handleSignOut() {
    setSigningOut(true);
    sessionRequest.current++;
    setSession(null);
    setUnread(0);
    setAccountOpen(false);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  }

  const user = session?.user;
  const isPhotographer = user?.role === "photographer";
  const isOrganization = user?.role === "organization";
  const dashboardHref = dashboardFor(user?.role) ?? "/dashboard";
  const dashboardLabel = isPhotographer ? "Studio dashboard" : isOrganization ? "Planner dashboard" : "My bookings";
  const transparent = overlayRoute && !scrolled && !menuOpen;
  const tone = transparent || menuOpen ? "text-ivory" : "text-ink";
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      <a
        href="#main"
        className="fixed left-4 top-4 z-[80] -translate-y-24 bg-ink px-4 py-3 text-xs uppercase tracking-widest text-ivory transition focus:translate-y-0"
      >
        Skip to content
      </a>

      <header
        className={`fixed inset-x-0 top-0 z-50 transition-[background-color,color,border-color,height,backdrop-filter] duration-700 ease-editorial ${tone} ${
          menuOpen
            ? "border-b border-ivory/10 bg-noir"
            : transparent
              ? "border-b border-transparent bg-transparent"
              : "border-b border-ink/10 bg-ivory/85 backdrop-blur-xl backdrop-saturate-150"
        }`}
      >
        {transparent ? (
          <div className="pointer-events-none absolute inset-0 -z-10 h-32 bg-gradient-to-b from-black/45 to-transparent" />
        ) : null}
        <div
          className={`mx-auto flex w-full max-w-[1600px] items-center justify-between gap-6 px-4 transition-[height] duration-700 ease-editorial sm:px-6 md:px-10 ${
            scrolled ? "h-16" : "h-[76px]"
          }`}
        >
          <Logo tone={transparent || menuOpen ? "light" : "dark"} onClick={() => setMenuOpen(false)} />

          <nav aria-label="Primary" className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-9 lg:flex">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive(link.href) ? "page" : undefined}
                className="link-underline text-[0.8125rem] tracking-wide"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-current/10"
              aria-label="Search (press /)"
            >
              <Icon name="search" size={19} />
            </button>

            {user ? (
              <Link
                href="/notifications"
                className="relative flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-current/10"
                aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
              >
                <Icon name="bell" size={19} />
                {unread > 0 ? (
                  <span className="absolute right-2 top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-bronze px-1 text-[0.6rem] font-semibold text-white">
                    {unread > 9 ? "9+" : unread}
                  </span>
                ) : null}
              </Link>
            ) : null}

            {!isPhotographer && !isOrganization ? (
              <Link
                href="/auth/register?role=photographer"
                className="link-underline ml-3 hidden text-[0.8125rem] tracking-wide xl:inline-block"
              >
                Become a Photographer
              </Link>
            ) : null}

            {user ? (
              <div ref={accountRef} className="relative ml-1 hidden lg:block">
                <button
                  type="button"
                  onClick={() => setAccountOpen((open) => !open)}
                  aria-expanded={accountOpen}
                  aria-haspopup="menu"
                  className="flex items-center gap-2 rounded-full py-1 pl-1 pr-3 transition hover:bg-current/10"
                >
                  {user.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={user.image} alt="" referrerPolicy="no-referrer" className="h-8 w-8 rounded-full object-cover" />
                  ) : (
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-current/15 font-display text-base">
                      {(user.name ?? user.email ?? "U").charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="max-w-[8rem] truncate text-[0.8125rem]">{user.name?.split(" ")[0] ?? "Account"}</span>
                </button>
                {accountOpen ? (
                  <div role="menu" className="animate-fade absolute right-0 top-full mt-3 w-60 border border-ink/10 bg-ivory py-2 text-ink shadow-[0_24px_60px_-20px_rgba(0,0,0,0.25)]">
                    <p className="truncate px-5 pb-3 pt-2 text-xs text-muted">{user.email}</p>
                    {[
                      { href: "/profile", label: "Profile & settings" },
                      { href: dashboardHref, label: dashboardLabel },
                      ...(isOrganization
                        ? [
                            { href: "/planner/events", label: "Managed events" },
                            { href: "/workspace", label: "Company workspace" },
                          ]
                        : []),
                      ...(isPhotographer ? [{ href: "/plans", label: "Plans & pricing" }] : []),
                      ...(isPhotographer ? [{ href: "/events/new", label: "New event gallery" }] : []),
                      { href: "/bookings", label: "Book a photographer" },
                      { href: "/notifications", label: "Notifications" },
                    ].map((item) => (
                      <Link key={item.href} role="menuitem" href={item.href} className="block px-5 py-2.5 text-sm hover:bg-stone">
                        {item.label}
                      </Link>
                    ))}
                    <button
                      role="menuitem"
                      type="button"
                      onClick={() => void handleSignOut()}
                      disabled={signingOut}
                      className="mt-1 flex w-full items-center gap-2 border-t border-ink/10 px-5 pb-2 pt-3 text-left text-sm hover:text-bronze disabled:opacity-50"
                    >
                      <Icon name="logout" size={16} />
                      {signingOut ? "Signing out…" : "Log out"}
                    </button>
                  </div>
                ) : null}
              </div>
            ) : (
              <Link
                href="/auth/login"
                className={`ml-2 hidden h-10 items-center border px-5 text-[0.6875rem] font-semibold uppercase tracking-[0.2em] transition-colors duration-500 lg:inline-flex ${
                  transparent ? "border-ivory/60 hover:bg-ivory hover:text-ink" : "border-ink hover:bg-ink hover:text-ivory"
                }`}
              >
                Sign in
              </Link>
            )}

            <button
              type="button"
              className="flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-current/10 lg:hidden"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              onClick={() => setMenuOpen((open) => !open)}
            >
              <Icon name={menuOpen ? "close" : "menu"} size={22} />
            </button>
          </div>
        </div>
      </header>

      {/* Full-screen mobile menu */}
      {menuOpen ? (
        <div id="mobile-menu" className="animate-fade fixed inset-0 z-40 overflow-y-auto bg-noir pt-[76px] text-ivory lg:hidden">
          <nav aria-label="Mobile" className="flex min-h-full flex-col px-6 pb-10 pt-8">
            <ul className="space-y-1">
              {NAV_LINKS.map((link, index) => (
                <li key={link.href} className="animate-rise" style={{ ["--rise-delay" as string]: `${index * 60}ms` }}>
                  <Link
                    href={link.href}
                    onClick={() => setMenuOpen(false)}
                    aria-current={isActive(link.href) ? "page" : undefined}
                    className="flex items-baseline gap-4 py-2 font-display text-5xl font-light leading-tight sm:text-6xl"
                  >
                    <span className="tabular font-sans text-xs text-ivory/40">0{index + 1}</span>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>

            <div className="mt-10 grid gap-3 border-t border-ivory/15 pt-8 text-sm">
              {user ? (
                <>
                  <Link href="/profile" onClick={() => setMenuOpen(false)} className="py-1.5 text-ivory/80">
                    Profile & settings
                  </Link>
                  <Link href={dashboardHref} onClick={() => setMenuOpen(false)} className="py-1.5 text-ivory/80">
                    {dashboardLabel}
                  </Link>
                  {isPhotographer ? (
                    <Link href="/plans" onClick={() => setMenuOpen(false)} className="py-1.5 text-ivory/80">
                      Plans & pricing
                    </Link>
                  ) : null}
                  {isOrganization ? (
                    <Link href="/planner/events" onClick={() => setMenuOpen(false)} className="py-1.5 text-ivory/80">
                      Managed events
                    </Link>
                  ) : null}
                  {isOrganization ? (
                    <Link href="/workspace" onClick={() => setMenuOpen(false)} className="py-1.5 text-ivory/80">
                      Company workspace
                    </Link>
                  ) : null}
                  <Link href="/notifications" onClick={() => setMenuOpen(false)} className="py-1.5 text-ivory/80">
                    Notifications {unread > 0 ? `(${unread})` : ""}
                  </Link>
                  <Link href="/bookings" onClick={() => setMenuOpen(false)} className="py-1.5 text-ivory/80">
                    Book a photographer
                  </Link>
                </>
              ) : (
                <Link href="/bookings" onClick={() => setMenuOpen(false)} className="py-1.5 text-ivory/80">
                  Book a photographer
                </Link>
              )}
            </div>

            <div className="mt-auto grid gap-3 pt-12">
              {!isPhotographer && !isOrganization ? (
                <Link
                  href="/auth/register?role=photographer"
                  onClick={() => setMenuOpen(false)}
                  className="flex h-14 items-center justify-center border border-ivory/40 text-xs font-semibold uppercase tracking-[0.2em]"
                >
                  Become a Photographer
                </Link>
              ) : null}
              {user ? (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  disabled={signingOut}
                  className="flex h-14 items-center justify-center bg-ivory text-xs font-semibold uppercase tracking-[0.2em] text-ink disabled:opacity-60"
                >
                  {signingOut ? "Signing out…" : "Log out"}
                </button>
              ) : (
                <Link
                  href="/auth/login"
                  onClick={() => setMenuOpen(false)}
                  className="flex h-14 items-center justify-center bg-ivory text-xs font-semibold uppercase tracking-[0.2em] text-ink"
                >
                  Sign in
                </Link>
              )}
            </div>
          </nav>
        </div>
      ) : null}

      <SearchOverlay open={searchOpen} onClose={closeSearch} />

      {/* Spacer so content isn't hidden beneath the fixed header on non-hero routes */}
      {overlayRoute ? null : <div aria-hidden="true" className="h-[76px] shrink-0" />}
    </>
  );
}
