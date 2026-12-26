import { CalendarDays, Check, ChevronDown, CircleAlert, Undo2 } from "lucide-react";
import { useId, useReducer, useRef } from "react";

import { Button } from "@/components/ui/button";
import { LATER_NOTE } from "@/lib/dump-view";
import type { ItemStatus } from "@/lib/item-status";
import { useStage } from "@/lib/stage";
import { barLabel, initialTodayState, SAVE_ERROR, todayReducer } from "@/lib/today-undo";
import type { TodayItem } from "@/lib/today-plan";

// Lista „Dzisiaj” z odhaczaniem (S-04): pole przy każdej pozycji planu i terminu, pasek „Cofnij” dla ostatniej akcji.
// Zmiana jest optymistyczna i idzie tylko przez PATCH po kliknięciu (lekcja nr 1); kolejność kroków: src/lib/today-undo.ts.
// Bez liczników, streaków, pochwał i czerwieni (reguła 2). Zrobiony termin i zrobiona sprawa z „Później” zostają tu
// do przeładowania strony. „Później” (S-06) jest zwinięte i bez liczby spraw; <details> działa też przed hydratacją.
// Tytuł jest w karcie tylko raz, a pole bierze z niego nazwę przez aria-labelledby (smoke liczy tytuły w kartach).

type CardKind = "today-item" | "due-item" | "later-item";

const formatDue = (dueDate: string) =>
  new Date(`${dueDate}T12:00:00`).toLocaleDateString("pl-PL", {
    day: "numeric",
    month: "long",
    timeZone: "Europe/Warsaw",
  });

async function sendJson(url: string, body: unknown): Promise<{ ok: boolean }> {
  try {
    const response = await fetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return { ok: response.ok };
  } catch {
    return { ok: false };
  }
}

