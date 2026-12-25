import type { SupabaseClient } from "@supabase/supabase-js";

import type { ItemStatus } from "./item-status";
import { freshLaterFilter, withoutOlderCopies } from "./later";
import { MAX_TODAY } from "./proposal";

/** Jeden plan ma najwyżej 30 pozycji (MAX_ITEMS w proposal.ts), więc 30 wierszy mieści całą grupę planu. */
const MAX_PLAN_ROWS = 30;

/** Najwięcej minionych terminów w sekcji pod planem (terminy na dziś bez limitu); reszta jest w „Później” (S-06). */
const MAX_DUE_ROWS = 20;

// Widok dnia liczony przy odczycie (S-05, decyzje 2 i 3): bez crona i bez zapisu przy otwarciu /dzisiaj.
// Plan dnia = najnowsza grupa (day_key, dump_id) według planned_at. create_plan pilnuje limitu 3 w jednym
// wywołaniu; dwa „Biorę to” tego samego dnia dałyby 6 pozycji, więc reguła 1 jest egzekwowana tu przy odczycie.
// Niezrobione pozycje spoza bieżącego planu to „Później” (isLater), także wczorajsze pozycje „today”.

export interface TodayItem {
  id: string;
  dump_id: string;
  title: string;
  next_action: string;
  is_hard: boolean;
  due_date: string | null;
  position: number;
  created_at: string;
  /** Zrobione pozycje planu zostają na liście (przekreślone), żeby dało się je odznaczyć. */
  status: ItemStatus;
}

/** Wiersz z bazy z każdego koszyka i statusu: najnowszy plan wyznacza się po wszystkich jego pozycjach. */
export type DayRow = Omit<TodayItem, "status"> & {
  bucket: "today" | "later";
  status: string;
  day_key: string;
  /** Chwila wejścia pozycji do planu dnia; „Weź na dziś” ustawia ją na nowo (stare created_at zostaje). */
  planned_at: string;
};

export interface DayView {
  plan: TodayItem[];
  due: TodayItem[];
  continuation: TodayItem[];
  /** Zwinięte „Później”: wszystko aktywne, czego nie ma wyżej na stronie (S-06). */
  later: TodayItem[];
}

const isShownStatus = (status: string): status is ItemStatus => status === "active" || status === "done";

const toItem = (
  { bucket: _bucket, status: _status, day_key: _dayKey, planned_at: _plannedAt, ...item }: DayRow,
  status: ItemStatus,
): TodayItem => ({ ...item, status });

/**
 * Kolejność „najnowszy plan pierwszy”: planned_at desc, created_at desc, dump_id asc.
 * Lustro SQL: funkcja take_for_today (migracja 20261204130000_take_for_today.sql, faza 3) wybiera
 * najnowszy plan dnia tak samo. Zmiana tutaj wymaga zmiany tam (i odwrotnie).
 */
export function planOrder(a: DayRow, b: DayRow): number {
  return (
    toTime(b.planned_at) - toTime(a.planned_at) ||
    toTime(b.created_at) - toTime(a.created_at) ||
    a.dump_id.localeCompare(b.dump_id)
  );
}

// Czas, nie tekst: PostgREST obcina zera ułamka sekundy („…:00+00:00” obok „…:00.5+00:00”),
// a porównanie napisów stawiałoby je w innej kolejności niż Postgres (F3 z przeglądu implementacji).
const toTime = (value: string) => Date.parse(value);

const sameGroup = (a: DayRow, b: DayRow) => a.day_key === b.day_key && a.dump_id === b.dump_id;

/**
 * Plan dnia: najnowsza grupa wierszy z day_key === day (dowolny koszyk i status), z niej pozycje „today”
 * aktywne i zrobione, najwyżej 3. Najnowszy plan bez pozycji na dziś daje puste „Dzisiaj”, nie wskrzesza
 * starszego planu (F1 z przeglądu fazy 4 S-01).
 */
export function latestPlan(rows: DayRow[], day: string): TodayItem[] {
  const dayRows = rows.filter((row) => row.day_key === day).sort(planOrder);
  if (dayRows.length === 0) return [];
  const newest = dayRows[0];
  // Zrobione liczą się do limitu 3 tak samo jak aktywne; dismissed i archived pomijamy.
  return dayRows
    .filter((row) => sameGroup(row, newest) && row.bucket === "today" && isShownStatus(row.status))
    .sort((a, b) => a.position - b.position)
    .slice(0, MAX_TODAY)
    .map((row) => toItem(row, row.status as ItemStatus));
}

