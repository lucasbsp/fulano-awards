"use client";

import Image from "next/image";
import { useEffect, useEffectEvent, useId, useState } from "react";
import { FieldError } from "@/components/admin/field";
import { Input } from "@/components/ui/input";
import { COVER_MIME_TYPES, MAX_COVER_BYTES } from "@/lib/cover";
import {
  isStoredImageUrl,
  MAX_IMAGE_URL_LENGTH,
  parseImageLink,
  type ImageMode,
} from "@/lib/image-input";
import { cn } from "@/lib/utils";

const modes: { value: ImageMode; label: string }[] = [
  { value: "none", label: "Nenhuma" },
  { value: "link", label: "Link" },
  { value: "upload", label: "Enviar" },
];

type Props = {
  /** Prefixo dos campos: `<name>Mode`, `<name>Url` e `<name>File`. */
  name: string;
  label: string;
  currentUrl: string | null;
  /** Dimensões ideais, mostradas sob o rótulo. */
  sizeHint?: string;
  /** Observações sobre a imagem. */
  recommendation: string;
  previewClassName: string;
  error?: string;
  /** Opções da imagem: só aparecem com Link ou Enviar. */
  children?: React.ReactNode;
  /** Imagem escolhida no momento (link ou arquivo local), ou `null`; para prévias. */
  onPreviewChange?: (src: string | null) => void;
};

export function ImageField({
  name,
  label,
  currentUrl,
  sizeHint,
  recommendation,
  previewClassName,
  error,
  children,
  onPreviewChange,
}: Props) {
  const id = useId();
  const stored = currentUrl !== null && isStoredImageUrl(currentUrl) ? currentUrl : null;
  const [mode, setMode] = useState<ImageMode>(
    currentUrl === null ? "none" : stored ? "upload" : "link",
  );
  const [link, setLink] = useState(stored ? "" : (currentUrl ?? ""));
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  useEffect(() => {
    if (!filePreview) return;
    return () => URL.revokeObjectURL(filePreview);
  }, [filePreview]);

  function chooseFile(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (file && file.size > MAX_COVER_BYTES) {
      input.value = "";
      setFilePreview(null);
      setFileError("A imagem deve ter no máximo 4 MB.");
      return;
    }
    setFileError(null);
    setFilePreview(file ? URL.createObjectURL(file) : null);
  }

  const parsed = mode === "link" ? parseImageLink(link) : null;
  const preview = parsed?.ok ? parsed.url : mode === "upload" ? (filePreview ?? stored) : null;

  const notifyPreview = useEffectEvent((src: string | null) => onPreviewChange?.(src));
  useEffect(() => notifyPreview(preview), [preview]);

  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      {/* O <legend> não se alinha em linha: o rótulo visível é repetido abaixo. */}
      <legend className="sr-only">{label}</legend>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p aria-hidden className="text-sm font-bold">
            {label}
          </p>
          {sizeHint && <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">{sizeHint}</p>}
        </div>
        <div className="flex rounded-full border bg-background p-1">
          {modes.map((option) => (
            <label
              key={option.value}
              className="relative flex h-9 cursor-pointer items-center rounded-full px-3.5 text-sm has-checked:bg-primary has-checked:font-bold has-checked:text-primary-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
            >
              <input
                type="radio"
                name={`${name}Mode`}
                value={option.value}
                checked={mode === option.value}
                onChange={() => {
                  setMode(option.value);
                  setFilePreview(null);
                  setFileError(null);
                }}
                className="sr-only"
              />
              {option.label}
            </label>
          ))}
        </div>
      </div>

      {mode === "link" && (
        <Input
          type="url"
          name={`${name}Url`}
          aria-label={`${label}: link`}
          aria-describedby={`${id}-hint`}
          placeholder="https://..."
          maxLength={MAX_IMAGE_URL_LENGTH}
          value={link}
          onChange={(event) => setLink(event.target.value)}
        />
      )}
      {mode === "upload" && (
        <Input
          type="file"
          name={`${name}File`}
          aria-label={`${label}: arquivo`}
          aria-describedby={`${id}-hint`}
          accept={COVER_MIME_TYPES.join(",")}
          onChange={(event) => chooseFile(event.currentTarget)}
        />
      )}

      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {recommendation}{" "}
        {mode === "upload" && "JPEG, PNG, WebP ou AVIF de até 4 MB (SVG só por link)."}
        {mode === "link" && "O link precisa começar com https://."}
      </p>
      <FieldError message={fileError ?? error} />
      {mode !== "none" && children}
      {preview && (
        <Preview key={preview} src={preview} label={label} className={previewClassName} />
      )}
    </fieldset>
  );
}

function Preview({ src, label, className }: { src: string; label: string; className: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <p role="alert" className="text-sm text-destructive">
        Não foi possível carregar a prévia. Confira o link ou o arquivo.
      </p>
    );
  }

  return (
    <Image
      src={src}
      alt={`Prévia: ${label}`}
      width={400}
      height={100}
      onError={() => setFailed(true)}
      className={cn("rounded-md border bg-background", className)}
    />
  );
}
