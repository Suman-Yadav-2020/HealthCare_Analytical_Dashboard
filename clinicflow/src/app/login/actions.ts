"use server";

import { signIn, signOut } from "@/auth";
import { AuthError } from "next-auth";

type LoginState = { error: string } | undefined;

export async function login(
  _prevState: LoginState,
  formData: FormData
): Promise<LoginState> {
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: "/overview",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: "Invalid email or password." };
    }
    // NEXT_REDIRECT on success must propagate.
    throw error;
  }
}

export async function logout() {
  await signOut({ redirectTo: "/login" });
}
