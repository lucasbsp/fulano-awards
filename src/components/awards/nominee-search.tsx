"use client";

import { SearchIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Props = {
  value: string;
  onChange: (value: string) => void;
  /** Texto anunciado enquanto há busca. */
  status: string;
};

export function NomineeSearch({ value, onChange, status }: Props) {
  return (
    <search className="block">
      <div className="relative">
        <SearchIcon
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-label="Buscar jogo ou categoria"
          placeholder="Buscar jogo ou categoria"
          className="h-12 rounded-sm border-2 pr-12 pl-11 text-base md:text-base [&::-webkit-search-cancel-button]:appearance-none"
        />
        {value && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Limpar busca"
            onClick={() => onChange("")}
            className="absolute top-2 right-2"
          >
            <XIcon />
          </Button>
        )}
      </div>
      <p role="status" className="mt-2 min-h-5 text-sm text-muted-foreground">
        {status}
      </p>
    </search>
  );
}