/** „Później” jako widok: aktywna pozycja z koszyka later albo pozycja „today” spoza bieżącego planu dnia. */
export function isLater(row: DayRow, planIds: Set<string>): boolean {
  return row.status === "active" && (row.bucket === "later" || !planIds.has(row.id));
}

// Twarde terminy z „Później” (reguła 7, decyzja autora 29.11): termin na jutro mógł trafić do „Później”
// decyzją modelu, a pozycja ze starszego planu dnia albo z wczoraj też jest teraz w „Później” (F2).
// /dzisiaj pokazuje je w osobnej sekcji pod planem, więc lista planu dalej ma najwyżej 3.

const dueKey = (item: Pick<TodayItem, "title" | "due_date">) =>
  `${item.title.trim().toLowerCase()}|${item.due_date ?? ""}`;

/**
 * Pozycje z „Później” (isLater) z twardym terminem na dziś lub minionym, bez tych, które już są w planie
 * dnia (ten sam tytuł i termin), bez duplikatów z różnych zrzutów; najwcześniejszy termin pierwszy.
 * Minionych najwyżej MAX_DUE_ROWS; kolejne trafiają do „Później” (laterFrom), więc nic nie ginie (reguła 7).
 */
export function dueFromLater(rows: DayRow[], day: string, plan: TodayItem[]): TodayItem[] {
  const planIds = new Set(plan.map((item) => item.id));
  const seen = new Set(plan.map(dueKey));
  // Tylko aktywne (isLater): zrobiony termin po przeładowaniu znika (decyzja autora).
  const candidates = rows
    .filter((row) => isLater(row, planIds) && row.is_hard && row.due_date !== null && row.due_date <= day)
    .sort(
      (a, b) =>
        (a.due_date ?? "").localeCompare(b.due_date ?? "") ||
        a.created_at.localeCompare(b.created_at) ||
        a.id.localeCompare(b.id),
    );
  const result: TodayItem[] = [];
  let overdue = 0;
  for (const row of candidates) {
    const key = dueKey(row);
    if (seen.has(key)) continue;
    if (row.due_date !== null && row.due_date < day && ++overdue > MAX_DUE_ROWS) continue;
    seen.add(key);
    result.push(toItem(row, "active"));
  }
  return result;
}

/**
 * Kandydaci do „Z wczoraj możesz kontynuować”: najnowsza grupa sprzed dnia (day_key desc, potem planOrder),
 * z niej aktywne pozycje „today” bez tych z sekcji terminów (jedna pozycja w jednym miejscu), najwyżej 3.
 */
export function continuationFrom(rows: DayRow[], day: string, due: TodayItem[]): TodayItem[] {
  const before = rows
    .filter((row) => row.day_key < day)
    .sort((a, b) => b.day_key.localeCompare(a.day_key) || planOrder(a, b));
  if (before.length === 0) return [];
  const newest = before[0];
  const dueIds = new Set(due.map((item) => item.id));
  return before
    .filter((row) => sameGroup(row, newest) && row.bucket === "today" && row.status === "active" && !dueIds.has(row.id))
    .sort((a, b) => a.position - b.position)
    .slice(0, MAX_TODAY)
    .map((row) => toItem(row, "active"));
}

/**
 * Zwinięte „Później” (S-06): aktywne sprawy, których nie ma w `shown` (plan, terminy, widoczna karta z wczoraj),
 * młodsze niż 14 dni albo z ważnym terminem (isFreshLater); najnowszy zrzut pierwszy.
 * Starsze kopie tej samej sprawy ukrywa withoutOlderCopies.
 */
export function laterFrom(rows: DayRow[], day: string, shown: TodayItem[]): TodayItem[] {
  const newestFirst = rows
    .filter((row) => isShownStatus(row.status))
    .sort(
      (a, b) =>
        toTime(b.created_at) - toTime(a.created_at) ||
        a.dump_id.localeCompare(b.dump_id) ||
        // W jednym zrzucie numeracja jest osobna dla „today” i „later”: najpierw sprawy, które były w planie.
        b.bucket.localeCompare(a.bucket) ||
        a.position - b.position,
    );
  return withoutOlderCopies(newestFirst, day, shown).map((row) => toItem(row, "active"));
}

