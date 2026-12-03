import type { NextAuthConfig } from "next-auth";

// Edge-safe config shared by proxy.ts and auth.ts. Must not import the
// database — proxy can run outside the Node runtime.
export default {
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
  },
  callbacks: {
    authorized({ auth }) {
      return !!auth;
    },
    jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.departmentId = user.departmentId;
      }
      return token;
    },
    session({ session, token }) {
      session.user.role = token.role ?? "DOCTOR";
      session.user.departmentId = token.departmentId ?? null;
      return session;
    },
  },
  providers: [],
} satisfies NextAuthConfig;
