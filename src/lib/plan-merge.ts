import { isUrgent } from "./adjust-proposal";
// Limit 3 z fragments.ts, a nie z proposal.ts: tamten plik wciągnąłby zod do paczki przeglądarki.
import { MAX_MANUAL } from "./fragments";
import type { ItemStatus } from "./item-status";
import type { PlanDraftItem } from "./proposal";

// Dokładanie do planu (S-12, FR-021): propozycja z nowego zrzutu i plan, który już jest, na jednej liście.
// Czyste funkcje dla ekranu (DumpFlow). Serwer i tak sprawdza limit, terminy i to, czy plan się nie zmienił.
//
// W `today` są tylko sprawy do zrobienia: te z planu (`plan_id`) i nowe. Zrobione stoją z boku i wypełniają wolne
// miejsca, więc nowa sprawa sama zabiera miejsce zrobionej, a po jej odłożeniu zrobiona wraca (decyzja autora 26.12).

/** Sprawa z zapisanego planu dnia: tyle, ile trzeba ekranowi „Wpisz”. */
export interface PlannedItem {
  id: string;
  title: string;
  next_action: string;
  is_hard: boolean;
  due_date: string | null;
  status: ItemStatus;
}

/**
 * Sprawa na ekranie propozycji; `plan_id` mają te, które już są w planie (ich `source_text` jest pusty).
 * `waiting`: miała być na dziś i jest w „Później” tylko z braku miejsca, a nie z wyboru użytkownika.
 */
export type DayItem = PlanDraftItem & { plan_id?: string; waiting?: boolean };

export interface DayProposal {
  today: DayItem[];
  later: DayItem[];
}

/** Wiersz „Dzisiaj” w propozycji: sprawa do zrobienia albo zrobiona z planu. */
export type DayRow = { done: false; item: DayItem } | { done: true; item: PlannedItem };

const toDayItem = ({ id, status: _status, ...item }: PlannedItem): DayItem => ({
  ...item,
  source_text: "",
  bucket: "today",
  plan_id: id,
});

const isNew = (item: DayItem) => item.plan_id === undefined;

/** Czy jest co dołożyć do planu. */
export const hasNew = ({ today, later }: DayProposal) => [...today, ...later].some(isNew);

/** Klucz listy na ekranie: sprawa z planu ma id, nowa ma cytat ze zrzutu. */
export const rowKey = (item: DayItem) => item.plan_id ?? item.source_text + item.title;

/** Ten sam tytuł bez względu na wielkość liter. */
export const titleKey = (title: string) => title.trim().toLowerCase();

const sameThing = (item: { title: string; due_date: string | null }) =>
  `${titleKey(item.title)}|${item.due_date ?? ""}`;

/**
 * Nowe sprawy dołączają za tymi z planu, które są jeszcze do zrobienia. Gdy nie ma miejsca dla wszystkich,
 * pierwszeństwo mają terminy na dziś (reguła 1), a reszta czeka na początku „Później” (`waiting`).
 * Sprawa wpisana drugi raz (ten sam tytuł i data), którą plan już ma do zrobienia, jest tylko w planie.
 * `putOff`: sprawy z planu, które użytkownik już tu odłożył; zostają odłożone.
 */
export function mergeIntoPlan(
  plan: PlannedItem[],
  proposal: DayProposal,
  day: string,
  putOff = new Map<string, DayItem>(),
): DayProposal {
  const active = plan.filter((item) => item.status === "active").map(toDayItem);
  const planned = new Set(active.map(sameThing));
  const isKnown = (item: DayItem) => planned.has(sameThing(item));
  const current = active.filter((item) => !putOff.has(item.plan_id ?? ""));
  const next = {
    today: proposal.today.filter((item) => !isKnown(item)),
    later: proposal.later.filter((item) => !isKnown(item)),
  };
  const free = Math.max(0, MAX_MANUAL - current.length);
  const urgentFirst = [
    ...next.today.filter((item) => isUrgent(item, day)),
    ...next.today.filter((item) => !isUrgent(item, day)),
  ];
  const chosen = new Set(urgentFirst.slice(0, free));
  return {
    today: [...current, ...next.today.filter((item) => chosen.has(item)).map(asChosen)],
    later: [
      ...next.today
        .filter((item) => !chosen.has(item))
        .map((item): DayItem => ({ ...item, bucket: "later", waiting: true })),
      ...active.flatMap((item): DayItem[] => {
        const own = putOff.get(item.plan_id ?? "");
        if (!own) return [];
        return [{ ...item, bucket: "later", ...(own.later_confirmed ? { later_confirmed: true } : {}) }];
      }),
      ...next.later,
    ],
  };
}

