"use client";

import { ChevronDownIcon, LayoutGridIcon, LogOutIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useTransition } from "react";
import { signOutAction } from "@/actions/auth";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

type Props = {
  name: string | null;
  email: string | null;
  image: string | null;
  isAdmin: boolean;
  /** Pílula com o nome; sem isto o botão é só o avatar. */
  showName?: boolean;
};

/** Botão da conta: nome, e-mail, painel (admin) e Sair. */
export function AccountMenu({ name, email, image, isAdmin, showName = false }: Props) {
  const [pending, startTransition] = useTransition();
  const display = name ?? email ?? "Conta";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Conta de ${display}`}
        className={cn(
          "flex shrink-0 cursor-pointer items-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          showName ? "h-12 gap-2.5 bg-popover pr-3 pl-1 font-bold sm:pr-4" : "size-11",
        )}
      >
        <Avatar display={display} image={image} isAdmin={isAdmin} large={!showName} />
        {showName && (
          <>
            <span className="hidden max-w-48 truncate sm:inline">{display}</span>
            <ChevronDownIcon aria-hidden className="size-4" />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto max-w-[calc(100vw-2rem)] min-w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col gap-0.5 py-2 wrap-anywhere">
            <span className="text-sm font-bold text-foreground">{display}</span>
            {email && email !== display && <span className="font-normal">{email}</span>}
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {isAdmin && (
          <DropdownMenuItem className="min-h-11 gap-2" render={<Link href="/admin" />}>
            <LayoutGridIcon aria-hidden />
            Painel admin
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          className="min-h-11 gap-2"
          disabled={pending}
          onClick={() => startTransition(() => signOutAction())}
        >
          <LogOutIcon aria-hidden />
          Sair
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Foto da conta ou a inicial do nome. */
function Avatar({
  display,
  image,
  isAdmin,
  large,
}: {
  display: string;
  image: string | null;
  isAdmin: boolean;
  large: boolean;
}) {
  const className = cn(
    "shrink-0 rounded-full",
    large ? "size-11" : "size-10",
    isAdmin && "border-2 border-foreground",
  );

  if (image) {
    return <Image src={image} alt="" width={44} height={44} className={className} />;
  }

  return (
    <span
      aria-hidden
      className={cn(
        className,
        "flex items-center justify-center font-black text-primary-foreground uppercase",
        isAdmin ? "bg-chart-4" : "bg-chart-5",
      )}
    >
      {[...display][0]}
    </span>
  );
}
