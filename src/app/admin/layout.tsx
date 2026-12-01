import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminHeader } from "@/components/admin/admin-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/dal";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

const mainClass = "mx-auto flex w-full max-w-[1100px] flex-1 flex-col gap-6 px-4 py-8 sm:px-6";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense
      fallback={
        <main className={mainClass}>
          <Skeleton className="h-40 w-full" />
        </main>
      }
    >
      <AdminGate>{children}</AdminGate>
    </Suspense>
  );
}

// Só protege a navegação: cada página e cada action conferem o admin de novo.
async function AdminGate({ children }: { children: React.ReactNode }) {
  const viewer = await requireAdmin("/admin");
  return (
    <>
      <AdminHeader viewer={viewer} />
      <main className={mainClass}>{children}</main>
    </>
  );
}
