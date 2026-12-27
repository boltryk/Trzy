import { useState } from "react";

import { Button } from "@/components/ui/button";
import { togglePick, type ManualOption } from "@/lib/fragments";

import ManualOptions from "./ManualOptions";
import { DESKTOP_PILL, SAVE_BAR } from "./save-bar";

// Tryb bez AI (FR-009, reguła 5): użytkownik sam wybiera na dziś do 3 fragmentów swojego zrzutu albo ich części.
// Komponent tylko zbiera wybór; kiedy go pokazać i jak zapisać, decyduje DumpFlow.
// Limit 3 pilnuje UI (czwarte pole zablokowane) i drugi raz serwer (walidator i change_plan, reguła 1).

interface Props {
  options: ManualOption[];
  onSave: (selected: string[]) => void;
  busy: boolean;
  /** Na dziś jest już plan: wybór dołączy do niego, więc najpierw pokazujemy wszystko razem (S-12). */
  joinsPlan: boolean;
}

export default function ManualPick({ options, onSave, busy, joinsPlan }: Props) {
  // Wybór po indeksie, żeby kolejność zapisu była kolejnością z tekstu, nie kolejnością kliknięć.
  const [selected, setSelected] = useState<number[]>([]);

  return (
    <section aria-labelledby="manual-pick-heading" data-testid="manual-pick" className="flex flex-col gap-3">
      <h2 id="manual-pick-heading" tabIndex={-1} className="text-xl font-bold tracking-tight focus:outline-none">
        Wybierz do 3 rzeczy na dziś
      </h2>
      <p className="text-muted-foreground text-sm">To fragmenty Twojego tekstu. Reszta może poczekać.</p>
      <ManualOptions
        options={options}
        selected={selected}
        busy={busy}
        onToggle={(index) => {
          setSelected((current) => togglePick(options, current, index) ?? current);
        }}
      />
      <div className={SAVE_BAR}>
        <Button
          type="button"
          disabled={busy || selected.length === 0}
          onClick={() => {
            onSave(selected.map((index) => options[index].text));
          }}
          className={`min-h-12 w-full text-base shadow-lg ${DESKTOP_PILL}`}
        >
          {busy ? "Zapisuję…" : joinsPlan ? "Pokaż z planem" : "Biorę te rzeczy"}
        </Button>
      </div>
    </section>
  );
}
