import { useReducer, useRef } from "react";

import { barLabel, initialTodayState, todayReducer, type ItemStatus } from "@/lib/today-undo";
import type { TodayItem } from "@/lib/today-plan";

// Lista „Dzisiaj” z odhaczaniem (S-04): pole przy każdej pozycji planu i terminu, pasek „Cofnij” dla ostatniej akcji.
// Zmiana jest optymistyczna i idzie tylko przez PATCH po kliknięciu (lekcja nr 1); kolejność kroków: src/lib/today-undo.ts.
// Bez liczników, streaków, pochwał i czerwieni (reguła 2). Zrobiony termin zostaje tu do przeładowania strony.
// Tytuł jest w karcie tylko raz, a pole bierze z niego nazwę przez aria-labelledby (smoke liczy tytuły w kartach).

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

function ItemCard({
  item,
  testId,
  status,
  pending,
  onToggle,
}: {
  item: TodayItem;
  testId: "today-item" | "due-item";
  status: ItemStatus;
  pending: boolean;
  onToggle: (next: ItemStatus) => void;
}) {
  const titleId = `item-title-${item.id}`;
  const done = status === "done";
  return (
    <li
      className="flex items-start gap-2 rounded-xl border border-white/10 bg-white/5 p-4"
      data-testid={testId}
      data-item-id={item.id}
      data-status={status}
    >
      {/* Cel dotyku 44 px: etykieta wokół pola, nazwa pola z tytułu karty. */}
      <label className="-my-2 -ml-2 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center">
        <input
          type="checkbox"
          aria-labelledby={titleId}
          checked={done}
          disabled={pending}
          onChange={(e) => {
            onToggle(e.target.checked ? "done" : "active");
          }}
          className="h-5 w-5 cursor-pointer accent-purple-500 disabled:cursor-wait"
        />
      </label>
      <div
        className={`min-w-0 flex-1 transition-opacity duration-300 motion-reduce:animate-none motion-reduce:transition-none ${
          done ? "opacity-60" : ""
        }`}
      >
        <p id={titleId} className={`font-medium ${done ? "line-through decoration-blue-100/70" : ""}`}>
          {item.title}
        </p>
        <p className={`mt-1 text-sm text-blue-100 ${done ? "line-through decoration-blue-100/50" : ""}`}>
          {item.next_action}
        </p>
        {item.is_hard && item.due_date ? (
          <p className="mt-2 inline-block rounded-md bg-white/10 px-2 py-0.5 text-xs text-blue-100">
            Termin: {formatDue(item.due_date)}
          </p>
        ) : null}
      </div>
    </li>
  );
}

export default function TodayList({ items, dueItems }: { items: TodayItem[]; dueItems: TodayItem[] }) {
  const [state, dispatch] = useReducer(todayReducer, [...items, ...dueItems], initialTodayState);

  // Pozycje z żądaniem w locie, ustawiane synchronicznie: `state.pending` jest migawką z renderu,
  // więc dwa dotknięcia przed ponownym renderem przeszłyby sprawdzenie i wysłały dwa PATCH (F2 z impl-review).
  const inFlight = useRef(new Set<string>());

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

  const card = (item: TodayItem, testId: "today-item" | "due-item") => (
    <ItemCard
      key={item.id}
      item={item}
      testId={testId}
      status={state.statuses[item.id] ?? item.status}
      pending={state.pending[item.id] === true}
      onToggle={(next) => void change(item.id, next, false)}
    />
  );

  const last = state.last;
  const barText = state.message || (last ? barLabel(last) : "");

  return (
    <>
      {items.length > 0 ? (
        <ul className="flex flex-col gap-3">{items.map((item) => card(item, "today-item"))}</ul>
      ) : null}
      {dueItems.length > 0 ? (
        <section className="mt-8 flex flex-col gap-3" aria-labelledby="due-heading">
          <h2 id="due-heading" className="text-lg font-semibold">
            Z terminem na dziś
          </h2>
          <ul className="flex flex-col gap-3">{dueItems.map((item) => card(item, "due-item"))}</ul>
        </section>
      ) : null}
      {/* Pasek ostatniej akcji: region statusu jest zawsze w DOM, żeby czytnik ekranu ogłosił zmianę. */}
      <div
        className={`sticky bottom-4 mt-6 flex min-h-11 items-center justify-between gap-3 rounded-xl px-4 ${
          barText ? "border border-white/10 bg-slate-900/90" : ""
        }`}
      >
        <p role="status" aria-live="polite" className="text-sm text-blue-100">
          {barText}
        </p>
        {last ? (
          <button
            type="button"
            disabled={state.pending[last.itemId] === true}
            onClick={() => void change(last.itemId, last.previousStatus, true)}
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-white/20 px-4 font-medium text-white transition-colors hover:bg-white/10 disabled:opacity-60"
          >
            Cofnij
          </button>
        ) : null}
      </div>
    </>
  );
}
