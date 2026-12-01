import Link from "next/link";
import { AdminNav } from "@/components/admin/admin-nav";
import { AccountMenu } from "@/components/header/account-menu";
import { Brand } from "@/components/header/brand";
import type { SessionUser } from "@/lib/dal";

export function AdminHeader({ viewer }: { viewer: SessionUser }) {
  return (
    <header className="border-t-4 border-b border-t-primary bg-[#141414]">
      <div className="mx-auto w-full max-w-[1100px] px-4 sm:px-6">
        <div className="flex min-h-16 flex-wrap items-center justify-between gap-3 py-2">
          <Brand />
          <div className="ml-auto flex items-center gap-4">
            <Link
              href="/"
              className="flex min-h-11 items-center font-semibold text-muted-foreground hover:text-foreground"
            >
              Voltar ao site
            </Link>
            <AccountMenu
              name={viewer.name}
              email={viewer.email}
              image={viewer.image}
              isAdmin={viewer.isAdmin}
            />
          </div>
        </div>
        <AdminNav />
      </div>
    </header>
  );
}
