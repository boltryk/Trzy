import { Check, CircleAlert } from "lucide-react";
import { type SubmitEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { LATEST_DAY_START } from "@/lib/day";

// „O której zaczyna się Twój dzień?” (B3). Zapis dopiero przyciskiem, a nie przy każdej zmianie listy: strzałki
// na klawiaturze przechodzą przez kolejne godziny, a przejście przez 0:00 nocą zaczęłoby nowy dzień.

const FALLBACK_ERROR = "Coś poszło nie tak. Spróbuj jeszcze raz.";
const HOURS = Array.from({ length: LATEST_DAY_START + 1 }, (_, hour) => hour);

type Result = { kind: "saved"; text: string } | { kind: "error"; text: string } | null;

export default function DayStartForm({ dayStart }: { dayStart: number }) {
  const [hour, setHour] = useState(dayStart);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);

  async function save(event: SubmitEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setResult(null);
    try {
      const response = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dayStart: hour }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: unknown; newDay?: unknown };
      if (!response.ok) {
        setResult({ kind: "error", text: typeof data.error === "string" ? data.error : FALLBACK_ERROR });
      } else {
        const saved = `Zapisano. Twój dzień zaczyna się o ${String(hour)}:00.`;
        setResult({
          kind: "saved",
          text: data.newDay === true ? `${saved} Nowy dzień już trwa, możesz ułożyć nowy plan.` : saved,
        });
      }
    } catch {
      setResult({ kind: "error", text: FALLBACK_ERROR });
    }
    setBusy(false);
  }

  return (
    <form onSubmit={(event) => void save(event)} className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">
        <label htmlFor="day-start">O której zaczyna się Twój dzień?</label>
      </h2>
      <p id="day-start-hint" className="text-muted-foreground text-sm">
        Do tej godziny trwa jeszcze poprzedni dzień i jego plan. Potem zaczyna się nowy, a niezrobione sprawy czekają w
        „Później”. Najlepsza jest pora, o której zwykle śpisz.
      </p>
      <NativeSelect
        id="day-start"
        name="dayStart"
        aria-describedby="day-start-hint"
        value={hour}
        onChange={(event) => {
          setHour(Number(event.target.value));
          setResult(null);
        }}
      >
        {HOURS.map((value) => (
          <NativeSelectOption key={value} value={value}>
            {value}:00
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {/* aria-disabled zamiast disabled: wyłączony przycisk traci fokus, a z nim miejsce na stronie. */}
      <Button type="submit" aria-disabled={busy} className="w-full">
        {busy ? "Zapisuję…" : "Zapisz godzinę"}
      </Button>
      <p
        role="status"
        aria-live="polite"
        className={`flex items-start gap-2 text-sm ${result?.kind === "error" ? "text-warning" : "text-foreground"}`}
      >
        {result?.kind === "error" ? <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" /> : null}
        {result?.kind === "saved" ? <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0" /> : null}
        {result?.text}
      </p>
    </form>
  );
}
