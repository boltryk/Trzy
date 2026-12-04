import type { SupabaseClient } from "@supabase/supabase-js";

import type { ItemStatus } from "./item-status";
import { MAX_TODAY } from "./proposal";

/** Jeden plan ma najwyżej 30 pozycji (MAX_ITEMS w proposal.ts), a wiersze najnowszego planu przychodzą pierwsze. */
const MAX_PLAN_ROWS = 30;

// Odczyt „Dzisiaj”: pozycje today z bieżącego day_key, tylko z najnowszego planu dnia (decyzja autora, wariant A).
// create_plan pilnuje limitu 3 w jednym wywołaniu; dwa „Biorę to” tego samego dnia dałyby 6 pozycji,
// więc reguła 1 jest tu egzekwowana przy odczycie. Spójność w bazie: follow-ups/review-fixes.md (faza 4).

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

/** Wiersz dnia z każdego koszyka i statusu: najnowszy plan wyznacza się po wszystkich jego pozycjach. */
export type DayRow = Omit<TodayItem, "status"> & { bucket: "today" | "later"; status: string };

const isShownStatus = (status: string): status is TodayItem["status"] => status === "active" || status === "done";

/**
 * Wiersze dnia posortowane od najnowszego. Najnowszy plan to ten z pierwszego wiersza, nawet gdy nie ma
 * w nim nic na dziś (wtedy „Dzisiaj” jest puste, a nie pokazuje starszego planu — F1 z przeglądu fazy 4).
 */
export function latestPlan(rows: DayRow[]): TodayItem[] {
  if (rows.length === 0) return [];
  const newestPlan = rows[0].dump_id;
  const result: TodayItem[] = [];
  // Zrobione liczą się do limitu 3 tak samo jak aktywne; dismissed i archived pomijamy.
  const planRows = rows
    .filter((row) => row.dump_id === newestPlan && row.bucket === "today" && isShownStatus(row.status))
    .sort((a, b) => a.position - b.position)
    .slice(0, MAX_TODAY);
  for (const { bucket: _bucket, status, ...item } of planRows) {
    if (isShownStatus(status)) result.push({ ...item, status });
  }
  return result;
}

export class TodayReadError extends Error {
  constructor(readonly code: string) {
    super(`today read failed: ${code}`);
  }
}

/** Klient z sesją użytkownika (RLS). Z błędu przenosimy tylko `code` (reguła 6). */
export async function loadToday(db: SupabaseClient, userId: string, day: string): Promise<TodayItem[]> {
  const { data, error } = await db
    .from("items")
    .select("id, dump_id, title, next_action, is_hard, due_date, position, created_at, bucket, status")
    .eq("user_id", userId)
    .eq("day_key", day)
    .order("created_at", { ascending: false })
    .order("dump_id")
    .limit(MAX_PLAN_ROWS);
  if (error) throw new TodayReadError(error.code);
  return latestPlan(data);
}

// Twarde terminy z zapisanego „Później” (reguła 7, decyzja autora 29.11): termin na jutro mógł trafić
// do „Później” decyzją modelu, a w dniu terminu nowy zrzut go nie powtórzy (model nie dubluje spraw
// z „Już w Później”). /dzisiaj pokazuje je w osobnej sekcji pod planem, więc lista planu dalej ma najwyżej 3.

/** Najwięcej terminów w sekcji; więcej naraz to sygnał do przeglądu „Później” (S-06), nie do listy. */
const MAX_DUE_ROWS = 20;

const dueKey = (item: Pick<TodayItem, "title" | "due_date">) =>
  `${item.title.trim().toLowerCase()}|${item.due_date ?? ""}`;

/**
 * Aktywne pozycje z „Później” z twardym terminem na dziś lub minionym, bez tych, które już są w planie
 * dnia (ten sam tytuł i termin), bez duplikatów z różnych zrzutów; najwcześniejszy termin pierwszy.
 */
export function dueFromLater(rows: DayRow[], day: string, plan: TodayItem[]): TodayItem[] {
  const seen = new Set(plan.map(dueKey));
  // Tylko aktywne: zrobiony termin z „Później” po przeładowaniu znika (decyzja autora).
  const result: TodayItem[] = [];
  const candidates = rows
    .filter((row) => row.bucket === "later" && row.status === "active" && row.is_hard && row.due_date !== null)
    .filter((row) => (row.due_date ?? "") <= day)
    .sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? "") || a.created_at.localeCompare(b.created_at));
  for (const { bucket: _bucket, status: _status, ...item } of candidates) {
    const key = dueKey(item);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ ...item, status: "active" });
  }
  return result;
}

/** Klient z sesją użytkownika (RLS). Z błędu przenosimy tylko `code` (reguła 6). */
export async function loadDueFromLater(
  db: SupabaseClient,
  userId: string,
  day: string,
  plan: TodayItem[],
): Promise<TodayItem[]> {
  const { data, error } = await db
    .from("items")
    .select("id, dump_id, title, next_action, is_hard, due_date, position, created_at, bucket, status")
    .eq("user_id", userId)
    .eq("bucket", "later")
    .eq("status", "active")
    .eq("is_hard", true)
    .lte("due_date", day)
    .order("due_date")
    .limit(MAX_DUE_ROWS);
  if (error) throw new TodayReadError(error.code);
  return dueFromLater(data, day, plan);
}
