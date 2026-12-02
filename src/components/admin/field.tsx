import { Label } from "@/components/ui/label";

/** Rótulo, controle e mensagem de erro. O controle deve usar o mesmo `id`. */
export function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="font-bold">
        {label}
      </Label>
      {children}
      {hint && (
        <p className="text-xs text-muted-foreground max-sm:text-[0.8125rem] max-sm:leading-relaxed">
          {hint}
        </p>
      )}
      <FieldError message={error} />
    </div>
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {message}
    </p>
  );
}
