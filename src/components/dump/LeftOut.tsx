import { Check, Plus } from "lucide-react";
import { type Ref } from "react";

import { Button } from "@/components/ui/button";

// Kawałki tekstu, których nie użyła żadna sprawa (S-25, FR-022): nic nie znika bez słowa. Lista jest od razu otwarta
// (decyzja autora 2.01.2027). AI pomija też celowo (nastrój, sprawy już w „Później”), więc opis niczego nie wymaga.
// Dodany kawałek zostaje na swoim miejscu z dopiskiem, gdzie jest: tam jest palec i wzrok, a komunikat pod listą
// chował się za przyklejonym „Biorę to” (przegląd S-25).

export interface LeftPiece {
  text: string;
  /** Gdzie jest sprawa dodana z tego kawałka; null, gdy jeszcze jej nie ma. */
  addedTo: "today" | "later" | null;
}

interface Props {
  pieces: LeftPiece[];
  /** Zdanie dla czytnika ekranu po dodaniu; na ekranie mówi to dopisek w wierszu. */
  announcement: string;
  /** Nagłówek: „w propozycji” albo „w planie”, gdy AI niczego nie zaproponowało. */
  where: "propozycji" | "planie";
  disabled: boolean;
  /** Propozycja ma już tyle spraw, ile serwer przyjmie naraz. */
  full: boolean;
  onAdd: (piece: string) => void;
  /** Wiersz dodany przed chwilą: dostaje fokus, bo jego przycisk zniknął. */
  rowToFocus?: string | null;
  rowRef?: Ref<HTMLLIElement>;
}

const ADDED_TO = { today: "Dodane na dziś", later: "Dodane do „Później”" };

function description(allAdded: boolean, full: boolean): string {
  if (allAdded) return "Zapisze się razem z resztą po „Biorę to”.";
  if (full) return "Zapisz najpierw to, co jest wyżej. Cały tekst zostaje w Historii, więc resztę dodasz potem.";
  return "Dodaj, jeśli czegoś brakuje. Część może już czekać w „Później”.";
}

export default function LeftOut({ pieces, announcement, where, disabled, full, onAdd, rowToFocus, rowRef }: Props) {
  const allAdded = pieces.every((piece) => piece.addedTo !== null);
  const title = allAdded ? "Dodane z Twojego tekstu" : `Tego nie ma w ${where}`;
  return (
    <section aria-label={title} data-testid="left-out" className="border-input rounded-3xl border p-4 lg:p-6">
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="text-muted-foreground mt-1 text-sm">{description(allAdded, full)}</p>
      <ul className="mt-3 flex flex-col gap-2">
        {pieces.map(({ text, addedTo }) => (
          <li
            key={text}
            ref={text === rowToFocus ? rowRef : undefined}
            tabIndex={-1}
            className="bg-card border-border focus-visible:outline-ring flex min-h-15 scroll-mb-28 items-center justify-between gap-3 rounded-2xl border py-2 pr-2 pl-4 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <span className="min-w-0 wrap-anywhere">
              {text}
              {addedTo ? (
                <span className="flex items-center gap-1 text-sm font-medium">
                  <Check aria-hidden="true" className="size-4 shrink-0" />
                  {ADDED_TO[addedTo]}
                </span>
              ) : null}
            </span>
            {addedTo ? null : (
              <Button
                type="button"
                variant="outline"
                disabled={disabled || full}
                aria-label={`Dodaj: ${text}`}
                onClick={() => {
                  onAdd(text);
                }}
                className="shrink-0 scroll-mb-28"
              >
                <Plus aria-hidden="true" />
                Dodaj
              </Button>
            )}
          </li>
        ))}
      </ul>
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </section>
  );
}
