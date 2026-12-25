"use client";

import { useEffect, useId, useState } from "react";
import { FieldError } from "@/components/admin/field";
import {
  AUTO_STYLE_NOTE,
  buildCoverOptions,
  coverFields,
  isSquareish,
  pickCover,
  resolveCoverStyle,
  UPLOAD_ID,
} from "@/components/admin/game-cover-logic";
import type { LinkSuggestion } from "@/components/admin/game-links-logic";
import { FILE_INPUT_CLASS } from "@/components/admin/image-field";
import { GameCover } from "@/components/game-cover";
import { Input } from "@/components/ui/input";
import { COVER_MIME_TYPES, MAX_COVER_BYTES } from "@/lib/cover";
import type { CoverStyle } from "@/lib/stores";
import { cn } from "@/lib/utils";

type Props = {
  /** Sugestões das buscas de link (capas das lojas). */
  suggestions: LinkSuggestion[];
  /** appId do link Steam, só para jogo novo (a capa padrão da Steam vale sem leitura). */
  steamAppId: number | null;
  /** Edição: capa e formato atuais ("Manter a atual"). */
  current?: { url: string; coverStyle: CoverStyle };
  /** Erro do servidor para a capa. */
  error?: string;
  /** Erro de tamanho barrado no envio do formulário. */
  submitError?: string | null;
  /** Chamada quando a pessoa mexe na capa (para limpar erros). */
  onChange?: () => void;
};

const radioClass = "size-4 shrink-0 accent-primary";
const rowClass = "flex min-h-11 items-center gap-2 sm:min-h-8";

/** Capa e formato da capa. Envia `coverSource`, `coverUrl`, `cover` (arquivo) e `coverStyle`. */
export function GameCoverField({ suggestions, steamAppId, current, error, submitError, onChange }: Props) {
  const id = useId();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [manualStyle, setManualStyle] = useState<CoverStyle | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [measured, setMeasured] = useState<{ src: string; square: boolean } | null>(null);

  // O endereço temporário do arquivo é liberado quando muda ou o campo sai da tela.
  useEffect(() => {
    return () => {
      if (filePreview) URL.revokeObjectURL(filePreview);
    };
  }, [filePreview]);

  const options = buildCoverOptions({
    current: current ?? null,
    suggestions,
    steamAppId: current ? null : steamAppId,
  });
  const option = pickCover(options, chosenId);
  const uploading = option.id === UPLOAD_ID;
  const previewSrc = uploading ? filePreview : option.url;
  const squareImage = measured !== null && measured.src === previewSrc && measured.square;
  const { style, auto } = resolveCoverStyle({ manual: manualStyle, option, squareImage });
  const fields = coverFields(option);

  function choose(nextId: string) {
    setChosenId(nextId);
    setManualStyle(null);
    setFilePreview(null);
    setFileError(null);
    onChange?.();
  }

  function handleFile(input: HTMLInputElement) {
    const file = input.files?.[0];
    // Com um arquivo escolhido, o envio fica fixo mesmo que cheguem capas de lojas.
    setChosenId(UPLOAD_ID);
    setManualStyle(null);
    onChange?.();
    if (file && file.size > MAX_COVER_BYTES) {
      // O arquivo continua no campo: o envio é barrado e o erro permanece visível.
      setFilePreview(null);
      setFileError("A imagem deve ter no máximo 4 MB.");
      return;
    }
    setFileError(null);
    setFilePreview(file ? URL.createObjectURL(file) : null);
  }

  const shownError = fileError ?? submitError ?? error;
  const hint = uploading
    ? "JPEG, PNG, WebP ou AVIF de até 4 MB. Ideal: 460×215."
    : null;

  return (
    <div className="flex flex-col gap-5">
      <input type="hidden" name="coverSource" value={fields.coverSource} />
      <input type="hidden" name="coverUrl" value={fields.coverUrl} />
      <input type="hidden" name="coverStyle" value={style} />

      <fieldset className="flex flex-col gap-1">
        <legend className="mb-2 text-sm font-bold">Capa</legend>
        {options.length > 1 && (
          <div className="flex flex-col">
            {options.map((item) => (
              <label key={item.id} className={cn(rowClass, "cursor-pointer text-sm")}>
                <input
                  type="radio"
                  name={`${id}-cover`}
                  value={item.id}
                  checked={item.id === option.id}
                  onChange={() => choose(item.id)}
                  className={radioClass}
                />
                {item.label}
              </label>
            ))}
          </div>
        )}
        {uploading && (
          <div className="flex flex-col gap-1.5">
            <Input
              id={`${id}-file`}
              name="cover"
              type="file"
              accept={COVER_MIME_TYPES.join(",")}
              aria-label="Arquivo da capa"
              aria-describedby={hint ? `${id}-hint` : undefined}
              aria-invalid={shownError ? true : undefined}
              onChange={(event) => handleFile(event.currentTarget)}
              className={FILE_INPUT_CLASS}
            />
            {hint && (
              <p
                id={`${id}-hint`}
                className="text-xs text-muted-foreground max-sm:text-[0.8125rem] max-sm:leading-relaxed"
              >
                {hint}
              </p>
            )}
          </div>
        )}
        {options.length === 1 && (
          <p className="text-xs text-muted-foreground max-sm:text-[0.8125rem] max-sm:leading-relaxed">
            Depois de ler um link, as capas das lojas aparecem aqui como opção.
          </p>
        )}
        <FieldError message={shownError ?? undefined} />
      </fieldset>

      <fieldset className="flex flex-col gap-1">
        <legend className="mb-2 text-sm font-bold">Formato da capa</legend>
        <div className="flex flex-wrap gap-2">
          {(
            [
              { value: "wide", label: "Larga" },
              { value: "icon", label: "Ícone (fundo desfocado)" },
            ] as const
          ).map((item) => (
            <label
              key={item.value}
              className={cn(
                "flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3.5 text-sm sm:min-h-10",
                style === item.value ? "border-primary bg-primary/10" : "border-input",
              )}
            >
              <input
                type="radio"
                name={`${id}-style`}
                value={item.value}
                checked={style === item.value}
                onChange={() => {
                  setManualStyle(item.value);
                  onChange?.();
                }}
                className={radioClass}
              />
              {item.label}
            </label>
          ))}
        </div>
        <p role="status" className="min-h-5 text-xs text-muted-foreground max-sm:text-[0.8125rem]">
          {auto ? AUTO_STYLE_NOTE : "Com imagem quase quadrada, o formato muda para Ícone sozinho."}
        </p>
      </fieldset>

      {previewSrc && (
        <div className="flex flex-col gap-1.5">
          <div className="w-full max-w-[460px] overflow-hidden rounded-lg border">
            <GameCover
              key={previewSrc}
              src={previewSrc}
              alt="Prévia da capa"
              coverStyle={style}
              loading="eager"
              onImageLoad={({ width, height }) =>
                setMeasured({ src: previewSrc, square: isSquareish(width, height) })
              }
            />
          </div>
          <p className="text-xs text-muted-foreground max-sm:text-[0.8125rem]">
            Prévia igual à do card do site.
          </p>
        </div>
      )}
    </div>
  );
}
