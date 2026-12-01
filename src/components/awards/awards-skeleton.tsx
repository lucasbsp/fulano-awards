import { Skeleton } from "@/components/ui/skeleton";

export function AwardsSkeleton() {
  return (
    <div role="status" aria-label="Carregando a votação" className="flex flex-col gap-6 pb-8">
      <Skeleton className="h-48 w-full rounded-none sm:h-72" />
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4">
        <Skeleton className="mx-auto h-24 w-full max-w-[900px]" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-52 w-full" />
        <Skeleton className="h-52 w-full" />
      </div>
    </div>
  );
}
