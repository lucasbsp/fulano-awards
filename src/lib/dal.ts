import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";

export type SessionUser = {
  id: string;
  name: string | null;
  email: string | null;
  image: string | null;
  isAdmin: boolean;
};

/** Calculado a cada checagem a partir de ADMIN_EMAILS; nunca vai no token. */
export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .includes(email.trim().toLowerCase());
}

/** Usuário da sessão atual ou `null`. Lê cookies: usar dentro de <Suspense>. */
export const getViewer = cache(async (): Promise<SessionUser | null> => {
  // auth() abre o banco e usa valores aleatórios: sem isto o prerender de
  // shell do Next 16 (que já tem os cookies) acusa erro.
  await connection();
  const session = await auth();
  const user = session?.user;
  if (!user?.id) return null;

  return {
    id: user.id,
    name: user.name ?? null,
    email: user.email ?? null,
    image: user.image ?? null,
    isAdmin: isAdminEmail(user.email),
  };
});

/** Sem sessão, redireciona para /entrar. */
export async function requireUser(callbackUrl = "/"): Promise<SessionUser> {
  const viewer = await getViewer();
  if (!viewer) redirect(`/entrar?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  return viewer;
}

/** Sem sessão, redireciona para /entrar; sem ser admin, 404. */
export async function requireAdmin(callbackUrl = "/admin"): Promise<SessionUser> {
  const viewer = await requireUser(callbackUrl);
  if (!viewer.isAdmin) notFound();
  return viewer;
}

/** Para Route Handlers, que respondem 403 em vez de redirecionar. */
export async function getAdminOrNull(): Promise<SessionUser | null> {
  const viewer = await getViewer();
  return viewer?.isAdmin ? viewer : null;
}
