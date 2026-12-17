"use client";

import PasswordInput from "@/components/PasswordInput";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import AuthShell from "@/components/AuthShell";
import Button from "@/components/Button";
import { backendUrl, googleSignInUrl, setStoredAuthToken } from "@/lib/auth-client";
import { clearViewSite, homeFor } from "@/lib/roles";
import { poolImage } from "@/lib/showcase";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`${backendUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const payload = (await response.json()) as {
        ok: boolean;
        message: string;
        token?: string;
        user?: { role?: string | null };
      };

      if (!response.ok || !payload.ok || !payload.token) {
        if (payload.message?.toLowerCase().includes("verify your email")) {
          setNeedsVerification(true);
        }
        setError(payload.message || "Sign in failed.");
        return;
      }

      setStoredAuthToken(payload.token);
      clearViewSite();
      // Photographers land in their studio, event companies in their planner, clients on the site.
      router.push(homeFor(payload.user?.role));
    } catch {
      setError("Sign in failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResendVerification() {
    setResending(true);
    setError(null);

    try {
      const response = await fetch(`${backendUrl}/api/auth/resend-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const payload = (await response.json()) as {
        ok: boolean;
        message: string;
      };

      if (!response.ok || !payload.ok) {
        setError(payload.message || "Could not resend verification code.");
        return;
      }

      setNeedsVerification(true);
      setError(payload.message);
    } catch {
      setError("Could not resend verification code.");
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthShell
      image={poolImage("noirPortrait", 1600)}
      imageAlt="Editorial portrait in low light"
      kicker="PixGallery access"
      quote={
        <>
          Welcome <span className="serif-italic text-bronze-soft">back.</span>
        </>
      }
    >
      <p className="eyebrow text-bronze">Sign in</p>
      <h1 className="display-md mt-5">
        Good to see you <span className="serif-italic">again.</span>
      </h1>
      <p className="mt-5 text-sm leading-relaxed text-muted">
        Manage galleries, track bookings and keep your photography in one place.
      </p>

      <form className="mt-12 grid gap-8" onSubmit={handleSubmit}>
        <div>
          <label htmlFor="login-email" className="field-label">
            Email address
          </label>
          <input
            id="login-email"
            className="field"
            placeholder="studio@example.com"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-4">
            <label htmlFor="login-password" className="field-label">
              Password
            </label>
            <Link className="text-xs text-muted transition hover:text-ink" href="/auth/register">
              Need an account?
            </Link>
          </div>
          <PasswordInput
            id="login-password"
            placeholder="••••••••"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        {error ? (
          <p role="alert" className="border-l-2 border-[#a1392b] bg-[#a1392b]/5 px-4 py-3 text-sm text-[#a1392b]">
            {error}
          </p>
        ) : null}

        <div className="grid gap-3">
          <Button className="w-full" type="submit" size="lg" disabled={loading}>
            {loading ? "Signing in…" : "Sign in"}
          </Button>

          {needsVerification ? (
            <Button className="w-full" variant="outline" onClick={() => void handleResendVerification()} disabled={resending || !email}>
              {resending ? "Resending…" : "Resend verification code"}
            </Button>
          ) : null}
        </div>

        <div className="flex items-center gap-4 text-xs uppercase tracking-[0.2em] text-muted">
          <span className="h-px flex-1 bg-ink/10" />
          or
          <span className="h-px flex-1 bg-ink/10" />
        </div>

        <Button className="w-full" variant="outline" size="lg" href={googleSignInUrl()}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7Z" />
            <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z" />
            <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
            <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z" />
          </svg>
          Continue with Google
        </Button>
      </form>

      <p className="mt-10 text-center text-sm text-muted">
        Don&apos;t have an account?{" "}
        <Link className="text-ink underline underline-offset-4" href="/auth/register">
          Create one
        </Link>
      </p>
    </AuthShell>
  );
}
