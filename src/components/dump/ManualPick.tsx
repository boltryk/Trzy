import { Check } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { MAX_MANUAL } from "@/lib/fragments";

import ReplacesPlanNote, { REPLACES_PLAN_ID } from "./ReplacesPlanNote";
import { DESKTOP_PILL, SAVE_BAR } from "./save-bar";

// Tryb bez AI (FR-009, reguła 5): użytkownik sam wybiera do 3 fragmentów swojego zrzutu na dziś.
// Komponent tylko zbiera wybór; kiedy go pokazać i jak zapisać, decyduje DumpFlow.
// Limit 3 pilnuje UI (czwarte pole zablokowane) i drugi raz serwer (walidator i create_plan, reguła 1).
// Koncepcja A · Agenda: fragmenty jako wiersze-pigułki z natywnym, okrągłym polem wyboru (appearance-none,
// semantyka i klawiatura bez zmian), ptaszek jako ikona nałożona przez peer-checked; zablokowane pola
// bez przezroczystości tekstu, tylko kolorem tokenu muted-foreground.

interface Props {
  fragments: string[];
  onSave: (selected: string[]) => void;
  busy: boolean;
  /** Na dziś jest już plan, a zapis go zastąpi (S-16). */
  replacesPlan: boolean;
}

export default function ManualPick({ fragments, onSave, busy, replacesPlan }: Props) {
  // Wybór po indeksie, żeby kolejność zapisu była kolejnością z tekstu, nie kolejnością kliknięć.
  const [selected, setSelected] = useState<number[]>([]);
  const full = selected.length >= MAX_MANUAL;

  function toggle(index: number) {
    setSelected((current) =>
      current.includes(index)
        ? current.filter((i) => i !== index)
        : current.length < MAX_MANUAL
          ? [...current, index].sort((a, b) => a - b)
          : current,
    );
  }

  return (
    <section aria-labelledby="manual-pick-heading" data-testid="manual-pick" className="flex flex-col gap-3">
      <h2 id="manual-pick-heading" tabIndex={-1} className="text-xl font-bold tracking-tight focus:outline-none">
        Wybierz do 3 rzeczy na dziś
      </h2>
      <p className="text-muted-foreground text-sm">To fragmenty Twojego tekstu. Reszta może poczekać.</p>
      <ul className="flex flex-col gap-2">
        {fragments.map((fragment, index) => {
          const checked = selected.includes(index);
          const disabled = busy || (full && !checked);
          return (
            <li key={fragment}>
              <label
                className={`flex min-h-12 items-center gap-3 rounded-3xl border px-4 py-3 ${
                  checked ? "border-primary bg-accent text-accent-foreground" : "border-border bg-card"
                } ${disabled ? "text-muted-foreground cursor-not-allowed" : "hover:bg-accent cursor-pointer"}`}
              >
                <span className="relative flex size-6 shrink-0">
                  <input
                    type="checkbox"
                    data-testid="manual-fragment"
                    checked={checked}
                    disabled={disabled}
                    onChange={() => {
                      toggle(index);
                    }}
                    className="peer border-input bg-card checked:border-primary checked:bg-primary focus-visible:outline-ring disabled:border-border size-6 shrink-0 cursor-pointer appearance-none rounded-full border-2 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed"
                  />
                  <Check
                    aria-hidden="true"
                    strokeWidth={3}
                    className="text-primary-foreground pointer-events-none absolute inset-0 m-auto hidden size-4 peer-checked:block"
                  />
                </span>
                <span className="min-w-0 wrap-anywhere">{fragment}</span>
              </label>
            </li>
          );
        })}
      </ul>
      <div className={SAVE_BAR}>
        {replacesPlan ? <ReplacesPlanNote /> : null}
        <Button
          type="button"
          aria-describedby={replacesPlan ? REPLACES_PLAN_ID : undefined}
          disabled={busy || selected.length === 0}
          onClick={() => {
            onSave(selected.map((i) => fragments[i]));
          }}
          className={`min-h-12 w-full text-base shadow-lg ${DESKTOP_PILL}`}
        >
          {busy ? "Zapisuję…" : "Biorę te rzeczy"}
        </Button>
      </div>
    </section>
  );
}