/** Plan, terminy, kandydaci do kontynuacji i „Później” z jednego zbioru wierszy (duplikaty z kilku zapytań po id). */
export function dayView(rows: DayRow[], day: string): DayView {
  const unique = [...new Map(rows.map((row) => [row.id, row])).values()];
  const plan = latestPlan(unique, day);
  const due = dueFromLater(unique, day, plan);
  const continuation = continuationFrom(unique, day, due);
  // Karta z wczoraj jest na ekranie tylko przy pustym planie; w innym razie jej sprawy są w „Później”.
  const shown = [...plan, ...due, ...(plan.length === 0 ? continuation : [])];
  const later = laterFrom(unique, day, shown);
  return { plan, due, continuation, later };
}

export class TodayReadError extends Error {
  constructor(readonly code: string) {
    super(`today read failed: ${code}`);
  }
}

const DAY_ROW_COLUMNS =
  "id, dump_id, title, next_action, is_hard, due_date, position, created_at, bucket, status, day_key, planned_at";

/** Wiersze dnia, najnowszy plan pierwszy: z nich `latestPlan` wybiera plan. */
const rowsOf = (db: SupabaseClient, userId: string, day: string) =>
  db
    .from("items")
    .select(DAY_ROW_COLUMNS)
    .eq("user_id", userId)
    .eq("day_key", day)
    .order("planned_at", { ascending: false })
    .limit(MAX_PLAN_ROWS);

/** Czy „Dzisiaj” pokazuje teraz jakiś plan (S-16): ten sam odczyt i ta sama reguła co na stronie. */
export async function hasTodayPlan(db: SupabaseClient, userId: string, day: string): Promise<boolean> {
  const { data, error } = await rowsOf(db, userId, day);
  if (error) throw new TodayReadError(error.code);
  return latestPlan(data, day).length > 0;
}

/** Klient z sesją użytkownika (RLS). Tylko odczyt. Z błędu przenosimy tylko `code` (reguła 6). */
export async function loadDay(db: SupabaseClient, userId: string, day: string): Promise<DayView> {
  const [today, fresh, done, previous] = await Promise.all([
    rowsOf(db, userId, day),
    // Wszystko, co aktywne i widoczne (S-06): sprawy z 14 dni, z datą od dziś i minione twarde terminy.
    // Bez własnego limitu (PostgREST oddaje do 1000 wierszy) i bez filtra bucket: zaległe nie mogą wypchnąć
    // terminu na dziś (F1 z przeglądu S-05, reguła 7), a sprawa ze starszego planu dnia albo z wczoraj też jest
    // w „Później” (F2).
    // Ten sam filtr ma laterTitles w plan-store.ts; tu błąd zapytania widać od razu, tam tylko w logu.
    db
      .from("items")
      .select(DAY_ROW_COLUMNS)
      .eq("user_id", userId)
      .eq("status", "active")
      .or(freshLaterFilter(day))
      .order("due_date")
      .order("id"),
    // Zrobione z tym samym filtrem: nowsza zrobiona kopia zasłania starszą aktywną (withoutOlderCopies).
    db
      .from("items")
      .select(DAY_ROW_COLUMNS)
      .eq("user_id", userId)
      .eq("status", "done")
      .or(freshLaterFilter(day))
      .order("created_at", { ascending: false }),
    // Sortowanie trzyma grupę planu w jednym ciągu, a grupa ma najwyżej 30 wierszy.
    db
      .from("items")
      .select(DAY_ROW_COLUMNS)
      .eq("user_id", userId)
      .lt("day_key", day)
      .order("day_key", { ascending: false })
      .order("planned_at", { ascending: false })
      .order("created_at", { ascending: false })
      .order("dump_id")
      .limit(MAX_PLAN_ROWS),
  ]);
  const results = [today, fresh, done, previous];
  for (const { error } of results) {
    if (error) throw new TodayReadError(error.code);
  }
  return dayView(
    results.flatMap(({ data }) => (data ?? []) as DayRow[]),
    day,
  );
}
