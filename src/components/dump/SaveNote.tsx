import { Info } from "lucide-react";

/** Przycisk zapisu wskazuje to zdanie przez aria-describedby, więc czytnik ekranu czyta je razem z nazwą. */
export const SAVE_NOTE_ID = "save-note";

/** Zdanie o skutku zapisu przy „Biorę to” (na telefonie nad, na komputerze obok), przyklejone razem z przyciskiem. */
export default function SaveNote({ text, id = SAVE_NOTE_ID }: { text: string; id?: string }) {
  return (
    <p
      id={id}
      className="border-border bg-popover text-popover-foreground lg:text-foreground mb-2 flex items-start gap-2 rounded-2xl border px-4 py-3 text-sm wrap-anywhere lg:mb-0 lg:flex-1 lg:border-transparent lg:bg-transparent lg:py-0"
    >
      <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      {text}
    </p>
  );
}
