import { Check, CircleAlert } from "lucide-react";
import { useId, useRef, useState } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import { MAX_TODAY } from "@/lib/proposal";
import { toggleSelection } from "@/lib/today-continue";
import type { TodayItem } from "@/lib/today-plan";
import { SAVE_ERROR } from "@/lib/today-undo";

// Karta „Z wczoraj możesz kontynuować” (S-05, FR-012) na pustym /dzisiaj: wybór do 3 pozycji z ostatniego planu
// i jedna akcja. Domyślnie nic nie jest zaznaczone (reguła 3: AI ani aplikacja nie decydują za człowieka).
// Bez liczb („2 z 3”), bez dat zaległości i bez czerwieni (reguła 2). Zapis tylko po kliknięciu (lekcja nr 1).
// Tylko tokeny; nic przyklejonego do krawędzi.

/** Widok bez stanu; eksport dla strony stanów (src/pages/dev/dzisiaj-stany.astro). */
export function ContinueCardView({
  candidates,
  selected,
  pending,
  error,
  onToggle,
  onTake,
}: {
  candidates: TodayItem[];
  selected: string[];
  pending: boolean;
  error: string;
  onToggle?: (id: string) => void;
  onTake?: () => void;
}) {
  // Unikalne id: strona stanów renderuje kilka kart naraz (oba motywy).
  const baseId = useId();
  const headingId = `${baseId}-heading`;
  const atLimit = selected.length >= MAX_TODAY;
  return (
    <section
      data-testid="continuation-card"
      aria-labelledby={headingId}
      className="bg-sky-surface flex flex-col gap-4 rounded-2xl p-6 lg:bg-transparent lg:p-0"
    >
      <h2 id={headingId} className="text-sky-ink font-semibold lg:text-xl">
        Z wczoraj możesz kontynuować
      </h2>
      <ul className="flex flex-col gap-3">
        {candidates.map((item) => {
          const titleId = `${baseId}-title-${item.id}`;
          const checked = selected.includes(item.id);
          return (
            <li
              key={item.id}
              data-testid="continuation-item"
              data-item-id={item.id}
              className="bg-card border-border flex items-start gap-3 rounded-2xl border p-4 shadow-sm lg:rounded-3xl lg:p-6"
            >
              <div className="min-w-0 flex-1 wrap-anywhere">
                <p id={titleId} className="font-semibold lg:text-xl lg:tracking-tight lg:text-pretty 2xl:text-2xl">
                  {item.title}
                </p>
                <p className="text-muted-foreground mt-1 text-sm lg:text-base">{item.next_action}</p>
              </div>
              {/* Cel dotyku 44 px i te same klasy pola co w ItemCard (TodayList.tsx); nazwa z tytułu karty. */}
              <label className="relative -my-2 -mr-2 flex size-11 shrink-0 cursor-pointer items-center justify-center lg:m-0">
                <input
                  type="checkbox"
                  aria-labelledby={titleId}
                  checked={checked}
                  disabled={pending || (atLimit && !checked)}
                  onChange={() => onToggle?.(item.id)}
                  className={`peer border-input bg-card checked:border-mint-ink checked:bg-mint-ink disabled:not-checked:border-border disabled:not-checked:bg-muted focus-visible:outline-ring size-7 cursor-pointer appearance-none rounded-full border-2 focus-visible:outline-2 focus-visible:outline-offset-2 lg:size-10 ${pending ? "disabled:cursor-wait" : "disabled:cursor-not-allowed"}`}
                />
                <Check
                  aria-hidden="true"
                  strokeWidth={3}
                  className="text-mint-surface pointer-events-none absolute hidden size-4 peer-checked:block lg:size-5"
                />
              </label>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          disabled={selected.length === 0 || pending}
          aria-busy={pending ? "true" : undefined}
          onClick={onTake}
        >
          Weź na dziś
        </Button>
        <a href="/" className={buttonVariants({ variant: "outline" })}>
          Wpisz, co masz w głowie
        </a>
      </div>
      {/* Region statusu zawsze w DOM, żeby czytnik ekranu ogłosił błąd; ikona zamiast koloru (wzorzec ActionBar). */}
      <p role="status" aria-live="polite" className="text-foreground flex items-center gap-2 text-sm font-medium">
        {error ? <CircleAlert aria-hidden="true" className="text-warning size-4 shrink-0" /> : null}
        {error}
      </p>
    </section>
  );
}

async function postTake(itemIds: string[]): Promise<{ ok: boolean; redirect?: string; error?: string }> {
  try {
    const response = await fetch("/api/items/take", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemIds }),
    });
    const body = (await response.json().catch(() => ({}))) as { redirect?: unknown; error?: unknown };
    return {
      ok: response.ok,
      redirect: typeof body.redirect === "string" ? body.redirect : undefined,
      error: typeof body.error === "string" ? body.error : undefined,
    };
  } catch {
    return { ok: false };
  }
}

/** Wyspa: trzyma wybór, wysyła POST /api/items/take i po sukcesie przeładowuje /dzisiaj. */
export default function ContinueCard({ candidates }: { candidates: TodayItem[] }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  // Synchronicznie: dwa szybkie kliknięcia przed renderem nie wyślą dwóch żądań (jak inFlight w TodayList).
  const inFlight = useRef(false);

  async function take() {
    if (inFlight.current || selected.length === 0) return;
    inFlight.current = true;
    setPending(true);
    setError("");
    const result = await postTake(selected);
    if (result.ok && result.redirect) {
      // Strona zostaje w trakcie do przeładowania; nie zwalniamy blokady.
      window.location.assign(result.redirect);
      return;
    }
    inFlight.current = false;
    setPending(false);
    setError(result.error ?? SAVE_ERROR);
  }

  return (
    <ContinueCardView
      candidates={candidates}
      selected={selected}
      pending={pending}
      error={error}
      onToggle={(id) => {
        setSelected((current) => toggleSelection(current, id));
      }}
      onTake={() => void take()}
    />
  );
}