// Blok agendy: oś z numerem miejsca po lewej, blok z kolorową krawędzią, okrągłe pole wyboru po prawej.
// Kolory tylko z tokenów ról: aktywna `sky`, zrobiona `mint`, termin z „Później” `peach`; tekst bez przezroczystości.
// Na komputerze (lg, S-16) zamiast osi i krawędzi jest duży numer w karcie. Zrobiona karta ma tę samą wielkość,
// żeby kolejne pole nie uciekło spod kursora.
// Karta z „Później” (S-24) jest płaska: bez osi, krawędzi i cienia, żeby nie wyglądała na część planu.
// Eksport tylko dla strony stanów (src/pages/dev/dzisiaj-stany.astro), która renderuje kartę statycznie w stanie „w trakcie”.
export function ItemCard({
  item,
  testId,
  status,
  pending,
  slot,
  last,
  onToggle,
}: {
  item: TodayItem;
  testId: CardKind;
  status: ItemStatus;
  pending: boolean;
  slot: string;
  last: boolean;
  onToggle: (next: ItemStatus) => void;
}) {
  const titleId = `item-title-${item.id}`;
  const done = status === "done";
  const due = testId === "due-item";
  const later = testId === "later-item";
  const surface = done ? "bg-mint-surface" : due ? "bg-peach-surface" : later ? "bg-muted" : "bg-card";
  // Obramowanie zawsze 1 px (przezroczyste na kolorowym tle), więc stan „w trakcie” nie przesuwa układu.
  // W trakcie: przerywany obrys `border-input` (widać go też bez rozróżniania kolorów), tekst bez przygaszania.
  const outline = pending
    ? "border-dashed border-input"
    : done || due || later
      ? "border-transparent"
      : "border-border";
  const bar = done ? "bg-mint-ink" : due ? "bg-peach-ink" : "bg-sky-ink";
  const strike = done ? "line-through decoration-2 decoration-mint-ink/60" : "";
  return (
    <li className="flex gap-3" data-testid={testId} data-item-id={item.id} data-status={status}>
      {/* Oś dnia: numer miejsca i linia do następnego bloku; czytnik ekranu dostaje kolejność z <ol>. */}
      {later ? null : (
        <div aria-hidden="true" className="flex w-8 shrink-0 flex-col items-center pt-3 lg:hidden">
          <span className="text-muted-foreground text-xs font-bold">{slot}</span>
          {last ? null : <span className="bg-border mt-1 w-0.5 flex-1 rounded-full" />}
        </div>
      )}
      <div
        aria-busy={pending ? "true" : undefined}
        className={`relative mb-3 flex min-w-0 flex-1 items-start gap-3 overflow-hidden rounded-2xl border p-4 transition-colors duration-300 motion-reduce:transition-none lg:gap-5 lg:rounded-3xl lg:p-6 ${later ? "" : "pl-5 shadow-sm"} ${done ? "lg:shadow-none" : ""} ${surface} ${outline}`}
      >
        {later ? null : (
          <span aria-hidden="true" className={`absolute inset-y-3 left-0 w-1.5 rounded-r-full lg:hidden ${bar}`} />
        )}
        {testId === "today-item" ? (
          <span
            aria-hidden="true"
            className={`hidden w-9 shrink-0 text-5xl leading-none font-bold tracking-tighter lg:block ${done ? "text-mint-ink" : "text-sky-ink"}`}
          >
            {slot}
          </span>
        ) : null}
        <div className="min-w-0 flex-1 wrap-anywhere">
          <p
            id={titleId}
            className={`font-semibold lg:text-xl lg:tracking-tight lg:text-pretty 2xl:text-2xl ${done ? "lg:text-mint-ink lg:font-medium" : ""} ${strike}`}
          >
            {item.title}
          </p>
          <p className={`text-muted-foreground mt-1 text-sm lg:text-base ${done ? "lg:text-mint-ink" : ""} ${strike}`}>
            {item.next_action}
          </p>
          {/* W „Później” widać każdą datę (reguła 7), wyżej tylko twarde terminy. */}
          {item.due_date && (item.is_hard || later) ? (
            <p className="bg-peach-surface text-peach-ink ring-peach-ink/20 mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ring-1">
              <CalendarDays aria-hidden="true" className="size-3.5" />
              {item.is_hard ? "Termin" : "Data"}: {formatDue(item.due_date)}
            </p>
          ) : null}
        </div>
        {/* Cel dotyku 44 px: etykieta wokół natywnego pola (appearance-none), nazwa pola z tytułu karty;
            ptaszek to ikona nałożona przez peer-checked, więc klawiatura i semantyka zostają z <input>.
            Nieaktywne i niezaznaczone: tło muted (disabled:not-checked:), zaznaczone w trakcie zapisu zostaje miętowe. */}
        <label className="relative -my-2 -mr-2 flex size-11 shrink-0 cursor-pointer items-center justify-center lg:m-0">
          <input
            type="checkbox"
            aria-labelledby={titleId}
            checked={done}
            disabled={pending}
            onChange={(e) => {
              onToggle(e.target.checked ? "done" : "active");
            }}
            className={`peer border-input bg-card checked:border-mint-ink checked:bg-mint-ink disabled:not-checked:border-border focus-visible:outline-ring size-7 cursor-pointer appearance-none rounded-full border-2 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-wait lg:size-10 ${later ? "" : "disabled:not-checked:bg-muted"}`}
          />
          <Check
            aria-hidden="true"
            strokeWidth={3}
            className="text-mint-surface pointer-events-none absolute hidden size-4 peer-checked:block lg:size-5"
          />
        </label>
      </div>
    </li>
  );
}

