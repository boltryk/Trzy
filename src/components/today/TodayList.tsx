import { ArrowDown, ArrowUp, CalendarDays, Check, ChevronDown, CircleAlert, Undo2 } from "lucide-react";
import { type Ref, useEffect, useId, useReducer, useRef, useState } from "react";

import AdjustDialog from "@/components/dump/AdjustDialog";
import { Button } from "@/components/ui/button";
import { isUrgent } from "@/lib/adjust-proposal";
import { LATER_NOTE } from "@/lib/dump-view";
import type { ItemStatus } from "@/lib/item-status";
import { useStage } from "@/lib/stage";
import {
  type Move,
  type MoveTrace,
  saveTrace,
  swapItem,
  takeTrace,
  traceText,
  withItem,
  withoutItem,
} from "@/lib/today-move";
import { barLabel, initialTodayState, SAVE_ERROR, todayReducer } from "@/lib/today-undo";
import type { TodayItem } from "@/lib/today-plan";

// Lista „Dzisiaj” z odhaczaniem (S-04): pole przy każdej pozycji planu i terminu, pasek „Cofnij” dla ostatniej akcji.
// Zmiana jest optymistyczna i idzie tylko przez PATCH po kliknięciu (lekcja nr 1); kolejność kroków: src/lib/today-undo.ts.
// Bez liczników, streaków, pochwał i czerwieni (reguła 2). Zrobiony termin i zrobiona sprawa z „Później” zostają tu
// do przeładowania strony. „Później” (S-06) jest zwinięte i bez liczby spraw; <details> działa też przed hydratacją.
// „Na później” i „Na dziś” (S-12, src/lib/today-move.ts): zapis od razu po kliknięciu, potem strona wczytuje się od nowa,
// a pasek pokazuje, co się stało, z „Cofnij”. Pełny plan pyta o zamianę, a termin na dziś o potwierdzenie (reguły 1 i 7).
// Tytuł jest w karcie tylko raz, a pole bierze z niego nazwę przez aria-labelledby (smoke liczy tytuły w kartach).

type CardKind = "today-item" | "due-item" | "later-item";

const formatDue = (dueDate: string) =>
  new Date(`${dueDate}T12:00:00`).toLocaleDateString("pl-PL", {
    day: "numeric",
    month: "long",
    timeZone: "Europe/Warsaw",
  });

/** Otwarte pytanie: którą sprawę zamienić albo czy odłożyć termin na dziś (`swapFor`: w ramach zamiany). */
type Question =
  { kind: "swap"; incoming: TodayItem } | { kind: "deadline"; item: TodayItem; swapFor: TodayItem | null };

