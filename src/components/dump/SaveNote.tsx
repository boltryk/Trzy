import { Info } from "lucide-react";

/** Przycisk zapisu wskazuje te zdania przez aria-describedby, więc czytnik ekranu czyta je razem z nazwą. */
export const SAVE_NOTE_ID = "save-note";

/**
 * Zdania o skutku zapisu przy „Biorę to” (na telefonie nad, na komputerze obok), przyklejone razem z przyciskiem.
 * Długie tytuły są przycięte, żeby pasek nie zasłonił kart; całe są w kartach i dla czytnika ekranu.
 */
export default function SaveNote({ lines, id = SAVE_NOTE_ID }: { lines: string[]; id?: string }) {
  return (
    <div
      id={id}
      className="border-border bg-popover text-popover-foreground lg:text-foreground mb-2 flex items-start gap-2 rounded-2xl border px-4 py-3 text-sm wrap-anywhere lg:mb-0 lg:flex-1 lg:border-transparent lg:bg-transparent lg:py-0"
    >
      <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div className="flex min-w-0 flex-col gap-1">
        {lines.map((line) => (
          <p key={line} className="line-clamp-2">
            {line}
          </p>
        ))}
      </div>
    </div>
  );
}