export default function TodayList({
  items,
  dueItems,
  laterItems = [],
}: {
  items: TodayItem[];
  dueItems: TodayItem[];
  laterItems?: TodayItem[];
}) {
  const [state, dispatch] = useReducer(todayReducer, [...items, ...dueItems, ...laterItems], initialTodayState);

  // Pozycje z żądaniem w locie, ustawiane synchronicznie: `state.pending` jest migawką z renderu,
  // więc dwa dotknięcia przed ponownym renderem przeszłyby sprawdzenie i wysłały dwa PATCH (F2 z impl-review).
  const inFlight = useRef(new Set<string>());
  // Unikalne id nagłówka terminów: strona stanów renderuje dwie listy naraz (motyw jasny i ciemny).
  const dueHeadingId = useId();

  // `previousStatus` czytamy przed wysłaniem; pole i „Cofnij” są nieaktywne, dopóki żądanie nie wróci (F3).
  async function change(itemId: string, status: ItemStatus, undo: boolean) {
    const previousStatus = state.statuses[itemId];
    if (previousStatus === undefined || inFlight.current.has(itemId)) return;
    inFlight.current.add(itemId);
    dispatch({ type: "start", itemId, status, undo });
    try {
      const { ok } = await sendJson(`/api/items/${encodeURIComponent(itemId)}`, { status });
      dispatch({ type: "settle", itemId, ok, previousStatus, undo });
    } finally {
      inFlight.current.delete(itemId);
    }
  }

  const card = (item: TodayItem, testId: CardKind, index: number, count: number) => (
    <ItemCard
      key={item.id}
      item={item}
      testId={testId}
      slot={testId === "today-item" ? String(index + 1) : "•"}
      last={index === count - 1}
      status={state.statuses[item.id] ?? item.status}
      pending={state.pending[item.id] === true}
      onToggle={(next) => void change(item.id, next, false)}
    />
  );

  // Etap „done” dopiero, gdy zrobiony jest cały plan i wszystko z terminem na dziś; „Później” się nie liczy.
  const root = useRef<HTMLDivElement>(null);
  const allDone =
    items.length > 0 && [...items, ...dueItems].every((item) => (state.statuses[item.id] ?? item.status) === "done");
  useStage(root, allDone ? "done" : "start");

  const last = state.last;
  const barText = state.message || (last ? barLabel(last) : "");

  return (
    <div ref={root}>
      {items.length > 0 ? <ol>{items.map((item, index) => card(item, "today-item", index, items.length))}</ol> : null}
      {dueItems.length > 0 ? (
        <section className="mt-6 lg:first:mt-0" aria-labelledby={dueHeadingId}>
          <h2 id={dueHeadingId} className="flex items-center gap-2 text-base font-semibold">
            <CalendarDays aria-hidden="true" className="text-peach-ink size-5" />Z terminem na dziś
          </h2>
          <ol className="mt-3">{dueItems.map((item, index) => card(item, "due-item", index, dueItems.length))}</ol>
        </section>
      ) : null}
      {laterItems.length > 0 ? (
        <details className="group mt-6 lg:mt-3 lg:first:mt-0" data-testid="later-section">
          <summary className="bg-muted focus-visible:outline-ring flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 py-3 group-open:bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 lg:min-h-14 lg:px-6">
            {/* <div>, nie <hgroup>: z nim Chrome nie nadaje temu przyciskowi nazwy dla czytnika ekranu. */}
            <div className="min-w-0">
              <h2 className="text-base font-semibold">Później</h2>
              <p className="text-muted-foreground text-sm">{LATER_NOTE}</p>
            </div>
            <ChevronDown
              aria-hidden="true"
              className="text-muted-foreground size-5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"
            />
          </summary>
          <ul className="mt-3">
            {laterItems.map((item, index) => card(item, "later-item", index, laterItems.length))}
          </ul>
        </details>
      ) : null}
      <ActionBar
        text={barText}
        error={state.message === SAVE_ERROR}
        undo={
          last
            ? {
                disabled: state.pending[last.itemId] === true,
                onClick: () => void change(last.itemId, last.previousStatus, true),
              }
            : null
        }
      />
    </div>
  );
}

// Pasek ostatniej akcji: region statusu jest zawsze w DOM, żeby czytnik ekranu ogłosił zmianę.
// Pigułka nad dolną nawigacją (bottom-safe-24) pojawia się tylko z tekstem; pusty region nie zajmuje miejsca.
// Błąd zapisu odróżnia ikona CircleAlert (nie sam kolor); tekst zostaje w `text-foreground`, bez czerwieni (reguła 2).
// Eksport tylko dla strony stanów (src/pages/dev/dzisiaj-stany.astro), która pokazuje pasek z błędem statycznie.
export function ActionBar({
  text,
  error,
  undo,
}: {
  text: string;
  error: boolean;
  undo: { disabled: boolean; onClick?: () => void } | null;
}) {
  return (
    <div
      className={`bottom-safe-24 lg:bottom-safe-4 sticky z-10 mt-6 flex items-center justify-between gap-3 ${
        text ? "border-border bg-popover min-h-11 rounded-full border py-1.5 pr-1.5 pl-5 shadow-lg" : ""
      }`}
    >
      <p role="status" aria-live="polite" className="text-foreground flex items-center gap-2 text-sm font-medium">
        {text ? (
          error ? (
            <CircleAlert aria-hidden="true" className="text-warning size-4 shrink-0" />
          ) : (
            <Check aria-hidden="true" strokeWidth={3} className="text-success size-4 shrink-0" />
          )
        ) : null}
        {text}
      </p>
      {undo ? (
        <Button type="button" variant="outline" disabled={undo.disabled} onClick={undo.onClick}>
          <Undo2 aria-hidden="true" />
          Cofnij
        </Button>
      ) : null}
    </div>
  );
}
