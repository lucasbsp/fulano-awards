import NextAuth, { type NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { getDb, type Db } from "@/db";
import { accounts, sessions, users, verificationTokens } from "@/db/schema";
import { emailSchema } from "@/lib/validation";

export function isGoogleEnabled(): boolean {
  return Boolean(process.env.AUTH_GOOGLE_ID);
}

export function isDevLoginEnabled(): boolean {
  return process.env.NODE_ENV === "development" && process.env.AUTH_DEV_LOGIN === "true";
}

/** Login local sem senha: cria (ou reaproveita) o usuário pelo e-mail. */
function devProvider(db: Db) {
  return Credentials({
    id: "dev",
    name: "Login de desenvolvimento",
    credentials: { email: { label: "E-mail", type: "email" } },
    async authorize(credentials) {
      const parsed = emailSchema.safeParse(credentials?.email);
      if (!parsed.success) return null;

      const email = parsed.data;
      const [user] = await db
        .insert(users)
        .values({ email, name: email.split("@")[0] })
        .onConflictDoUpdate({ target: users.email, set: { email } })
        .returning({ id: users.id, name: users.name, email: users.email, image: users.image });
      return user;
    },
  });
}

// Config lazy: o banco só é aberto quando há uma requisição (nunca no build).
export const { handlers, auth, signIn, signOut } = NextAuth(async () => {
  const db = await getDb();

  const providers: NextAuthConfig["providers"] = [];
  if (isGoogleEnabled()) providers.push(Google);
  if (isDevLoginEnabled()) providers.push(devProvider(db));

  return {
    adapter: DrizzleAdapter(db, {
      usersTable: users,
      accountsTable: accounts,
      sessionsTable: sessions,
      verificationTokensTable: verificationTokens,
    }),
    session: { strategy: "jwt" },
    providers,
    pages: { signIn: "/entrar", error: "/entrar" },
    callbacks: {
      signIn({ account, profile }) {
        if (account?.provider === "google") return profile?.email_verified !== false;
        return true;
      },
      session({ session, token }) {
        if (token.sub) session.user.id = token.sub;
        return session;
      },
    },
  };
});
