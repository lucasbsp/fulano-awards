"use server";

import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { isDevLoginEnabled, isGoogleEnabled, signIn, signOut } from "@/auth";
import { emailSchema, safeCallbackUrl } from "@/lib/validation";

function signInPageUrl(error: string, callbackUrl: string): string {
  return `/entrar?${new URLSearchParams({ error, callbackUrl })}`;
}

export async function signInWithGoogle(formData: FormData): Promise<void> {
  if (!isGoogleEnabled()) throw new Error("Login com Google não configurado.");
  await signIn("google", { redirectTo: safeCallbackUrl(formData.get("callbackUrl")) });
}

export async function signInDev(formData: FormData): Promise<void> {
  if (!isDevLoginEnabled()) throw new Error("Login de desenvolvimento indisponível.");

  const callbackUrl = safeCallbackUrl(formData.get("callbackUrl"));
  const email = emailSchema.safeParse(formData.get("email"));
  if (!email.success) redirect(signInPageUrl("CredentialsSignin", callbackUrl));

  try {
    await signIn("dev", { email: email.data, redirectTo: callbackUrl });
  } catch (error) {
    // O redirect de sucesso também é lançado como exceção e precisa passar.
    if (error instanceof AuthError) redirect(signInPageUrl(error.type, callbackUrl));
    throw error;
  }
}

export async function signOutAction(): Promise<void> {
  await signOut({ redirectTo: "/" });
}
