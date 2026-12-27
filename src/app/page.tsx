import { Suspense } from "react";
import { AwardsPage } from "@/components/awards/awards-page";
import { AwardsSkeleton } from "@/components/awards/awards-skeleton";
import { getViewer } from "@/lib/dal";
import {
  getActiveCatalog,
  getMyVotes,
  getPublicAbout,
  getSiteSettings,
  isLiveRevealActive,
} from "@/lib/queries";
import type { ViewerDTO } from "@/lib/types";

export default function Home() {
  return (
    <main className="flex w-full flex-1 flex-col">
      <Suspense fallback={<AwardsSkeleton />}>
        <HomeContent />
      </Suspense>
    </main>
  );
}

async function HomeContent() {
  const [catalog, user, { siteName }, about] = await Promise.all([
    getActiveCatalog(),
    getViewer(),
    getSiteSettings(),
    getPublicAbout(),
  ]);

  // Só o necessário vai para o cliente (sem id nem e-mail).
  const viewer: ViewerDTO = user
    ? {
        signedIn: true,
        name: user.name,
        image: user.image,
        isAdmin: user.isAdmin,
        votes: await getMyVotes(user.id),
      }
    : { signedIn: false };

  const live = await isLiveRevealActive(catalog?.edition ?? null);

  return (
    <AwardsPage
      catalog={catalog}
      viewer={viewer}
      siteName={siteName}
      about={about}
      live={live}
    />
  );
}
