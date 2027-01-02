import { Check, Plus } from "lucide-react";
import type { Ref } from "react";

import { Button } from "@/components/ui/button";

// Kawałki tekstu, których nie użyła żadna sprawa (S-25, FR-022): nic nie znika bez słowa. Lista jest od razu otwarta
// (decyzja autora 2.01.2027). AI pomija też celowo (nastrój, sprawy już w „Później”), więc opis niczego nie wymaga.
// „Dodaj” kieruje do „Później”; komunikat jest tutaj, a nie przy planie, bo tu jest palec i wzrok.

interface Props {
  pieces: string[];
  /** Sprawa dodana przed chwilą. */
  added: string | null;
  /** Nagłówek: „w propozycji” albo „w planie”, gdy AI niczego nie zaproponowało. */
  where: "propozycji" | "planie";
  disabled: boolean;
  /** Propozycja ma już tyle spraw, ile serwer przyjmie naraz. */
  full: boolean;
  onAdd: (piece: string) => void;
  panelRef?: Ref<HTMLElement>;
}

export default function LeftOut({ pieces, added, where, disabled, full, onAdd, panelRef }: Props) {
  const title = `Tego nie ma w ${where}`;
  return (
    <section
      ref={panelRef}
      tabIndex={-1}
      aria-label={title}
      data-testid="left-out"
      className="border-input rounded-3xl border p-4 focus:outline-none lg:p-6"
    >
      {pieces.length > 0 ? (
        <>
          <h2 className="text-base font-semibold">{title}</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            {full
              ? "Zapisz najpierw to, co jest wyżej. Cały tekst zostaje w Historii, więc resztę dodasz potem."
              : "Dodaj, jeśli czegoś brakuje. Część może już czekać w „Później”."}
          </p>
          <ul className="mt-3 flex flex-col gap-2">
            {pieces.map((piece) => (
              <li
                key={piece}
                className="bg-card border-border flex items-center justify-between gap-3 rounded-2xl border py-2 pr-2 pl-4"
              >
                <span className="min-w-0 wrap-anywhere">{piece}</span>
                <Button
                  type="button"
                  variant="outline"
                  disabled={disabled || full}
                  aria-label={`Dodaj: ${piece}`}
                  onClick={() => {
                    onAdd(piece);
                  }}
                  className="shrink-0 scroll-mb-28"
                >
                  <Plus aria-hidden="true" />
                  Dodaj
                </Button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <div role="status" aria-live="polite" className={pieces.length > 0 ? "not-empty:mt-3" : ""}>
        {added ? (
          <p className="bg-lavender-ink text-lavender-surface flex items-start gap-2 rounded-2xl px-4 py-3 text-sm font-medium">
            <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span className="min-w-0 wrap-anywhere">Dodane do „Później”: {added}</span>
          </p>
        ) : null}
      </div>
    </section>
  );
}
