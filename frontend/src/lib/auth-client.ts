import { clearViewSite } from "@/lib/roles";

export type AuthSession = {
  user?: {
    id?: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
    role?: string | null;
    emailVerified?: string | null;
  };
  expires?: string;
};

export const backendUrl =
  process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:3001";

const AUTH_TOKEN_KEY = "pixgallery_auth_token";
const AUTH_CHANGED_EVENT = "pixgallery-auth-changed";

function canUseBrowserStorage() {
  return typeof window !== "undefined";
}

export function getStoredAuthToken(): string | null {
  if (!canUseBrowserStorage()) {
    return null;
  }
  return window.localStorage.getItem(AUTH_TOKEN_KEY);
}

export function setStoredAuthToken(token: string) {
  if (!canUseBrowserStorage()) {
    return;
  }
  window.localStorage.setItem(AUTH_TOKEN_KEY, token);
  window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
}

/** Tells the header (and anything else listening) to re-read the session, e.g. after a role change. */
export function notifyAuthChanged() {
  if (!canUseBrowserStorage()) {
    return;
  }
  window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
}

export function clearStoredAuthToken() {
  if (!canUseBrowserStorage()) {
    return;
  }
  window.localStorage.removeItem(AUTH_TOKEN_KEY);
  window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
}

export async function getSession(): Promise<AuthSession | null> {
  const token = getStoredAuthToken();

  if (token) {
    const response = await fetch(`${backendUrl}/api/auth/me`, {
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (response.ok) {
      const payload = (await response.json()) as {
        ok: boolean;
        user?: AuthSession["user"];
      };

      if (payload.user) {
        return { user: payload.user };
      }
    } else if (response.status === 401) {
      clearStoredAuthToken();
    }
  }

  const response = await fetch(`${backendUrl}/api/auth/session`, {
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok) {
    return null;
  }

  const session = (await response.json()) as AuthSession;
  return session.user ? session : null;
}

/**
 * fetch() against the backend carrying whichever credential the user has:
 * the bearer token from email login and/or the NextAuth cookie from Google.
 */
export function authFetch(path: string, init: RequestInit = {}) {
  const token = getStoredAuthToken();
  const headers = new Headers(init.headers);
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return fetch(`${backendUrl}${path}`, {
    ...init,
    headers,
    credentials: "include",
    cache: "no-store",
  });
}

/** Google returns to /auth/continue, which sends each account to its home (studio, planner or site). */
export function googleSignInUrl(callbackPath = "/auth/continue") {
  // Back to whichever site started the sign-in (localhost in dev, the real domain in production).
  const origin = typeof window !== "undefined" ? window.location.origin : (process.env.NEXT_PUBLIC_FRONTEND_URL ?? "http://localhost:3000");
  const callbackUrl = encodeURIComponent(`${origin}${callbackPath}`);
  // Goes straight to Google's consent screen (no intermediate sign-in page).
  return `${backendUrl}/auth/google?callbackUrl=${callbackUrl}`;
}

export async function signOut() {
  clearViewSite();
  if (canUseBrowserStorage()) window.localStorage.removeItem(AUTH_TOKEN_KEY);

  // Expires the Google (Auth.js) session cookies. Awaited, so the login page
  // below doesn't read a session that is still alive.
  try {
    await fetch(`${backendUrl}/api/auth/logout`, {
      method: "POST",
      credentials: "include",
      cache: "no-store",
    });
  } catch {
    // Backend unreachable: the local token is already gone.
  }

  // A full page load, so every component starts again signed out.
  window.location.replace("/auth/login");
}
