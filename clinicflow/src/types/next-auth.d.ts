import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User {
    role: string;
    departmentId: number | null;
  }

  interface Session {
    user: {
      role: string;
      departmentId: number | null;
    } & DefaultSession["user"];
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    role?: string;
    departmentId?: number | null;
  }
}
