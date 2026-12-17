"use client";

import PasswordInput from "@/components/PasswordInput";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";
import AuthShell from "@/components/AuthShell";
import Button from "@/components/Button";
import GoogleMark from "@/components/GoogleMark";
import { authFetch, backendUrl, getSession, googleSignInUrl, notifyAuthChanged, type AuthSession } from "@/lib/auth-client";
import { poolImage } from "@/lib/showcase";

type Role = "normal" | "photographer" | "organization";

const ROLE_OPTIONS = [
  { value: "normal", label: "Client", hint: "Discover & book" },
  { value: "photographer", label: "Photographer", hint: "Publish & get booked" },
  { value: "organization", label: "Event company", hint: "Showcase & hire" },
] as const;

const UPGRADES = {
  photographer: { endpoint: "/api/auth/become-photographer", next: "/onboarding" },
  organization: { endpoint: "/api/auth/become-organization", next: "/workspace" },
} as const;

export default function RegisterPage({ searchParams }: { searchParams: Promise<{ role?: string | string[] }> }) {
  // "Become a photographer" / "List your company" links arrive with ?role=photographer|organization.
  const requestedRole = use(searchParams).role;
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>(
    requestedRole === "photographer" || requestedRole === "organization" ? requestedRole : "normal",
  );
  const [userId, setUserId] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // undefined while we check whether someone is already signed in.
  const [sessionUser, setSessionUser] = useState<AuthSession["user"] | null | undefined>(undefined);
  const [upgrading, setUpgrading] = useState(false);

  useEffect(() => {
    getSession()
      .then((session) => setSessionUser(session?.user ?? null))
      .catch(() => setSessionUser(null));
  }, []);

  async function handleUpgrade(target: keyof typeof UPGRADES) {
    setUpgrading(true);
    setError(null);
    try {
      const response = await authFetch(UPGRADES[target].endpoint, { method: "POST" });
      const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (!response.ok || payload.ok === false) {
        setError(payload.message || "Couldn't switch your account. Please try again.");
        return;
      }
      notifyAuthChanged();
      router.push(UPGRADES[target].next);
    } catch {
      setError("Couldn't switch your account. Please try again.");
    } finally {
      setUpgrading(false);
    }
  }
  async function handleRegister(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const response = await fetch(`${backendUrl}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, role }),
      });

      const payload = (await response.json()) as {
        ok: boolean;
        message: string;
        userId?: string;
      };

      if (!response.ok || !payload.ok || !payload.userId) {
        setError(payload.message || "Failed to create account.");
        return;
      }

      setUserId(payload.userId);
      setMessage("We sent a verification code to your email. Enter it below to finish setting up your account.");
    } catch {
      setError("Failed to create account.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!userId) {
      return;
    }

    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const response = await fetch(`${backendUrl}/api/auth/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, otp }),
      });

      const payload = (await response.json()) as { ok: boolean; message: string };

      if (!response.ok || !payload.ok) {
        setError(payload.message || "OTP verification failed.");
        return;
      }

      router.push("/auth/login");
    } catch {
      setError("OTP verification failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResendCode() {
    setResending(true);
    setError(null);
    setMessage(null);

    try {
      const response = await fetch(`${backendUrl}/api/auth/resend-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const payload = (await response.json()) as { ok: boolean; message: string };

      if (!response.ok || !payload.ok) {
        setError(payload.message || "Could not resend verification code.");
        return;
      }

      setMessage(payload.message || "Verification code sent again.");
    } catch {
      setError("Could not resend verification code.");
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthShell
      image={poolImage(role === "photographer" ? "filmCamera" : role === "organization" ? "confetti" : "kissMono", 1600)}
      imageAlt={
        role === "photographer"
          ? "Vintage film camera beside instant prints"
          : role === "organization"
            ? "Confetti falling over a celebration"
            : "Black-and-white wedding kiss"
      }
      kicker={role === "photographer" ? "For photographers" : role === "organization" ? "For event companies" : "Join PixGallery"}
      quote={
        role === "photographer" ? (
          <>
            Your vision deserves an <span className="serif-italic text-bronze-soft">audience.</span>
          </>
        ) : role === "organization" ? (
          <>
            Every great event needs a great <span className="serif-italic text-bronze-soft">team.</span>
          </>
        ) : (
          <>
            Every frame tells a <span className="serif-italic text-bronze-soft">story.</span>
          </>
        )
      }
    >
      {sessionUser === undefined ? (
        <div className="py-24" aria-busy="true" />
      ) : sessionUser ? (
        sessionUser.role === "photographer" || sessionUser.role === "admin" ? (
          <>
            <p className="eyebrow text-bronze">Photographer account</p>
            <h1 className="display-md mt-5">
              You&apos;re already <span className="serif-italic">set up.</span>
            </h1>
            <p className="mt-5 text-sm leading-relaxed text-muted">
              {sessionUser.email} is a photographer account. Head to your studio to publish galleries and manage bookings.
            </p>
            <div className="mt-12 grid gap-3">
              <Button className="w-full" href="/studio" size="lg">
                Studio dashboard
              </Button>
              <Button className="w-full" href="/profile" variant="outline">
                Edit profile
              </Button>
            </div>
          </>
        ) : sessionUser.role === "organization" ? (
          <>
            <p className="eyebrow text-bronze">Event company account</p>
            <h1 className="display-md mt-5">
              You&apos;re already <span className="serif-italic">set up.</span>
            </h1>
            <p className="mt-5 text-sm leading-relaxed text-muted">
              {sessionUser.email} is an event company account. Open your workspace to edit your page and hire photographers.
            </p>
            <div className="mt-12 grid gap-3">
              <Button className="w-full" href="/workspace" size="lg">
                Open workspace
              </Button>
              <Button className="w-full" href="/planner" variant="outline">
                Planner dashboard
              </Button>
            </div>
          </>
        ) : requestedRole === "organization" ? (
          <>
            <p className="eyebrow text-bronze">List your event company</p>
            <h1 className="display-md mt-5">
              Turn your account into a <span className="serif-italic">company page.</span>
            </h1>
            <p className="mt-5 text-sm leading-relaxed text-muted">
              You&apos;re signed in as <span className="text-ink">{sessionUser.email}</span>. Switching keeps your sign-in and
              bookings, and adds a public company page and a workspace to manage it.
            </p>
            <ul className="mt-10 grid gap-4 border-y border-ink/10 py-8 text-sm">
              {[
                "Show past events, facilities, instruments and your workflow",
                "Publish pricing plans with what each one includes",
                "Hire PixGallery photographers onto your team",
              ].map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-bronze" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
            {error ? (
              <p role="alert" className="mt-8 border-l-2 border-[#a1392b] bg-[#a1392b]/5 px-4 py-3 text-sm text-[#a1392b]">
                {error}
              </p>
            ) : null}
            <div className="mt-8 grid gap-3">
              <Button className="w-full" size="lg" onClick={() => void handleUpgrade("organization")} disabled={upgrading}>
                {upgrading ? "Switching…" : "Switch to event company account"}
              </Button>
              <Button className="w-full" href="/profile" variant="outline">
                Not now
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="eyebrow text-bronze">Become a photographer</p>
            <h1 className="display-md mt-5">
              Turn your account into a <span className="serif-italic">studio.</span>
            </h1>
            <p className="mt-5 text-sm leading-relaxed text-muted">
              You&apos;re signed in as <span className="text-ink">{sessionUser.email}</span>. Switching keeps your sign-in,
              bookings and favourites, and adds a public profile, Google Drive galleries and booking requests.
            </p>
            <ul className="mt-10 grid gap-4 border-y border-ink/10 py-8 text-sm">
              {[
                "A public profile clients can find and book",
                "Show your portfolio straight from a Google Drive folder",
                "Publish event galleries and share them with clients",
              ].map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-bronze" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
            {error ? (
              <p role="alert" className="mt-8 border-l-2 border-[#a1392b] bg-[#a1392b]/5 px-4 py-3 text-sm text-[#a1392b]">
                {error}
              </p>
            ) : null}
            <div className="mt-8 grid gap-3">
              <Button className="w-full" size="lg" onClick={() => void handleUpgrade("photographer")} disabled={upgrading}>
                {upgrading ? "Switching…" : "Switch to photographer account"}
              </Button>
              <Button className="w-full" href="/profile" variant="outline">
                Not now
              </Button>
            </div>
          </>
        )
      ) : (
        <>
        <p className="eyebrow text-bronze">{userId ? "Verify your email" : "Create account"}</p>
        <h1 className="display-md mt-5">
          {userId ? (
            <>
              Check your <span className="serif-italic">inbox.</span>
            </>
          ) : (
            <>
              Join <span className="serif-italic">PixGallery.</span>
            </>
          )}
        </h1>
        <p className="mt-5 text-sm leading-relaxed text-muted">
          {userId
            ? "Enter the 6-digit code we emailed you to activate your account."
            : "Create your account, verify your email, and unlock your profile tools."}
        </p>

        {!userId ? (
          <form className="mt-12 grid gap-8" onSubmit={handleRegister}>
            <fieldset>
              <legend className="field-label">I am joining as</legend>
              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {ROLE_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={role === option.value}
                    onClick={() => setRole(option.value)}
                    className={`border px-4 py-3 text-left transition-colors duration-300 ${
                      role === option.value ? "border-ink bg-ink text-ivory" : "border-ink/15 hover:border-ink"
                    }`}
                  >
                    <span className="block text-sm">{option.label}</span>
                    <span className={`block text-xs ${role === option.value ? "text-ivory/60" : "text-muted"}`}>{option.hint}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            <div>
              <label htmlFor="register-name" className="field-label">
                {role === "organization" ? "Company name" : "Name"}
              </label>
              <input
                id="register-name"
                className="field"
                placeholder={role === "organization" ? "Your event company" : "Your full name"}
                autoComplete={role === "organization" ? "organization" : "name"}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="register-email" className="field-label">
                Email address
              </label>
              <input
                id="register-email"
                className="field"
                placeholder="name@example.com"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div>
              <label htmlFor="register-password" className="field-label">
                Password <span className="normal-case tracking-normal">(optional, you can set one later)</span>
              </label>
              <PasswordInput
                id="register-password"
                placeholder="Create a password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {error ? (
              <p role="alert" className="border-l-2 border-[#a1392b] bg-[#a1392b]/5 px-4 py-3 text-sm text-[#a1392b]">
                {error}
              </p>
            ) : null}
            {message ? (
              <p role="status" className="border-l-2 border-[#3f6b4a] bg-[#3f6b4a]/5 px-4 py-3 text-sm text-[#3f6b4a]">
                {message}
              </p>
            ) : null}

            <Button className="w-full" type="submit" size="lg" disabled={loading}>
              {loading ? "Creating account…" : "Create account"}
            </Button>

            <div className="flex items-center gap-4 text-xs uppercase tracking-[0.2em] text-muted">
              <span className="h-px flex-1 bg-ink/10" />
              or
              <span className="h-px flex-1 bg-ink/10" />
            </div>

            <Button className="w-full" variant="outline" size="lg" href={googleSignInUrl()}>
              <GoogleMark />
              Continue with Google
            </Button>
          </form>
        ) : (
          <form className="mt-12 grid gap-8" onSubmit={handleVerifyOtp}>
            <p className="border-l-2 border-bronze bg-stone px-4 py-3 text-sm">
              Code sent to <span className="font-semibold">{email}</span>
            </p>

            <div>
              <label htmlFor="register-otp" className="field-label">
                Verification code
              </label>
              <input
                id="register-otp"
                className="field tabular text-center font-display !text-4xl tracking-[0.5em]"
                placeholder="••••••"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                required
              />
            </div>

            {error ? (
              <p role="alert" className="border-l-2 border-[#a1392b] bg-[#a1392b]/5 px-4 py-3 text-sm text-[#a1392b]">
                {error}
              </p>
            ) : null}
            {message ? (
              <p role="status" className="border-l-2 border-[#3f6b4a] bg-[#3f6b4a]/5 px-4 py-3 text-sm text-[#3f6b4a]">
                {message}
              </p>
            ) : null}

            <div className="grid gap-3">
              <Button className="w-full" type="submit" size="lg" disabled={loading}>
                {loading ? "Verifying…" : "Verify email"}
              </Button>
              <Button className="w-full" variant="outline" onClick={() => void handleResendCode()} disabled={resending}>
                {resending ? "Sending…" : "Resend code"}
              </Button>
            </div>
          </form>
        )}

        <p className="mt-10 text-center text-sm text-muted">
          Already have an account?{" "}
          <Link className="text-ink underline underline-offset-4" href="/auth/login">
            Sign in
          </Link>
        </p>
        </>
      )}
    </AuthShell>
  );
}
