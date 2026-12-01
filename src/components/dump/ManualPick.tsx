import { useState } from "react";

import { MAX_MANUAL } from "@/lib/fragments";

// Tryb bez AI (FR-009, reguła 5): użytkownik sam wybiera do 3 fragmentów swojego zrzutu na dziś.
// Komponent tylko zbiera wybór; kiedy go pokazać i jak zapisać, decyduje DumpFlow.
// Limit 3 pilnuje UI (czwarte pole zablokowane) i drugi raz serwer (walidator i create_plan, reguła 1).

interface Props {
  fragments: string[];
  onSave: (selected: string[]) => void;
  busy: boolean;
}

export default function ManualPick({ fragments, onSave, busy }: Props) {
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
      <h2 id="manual-pick-heading" tabIndex={-1} className="text-lg font-semibold focus:outline-none">
        Wybierz do 3 rzeczy na dziś
      </h2>
      <p className="text-sm text-blue-100">To fragmenty Twojego tekstu. Reszta może poczekać.</p>
      <ul className="flex flex-col gap-2">
        {fragments.map((fragment, index) => {
          const checked = selected.includes(index);
          const disabled = busy || (full && !checked);
          return (
            <li key={fragment}>
              <label
                className={`flex min-h-11 items-start gap-3 rounded-xl border border-white/10 bg-white/5 p-3 ${
                  disabled ? "opacity-60" : "cursor-pointer hover:bg-white/10"
                }`}
              >
                <input
                  type="checkbox"
                  data-testid="manual-fragment"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => {
                    toggle(index);
                  }}
                  className="mt-0.5 size-5 shrink-0 accent-purple-500"
                />
                <span className="break-words">{fragment}</span>
              </label>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        disabled={busy || selected.length === 0}
        onClick={() => {
          onSave(selected.map((i) => fragments[i]));
        }}
        className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-purple-500 px-4 font-medium text-white transition-colors hover:bg-purple-400 disabled:opacity-60"
      >
        {busy ? "Zapisuję…" : "Biorę te rzeczy"}
      </button>
    </section>
  );
}
