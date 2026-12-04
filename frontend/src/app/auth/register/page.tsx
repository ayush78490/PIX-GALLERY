"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useState } from "react";
import AuthShell from "@/components/AuthShell";
import Button from "@/components/Button";
import GoogleMark from "@/components/GoogleMark";
import { backendUrl, googleSignInUrl } from "@/lib/auth-client";
import { poolImage } from "@/lib/showcase";

type Role = "normal" | "photographer";

export default function RegisterPage({ searchParams }: { searchParams: Promise<{ role?: string | string[] }> }) {
  // "Become a photographer" links arrive with ?role=photographer.
  const requestedRole = use(searchParams).role;
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>(requestedRole === "photographer" ? "photographer" : "normal");
  const [userId, setUserId] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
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
      image={poolImage(role === "photographer" ? "filmCamera" : "kissMono", 1600)}
      imageAlt={role === "photographer" ? "Vintage film camera beside instant prints" : "Black-and-white wedding kiss"}
      kicker={role === "photographer" ? "For photographers" : "Join PixGallery"}
      quote={
        role === "photographer" ? (
          <>
            Your vision deserves an <span className="serif-italic text-bronze-soft">audience.</span>
          </>
        ) : (
          <>
            Every frame tells a <span className="serif-italic text-bronze-soft">story.</span>
          </>
        )
      }
    >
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
            <div className="mt-4 grid grid-cols-2 gap-2">
              {(
                [
                  { value: "normal", label: "Client", hint: "Discover & book" },
                  { value: "photographer", label: "Photographer", hint: "Publish & get booked" },
                ] as const
              ).map((option) => (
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
              Name
            </label>
            <input id="register-name" className="field" placeholder="Your full name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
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
            <input
              id="register-password"
              className="field"
              placeholder="Create a password"
              type="password"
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
    </AuthShell>
  );
}
