"use client";

import { useState } from "react";
import { FieldError } from "@/components/admin/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  contrastRatio,
  MIN_TEXT_CONTRAST,
  normalizeHex,
  SITE_BACKGROUND,
} from "@/lib/colors";

type Props = {
  id: string;
  name: string;
  label: string;
  /** Cor gravada; `null` usa a padrão. */
  value: string | null;
  /** Sem ela, o padrão varia (cor automática). */
  defaultColor?: string;
  error?: string;
  /** Cor válida digitada, ou `null` (vazio ou incompleto); para prévias. */
  onValueChange?: (color: string | null) => void;
};

/** Seletor e código da cor. Campo vazio = cor padrão. */
export function ColorField({
  id,
  name,
  label,
  value,
  defaultColor,
  error,
  onValueChange,
}: Props) {
  const [text, setText] = useState(value ?? "");
  const color = normalizeHex(text.trim());
  const lowContrast =
    color !== null && contrastRatio(color, SITE_BACKGROUND) < MIN_TEXT_CONTRAST;

  function change(next: string) {
    setText(next);
    onValueChange?.(normalizeHex(next.trim()));
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Label htmlFor={id} className="font-bold">
          {label}
        </Label>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="color"
            aria-label={`${label}: seletor`}
            value={color ?? defaultColor ?? "#808080"}
            onChange={(event) => change(event.target.value)}
            className="size-11 shrink-0 cursor-pointer rounded-lg border bg-background p-1.5"
          />
          <Input
            id={id}
            name={name}
            value={text}
            onChange={(event) => change(event.target.value)}
            placeholder="padrão"
            maxLength={7}
            spellCheck={false}
            autoComplete="off"
            aria-describedby={`${id}-hint`}
            className="h-11 w-28 font-mono"
          />
          <Button
            type="button"
            variant="ghost"
            size="xl"
            className="px-2 font-normal"
            disabled={text === ""}
            onClick={() => change("")}
          >
            Usar cor padrão
          </Button>
        </div>
      </div>
      <p
        id={`${id}-hint`}
        className="text-xs text-muted-foreground max-sm:text-[0.8125rem] max-sm:leading-relaxed"
      >
        Formato #rrggbb. Vazio:{" "}
        {defaultColor ? `cor padrão (${defaultColor})` : "cor automática"}.
      </p>
      <FieldError message={error} />
      {lowContrast && (
        <p role="status" className="text-xs text-amber-300">
          Atenção: pouco contraste com o fundo escuro do site; pode ficar
          difícil de ler ou enxergar. Dá para salvar mesmo assim.
        </p>
      )}
    </div>
  );
}
