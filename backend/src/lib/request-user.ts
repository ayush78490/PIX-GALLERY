import jwt from "jsonwebtoken";
import { auth } from "@/lib/auth";

/**
 * Resolves the signed-in user id for an API request.
 * Supports both auth styles the frontend uses:
 *  - email/password login: `Authorization: Bearer <jwt>`
 *  - Google sign-in: NextAuth session cookie
 */
export async function resolveRequestUserId(request: Request): Promise<string | null> {
  const authHeader = request.headers.get("authorization");
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice("Bearer ".length) : null;

  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.NEXTAUTH_SECRET!) as { id?: string };
      if (decoded.id) {
        return decoded.id;
      }
    } catch {
      // fall through to cookie session
    }
  }

  try {
    const session = await auth();
    return session?.user?.id ?? null;
  } catch {
    return null;
  }
}