async function sendJson(
  method: "PATCH" | "POST",
  url: string,
  body: unknown,
): Promise<{ ok: boolean; code?: unknown }> {
  try {
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) return { ok: true };
    const data = (await response.json().catch(() => ({}))) as { code?: unknown };
    return { ok: false, code: data.code };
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
  locked = false,
  frozen = false,
  onToggle,
  onMove,
}: {
  item: TodayItem;
  testId: CardKind;
  status: ItemStatus;
  pending: boolean;
  slot: string;
  last: boolean;
  /** Trwa inny zapis na stronie: przyciski przenoszenia czekają, żeby plan na ekranie był tym w bazie. */
  locked?: boolean;
  /** Trwa przenoszenie: strona zaraz wczyta się od nowa, więc odhaczenie by przepadło. */
  frozen?: boolean;
  onToggle: (next: ItemStatus) => void;
  onMove?: () => void;
}) {
  const titleId = `item-title-${item.id}`;
  const moveId = `item-move-${item.id}`;
  const MoveIcon = testId === "today-item" ? ArrowDown : ArrowUp;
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
        <div className="min-w-0 flex-1 wrap-anywhere lg:flex lg:items-start lg:justify-between lg:gap-5">
          <div className="min-w-0">
            <p
              id={titleId}
              className={`font-semibold lg:text-xl lg:tracking-tight lg:text-pretty 2xl:text-2xl ${done ? "lg:text-mint-ink lg:font-medium" : ""} ${strike}`}
            >
              {item.title}
            </p>
            <p
              className={`text-muted-foreground mt-1 text-sm lg:text-base ${done ? "lg:text-mint-ink" : ""} ${strike}`}
            >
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
          {/* Zrobionej nie ma po co przenosić. Odhaczona przed chwilą zostawia puste miejsce, żeby kolejne pole
              nie uciekło spod palca; po wczytaniu strony karta jest już krótsza. Nazwa: przycisk i tytuł karty. */}
          {onMove && (item.status === "active" || !done) ? (
            <Button
              id={moveId}
              type="button"
              variant="ghost"
              disabled={pending || locked}
              onClick={onMove}
              aria-labelledby={`${moveId} ${titleId}`}
              className={`text-muted-foreground mt-1 -mb-2 -ml-3 scroll-mb-28 lg:m-0 lg:shrink-0 ${done ? "invisible" : ""}`}
            >
              <MoveIcon aria-hidden="true" />
              {testId === "today-item" ? "Na później" : "Na dziś"}
            </Button>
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
            disabled={pending || frozen}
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
  day,
}: {
  items: TodayItem[];
  dueItems: TodayItem[];
  laterItems?: TodayItem[];
  /** Dzień, z którego jest ten plan: decyduje, czy odłożenie terminu wymaga potwierdzenia. */
  day: string;
}) {
  const [state, dispatch] = useReducer(todayReducer, [...items, ...dueItems, ...laterItems], initialTodayState);

  // Pozycje z żądaniem w locie, ustawiane synchronicznie: `state.pending` jest migawką z renderu,
  // więc dwa dotknięcia przed ponownym renderem przeszłyby sprawdzenie i wysłały dwa PATCH (F2 z impl-review).
  const inFlight = useRef(new Set<string>());
  // Unikalne id nagłówka terminów: strona stanów renderuje dwie listy naraz (motyw jasny i ciemny).
  const dueHeadingId = useId();

  // Ruch między „Dzisiaj” a resztą strony: id sprawy z zapisem w locie, pytanie i ślad po poprzednim ruchu.
  const [moving, setMoving] = useState<string | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [trace, setTrace] = useState<MoveTrace | null>(null);
  const [moveError, setMoveError] = useState(false);
  const laterSection = useRef<HTMLDetailsElement>(null);
  const barStatus = useRef<HTMLParagraphElement>(null);

  // Po ruchu strona wczytała się od nowa: wraca pasek, otwarte „Później” i miejsce, w którym był użytkownik.
  /* eslint-disable react-hooks/set-state-in-effect -- odczyt sessionStorage możliwy dopiero po zamontowaniu */
  useEffect(() => {
    let found: MoveTrace | null = null;
    try {
      found = takeTrace(window.sessionStorage, Date.now());
    } catch {
      // Zablokowany magazyn: brak śladu.
    }
    if (!found) return;
    if (found.laterOpen && laterSection.current) laterSection.current.open = true;
    window.scrollTo({ top: found.scrollY });
    setTrace(found);
    // Fokus przepadł razem z przyciskiem: przenosimy go na pasek, z którego następny krok to „Cofnij”.
    barStatus.current?.focus({ preventScroll: true });
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  const statusOf = (item: TodayItem) => state.statuses[item.id] ?? item.status;
  const plan = items.map((item) => ({ id: item.id, status: statusOf(item) }));
  const locked = moving !== null || Object.keys(state.pending).length > 0;

  async function move(kind: "today" | "later" | "undone", itemId: string, next: Move, confirmed: string[] = []) {
    if (inFlight.current.size > 0) return;
    inFlight.current.add(itemId);
    setQuestion(null);
    setMoveError(false);
    setMoving(itemId);
    const seen = plan.map((row) => row.id);
    const { ok, code } = await sendJson("POST", "/api/items/move", {
      seen,
      done: plan.filter((row) => row.status === "done").map((row) => row.id),
      plan: next.plan,
      confirmed,
    });
    // Inny plan albo sprawa usunięta gdzie indziej: ponowienie nic nie da, więc pokazujemy aktualny stan.
    const stale = code === "plan_changed" || code === "not_found";
    if (!ok && !stale) {
      inFlight.current.delete(itemId);
      setMoving(null);
      // Nieudane „Cofnij” zostawia przycisk, żeby dało się spróbować jeszcze raz.
      if (kind !== "undone") setTrace(null);
      setMoveError(true);
      // Przycisk, z którego przyszło kliknięcie, był nieaktywny podczas zapisu i stracił fokus.
      barStatus.current?.focus({ preventScroll: true });
      return;
    }
    // Blokada zostaje do wczytania strony: do tego czasu ekran pokazuje poprzedni plan.
    const after: Omit<MoveTrace, "at"> = {
      kind: ok ? kind : "changed",
      itemId,
      madeRoom: next.madeRoom,
      undo: ok && kind !== "undone" ? seen : null,
      laterOpen: laterSection.current?.open ?? false,
      scrollY: window.scrollY,
    };
    try {
      saveTrace(window.sessionStorage, after);
    } catch {
      // Zablokowany magazyn: bez paska, sam ruch jest zapisany.
    }
    window.location.reload();
  }

  function putLater(item: TodayItem) {
    if (isUrgent(item, day)) setQuestion({ kind: "deadline", item, swapFor: null });
    else void move("later", item.id, withoutItem(plan, item.id));
  }

  function putToday(item: TodayItem) {
    const next = withItem(plan, item.id);
    if (next) void move("today", item.id, next);
    else setQuestion({ kind: "swap", incoming: item });
  }

  function chooseSwap(outgoing: TodayItem, incoming: TodayItem) {
    if (isUrgent(outgoing, day)) setQuestion({ kind: "deadline", item: outgoing, swapFor: incoming });
    else void move("today", incoming.id, swapItem(plan, outgoing.id, incoming.id));
  }

  function confirmDeadline({ item, swapFor }: Extract<Question, { kind: "deadline" }>) {
    if (swapFor) void move("today", swapFor.id, swapItem(plan, item.id, swapFor.id), [item.id]);
    else void move("later", item.id, withoutItem(plan, item.id), [item.id]);
  }

  /** „Cofnij” wraca do planu sprzed ruchu; to też wybór użytkownika, więc terminy nie pytają drugi raz. */
  function undoMove({ itemId, undo }: MoveTrace) {
    if (undo)
      void move(
        "undone",
        itemId,
        { plan: undo, madeRoom: false },
        plan.map((row) => row.id),
      );
  }

  // `previousStatus` czytamy przed wysłaniem; pole i „Cofnij” są nieaktywne, dopóki żądanie nie wróci (F3).
  async function change(itemId: string, status: ItemStatus, undo: boolean) {
    const previousStatus = state.statuses[itemId];
    if (previousStatus === undefined || moving !== null || inFlight.current.has(itemId)) return;
    inFlight.current.add(itemId);
    // Nowa akcja przejmuje pasek po ruchu, tak jak po poprzednim odhaczeniu.
    setTrace(null);
    setMoveError(false);
    dispatch({ type: "start", itemId, status, undo });
    try {
      const { ok } = await sendJson("PATCH", `/api/items/${encodeURIComponent(itemId)}`, { status });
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
      pending={state.pending[item.id] === true || moving === item.id}
      locked={locked}
      frozen={moving !== null}
      onToggle={(next) => void change(item.id, next, false)}
      onMove={() => {
        if (testId === "today-item") putLater(item);
        else putToday(item);
      }}
    />
  );

  // Etap „done” dopiero, gdy zrobiony jest cały plan i wszystko z terminem na dziś; „Później” się nie liczy.
  const root = useRef<HTMLDivElement>(null);
  const allDone = items.length > 0 && [...items, ...dueItems].every((item) => statusOf(item) === "done");
  useStage(root, allDone ? "done" : "start");

  const last = state.last;
  const error = moveError ? SAVE_ERROR : state.message;
  const isDue = trace !== null && dueItems.some((item) => item.id === trace.itemId);
  const barText = error || (trace ? traceText(trace, isDue) : last ? barLabel(last) : "");
  // „Cofnij” dotyczy tego, o czym mówi pasek: ostatniego ruchu albo ostatniego odhaczenia.
  // Po nieudanym ruchu nie ma „Cofnij” z wcześniejszego odhaczenia: wyglądałoby, że dotyczy tego ruchu.
  const canUndo = trace ? trace.undo !== null : last !== null && !moveError;
  const undoBusy = trace ? locked : moving !== null || (last !== null && state.pending[last.itemId] === true);
  const undoLast = () => {
    if (trace) undoMove(trace);
    else if (last) void change(last.itemId, last.previousStatus, true);
  };

  const closeQuestion = () => {
    setQuestion(null);
  };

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
        <details ref={laterSection} className="group mt-6 lg:mt-3 lg:first:mt-0" data-testid="later-section">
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
        error={error !== "" || trace?.kind === "changed"}
        undo={canUndo ? { disabled: undoBusy, onClick: undoLast } : null}
        statusRef={barStatus}
      />
      {question?.kind === "swap" ? (
        <AdjustDialog
          key="swap"
          title="Którą sprawę odłożyć?"
          actions={items.map((item) => ({
            label: item.title,
            onClick: () => {
              chooseSwap(item, question.incoming);
            },
          }))}
          cancelLabel="Wróć"
          onCancel={closeQuestion}
        >
          Na dziś są już trzy. Wybierz, która zrobi miejsce dla „{question.incoming.title}”.
        </AdjustDialog>
      ) : null}
      {question?.kind === "deadline" ? (
        <AdjustDialog
          key={`deadline-${question.item.id}`}
          title="Odłożyć mimo terminu?"
          primary={{
            label: "Odłóż",
            onClick: () => {
              confirmDeadline(question);
            },
          }}
          cancelLabel={question.swapFor ? "Wróć" : "Zostaw na dziś"}
          onCancel={closeQuestion}
        >
          „{question.item.title}” ma termin {formatDue(question.item.due_date ?? "")}. Znajdziesz ją pod planem, w „Z
          terminem na dziś”.
        </AdjustDialog>
      ) : null}
    </div>
  );
}

// Pasek ostatniej akcji: region statusu jest zawsze w DOM, żeby czytnik ekranu ogłosił zmianę.
// Pigułka nad dolną nawigacją (bottom-safe-24) pojawia się tylko z tekstem; pusty region nie zajmuje miejsca.
// Błąd zapisu i plan zmieniony gdzie indziej odróżnia ikona CircleAlert (nie sam kolor); tekst zostaje w `text-foreground`, bez czerwieni (reguła 2).
// Eksport tylko dla strony stanów (src/pages/dev/dzisiaj-stany.astro), która pokazuje pasek z błędem statycznie.
export function ActionBar({
  text,
  error,
  undo,
  statusRef,
}: {
  text: string;
  error: boolean;
  undo: { disabled: boolean; onClick?: () => void } | null;
  statusRef?: Ref<HTMLParagraphElement>;
}) {
  return (
    <div
      className={`bottom-safe-24 lg:bottom-safe-4 sticky z-10 mt-6 flex items-center justify-between gap-3 ${
        text ? "border-border bg-popover min-h-11 rounded-full border py-1.5 pr-1.5 pl-5 shadow-lg" : ""
      }`}
    >
      <p
        ref={statusRef}
        tabIndex={-1}
        role="status"
        aria-live="polite"
        className="text-foreground flex items-center gap-2 text-sm font-medium focus:outline-none"
      >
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
