import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

interface SubmitButtonProps {
  pendingText: string;
  icon: ReactNode;
  children: ReactNode;
}

// Kolory z domyślnego wariantu Button (pigułka primary); tu tylko rozmiar i szerokość.
export function SubmitButton({ pendingText, icon, children }: SubmitButtonProps) {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" disabled={pending} className="min-h-12 w-full text-base">
      {pending ? (
        <span className="flex items-center gap-2">
          {/* Kręciołek w kolorze tekstu przycisku; przerwa w obręczy zamiast przezroczystości. */}
          <span
            aria-hidden="true"
            className="border-primary-foreground size-5 animate-spin rounded-full border-2 border-t-transparent"
          />
          {pendingText}
        </span>
      ) : (
        <span className="flex items-center gap-2">
          {icon}
          {children}
        </span>
      )}
    </Button>
  );
}
