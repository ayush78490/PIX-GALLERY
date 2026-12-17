import { cookies } from "next/headers";

/**
 * POST /api/auth/logout
 *
 * Ends a Google (Auth.js) session by expiring every Auth.js cookie: the session
 * token (and its chunks, e.g. `authjs.session-token.0`), the CSRF token and the
 * callback URL, in both the plain and `__Secure-` / `__Host-` forms.
 *
 * Auth.js's own POST /api/auth/signout answers with a redirect, which a
 * cross-origin fetch from the frontend doesn't handle reliably; this route
 * answers with JSON, so the frontend knows the session is gone before it
 * re-reads it. Email-login tokens live in the browser's localStorage and are
 * cleared there.
 */
export async function POST() {
  const jar = await cookies();
  const cleared: string[] = [];
  for (const { name } of jar.getAll()) {
    if (/^(__Secure-|__Host-)?(authjs|next-auth)\./.test(name)) {
      jar.set(name, "", {
        path: "/",
        maxAge: 0,
        httpOnly: true,
        sameSite: "lax",
        secure: name.startsWith("__Secure-") || name.startsWith("__Host-"),
      });
      cleared.push(name);
    }
  }
  return Response.json({ ok: true, cleared: cleared.length });
}