function asChosen(item: DayItem): DayItem {
  const { waiting: _waiting, ...rest } = item;
  return { ...rest, bucket: "today" };
}

/** Nowe sprawy, które miały być na dziś, ale czekają w „Później”, bo „Dzisiaj” jest pełne. */
export const waitingForPlace = ({ today, later }: DayProposal) =>
  today.length < MAX_MANUAL ? [] : later.filter((item) => item.waiting === true);

/**
 * Ta sama propozycja przy planie odczytanym na nowo (szkic po przeładowaniu, plan zmieniony na innym urządzeniu).
 * Gdy do zrobienia są te same sprawy, nic się nie zmienia. Inaczej łączymy od nowa: to, co odłożył użytkownik,
 * zostaje odłożone, a sprawy, które czekały tylko z braku miejsca, znów próbują wejść na dziś.
 */
export function rejoinPlan(proposal: DayProposal, plan: PlannedItem[], day: string): DayProposal {
  const active = new Set(plan.filter((item) => item.status === "active").map((item) => item.id));
  const linked = [...proposal.today, ...proposal.later].flatMap((item) => item.plan_id ?? []);
  const samePlan = linked.length === active.size && new Set(linked).size === linked.length;
  if (samePlan && linked.every((id) => active.has(id)) && proposal.today.length <= MAX_MANUAL) return proposal;

  const fresh = { today: proposal.today.filter(isNew), later: proposal.later.filter(isNew) };
  const putOff = new Map(proposal.later.flatMap((item) => (item.plan_id ? [[item.plan_id, item] as const] : [])));
  return mergeIntoPlan(
    plan,
    {
      today: [...fresh.today, ...fresh.later.filter((item) => item.waiting)],
      later: fresh.later.filter((item) => !item.waiting),
    },
    day,
    putOff,
  );
}

/** Zrobione z planu: które mieszczą się obok spraw do zrobienia, a które schodzą z listy (pierwsze najpierw). */
export function doneInPlan(
  plan: PlannedItem[],
  todayCount: number,
): { staying: PlannedItem[]; leaving: PlannedItem[] } {
  const done = plan.filter((item) => item.status === "done");
  const leaving = Math.max(0, done.length - Math.max(0, MAX_MANUAL - todayCount));
  return { staying: done.slice(leaving), leaving: done.slice(0, leaving) };
}

/** „Dzisiaj” w propozycji: zrobione stoją tam, gdzie stały w planie, czyli przed późniejszymi sprawami z planu. */
export function dayRows(plan: PlannedItem[], today: DayItem[]): DayRow[] {
  const place = new Map(plan.map((item, index) => [item.id, index]));
  const placeOf = (row: DayRow) => place.get(row.done ? row.item.id : (row.item.plan_id ?? ""));
  const rows = today.map((item): DayRow => ({ done: false, item }));
  for (const item of doneInPlan(plan, today.length).staying) {
    const own = place.get(item.id) ?? 0;
    const next = rows.findIndex((row) => (placeOf(row) ?? -1) > own);
    const lastPlanned = rows.findLastIndex((row) => placeOf(row) !== undefined);
    rows.splice(next === -1 ? lastPlanned + 1 : next, 0, { done: true, item });
  }
  return rows;
}

/** Co wysyła „Biorę to”: nowe sprawy oraz plan, który widział użytkownik, i co z niego zostaje na którym miejscu. */
export function planRequest(plan: PlannedItem[], proposal: DayProposal) {
  return {
    items: [...proposal.today, ...proposal.later].filter(isNew).map(({ waiting: _waiting, ...item }) => item),
    plan: {
      seen: plan.map((item) => item.id),
      done: plan.filter((item) => item.status === "done").map((item) => item.id),
      keep: dayRows(plan, proposal.today).flatMap((row, position) => {
        const id = row.done ? row.item.id : row.item.plan_id;
        return id === undefined ? [] : [{ id, position }];
      }),
      confirmed: proposal.later.flatMap((item) => (item.later_confirmed ? (item.plan_id ?? []) : [])),
    },
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** Plan z odpowiedzi serwera (409 `plan_changed`); zły kształt → null i zostaje sam komunikat. */
export function readPlanned(value: unknown): PlannedItem[] | null {
  const ok = (item: unknown): item is PlannedItem =>
    isRecord(item) &&
    typeof item.id === "string" &&
    typeof item.title === "string" &&
    typeof item.next_action === "string" &&
    typeof item.is_hard === "boolean" &&
    (item.due_date === null || typeof item.due_date === "string") &&
    (item.status === "active" || item.status === "done");
  return Array.isArray(value) && value.every(ok) ? value : null;
}
