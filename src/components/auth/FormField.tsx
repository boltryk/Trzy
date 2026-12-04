import type { ReactNode } from "react";
import { CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

// Pole-pigułka (koncepcja A · Agenda): ikona po lewej, fokus pełnym kolorem ring, bez przezroczystości.
const inputBase =
  "min-h-12 w-full rounded-full border bg-card pr-4 pl-12 text-base text-foreground placeholder:text-muted-foreground transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

interface FormFieldProps {
  id: string;
  name?: string;
  label: string;
  type?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
  hint?: ReactNode;
  icon: ReactNode;
  endContent?: ReactNode;
}

export function FormField({
  id,
  name,
  label,
  type = "text",
  value,
  onChange,
  placeholder,
  error,
  hint,
  icon,
  endContent,
}: FormFieldProps) {
  return (
    <div>
      <label htmlFor={id} className="text-foreground block text-sm font-medium">
        {label}
      </label>
      <div className="relative mt-2">
        <span className="text-muted-foreground pointer-events-none absolute top-1/2 left-4 flex -translate-y-1/2">
          {icon}
        </span>
        <input
          id={id}
          name={name ?? id}
          type={type}
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
          }}
          placeholder={placeholder}
          // Błąd bez czerwieni (reguła 2): obramowanie w kolorze ostrzeżenia.
          className={cn(inputBase, error ? "border-warning" : "border-input")}
        />
        {endContent}
      </div>
      {error ? (
        <p className="text-warning mt-2 flex items-center gap-1.5 text-sm">
          <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : (
        hint
      )}
    </div>
  );
}
