import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "./prisma";

/**
 * Google often leaves `picture` out of the ID token even with the `profile`
 * scope, but the userinfo endpoint still returns it. Never throws: a missing
 * avatar must not block sign-in.
 */
async function getGooglePicture(
  fromIdToken: unknown,
  accessToken: string | undefined,
): Promise<string | null> {
  if (typeof fromIdToken === "string" && fromIdToken) return fromIdToken;
  if (!accessToken) return null;
  try {
    const res = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const info = (await res.json()) as { picture?: unknown };
    return typeof info.picture === "string" && info.picture ? info.picture : null;
  } catch (error) {
    console.warn("[auth] could not fetch Google picture", error);
    return null;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  // The adapter's types target @prisma/client; our client comes from the
  // newer `prisma-client` generator. Same runtime API, so the cast is safe.
  adapter: PrismaAdapter(prisma as unknown as Parameters<typeof PrismaAdapter>[0]),
  pages: {
    signIn: "/auth/signin",
  },
  debug: true,
  logger: {
    error(code, ...message) {
      console.error("[auth][logger][error]", code, ...message);
    },
    warn(code, ...message) {
      console.warn("[auth][logger][warn]", code, ...message);
    },
    debug(code, ...message) {
      console.log("[auth][logger][debug]", code, ...message);
    },
  },
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      allowDangerousEmailAccountLinking: true,
    }),
  ],
  session: { strategy: "jwt" },
  callbacks: {
    async redirect({ url, baseUrl }) {
      const frontendUrl = process.env.FRONTEND_URL ?? "http://localhost:3000";

      if (url === baseUrl || url === `${baseUrl}/`) {
        return `${frontendUrl}/profile`;
      }
      if (url.startsWith(frontendUrl)) {
        return url;
      }
      if (url.startsWith("/")) {
        return `${baseUrl}${url}`;
      }
      return baseUrl;
    },
    async jwt({ token, user, account, profile }) {
      try {
        if (user) {
          token.id = user.id;
          token.role = (user as { role?: string }).role;
        }
        if (account?.provider === "google" && token.email) {
          let dbUser = await prisma.user.findUnique({
            where: { email: token.email },
          });
          if (dbUser) {
            // When Google is linked to an existing (email-registered) user,
            // the adapter doesn't copy Google's picture or id onto the user.
            // Fill them in, but never overwrite an avatar the user uploaded.
            const googlePicture = dbUser.image
              ? null
              : await getGooglePicture(profile?.picture, account.access_token);
            const updates: { image?: string; googleId?: string } = {};
            if (!dbUser.image && googlePicture) updates.image = googlePicture;
            if (!dbUser.googleId) updates.googleId = account.providerAccountId;
            if (Object.keys(updates).length > 0) {
              dbUser = await prisma.user.update({
                where: { id: dbUser.id },
                data: updates,
              });
            }
            token.id = dbUser.id;
            token.role = dbUser.role;
            token.picture = dbUser.image;
          }
        }
        // The role can change after sign-in (e.g. a client upgrading to photographer),
        // so re-read it on later requests instead of trusting the value from sign-in.
        if (!user && !account && token.id) {
          try {
            const current = await prisma.user.findUnique({
              where: { id: token.id as string },
              select: { role: true },
            });
            if (current) token.role = current.role;
          } catch (refreshError) {
            // Keep the previous role if the database is briefly unavailable.
            console.error("[auth][jwt][role-refresh]", refreshError);
          }
        }
        return token;
      } catch (error) {
        console.error("[auth][jwt][error]", error);
        throw error;
      }
    },
    async session({ session, token }) {
      try {
        if (token?.id) {
          session.user.id = token.id as string;
          session.user.role = token.role as string;
        }
        return session;
      } catch (error) {
        console.error("[auth][session][error]", error);
        throw error;
      }
    },
  },
});
