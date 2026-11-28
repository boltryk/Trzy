import type { SupabaseClient } from "@supabase/supabase-js";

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
}

/** Wiersz dnia z każdego koszyka i statusu: najnowszy plan wyznacza się po wszystkich jego pozycjach. */
export type DayRow = TodayItem & { bucket: "today" | "later"; status: string };

/**
 * Wiersze dnia posortowane od najnowszego. Najnowszy plan to ten z pierwszego wiersza, nawet gdy nie ma
 * w nim nic na dziś (wtedy „Dzisiaj” jest puste, a nie pokazuje starszego planu — F1 z przeglądu fazy 4).
 */
export function latestPlan(rows: DayRow[]): TodayItem[] {
  if (rows.length === 0) return [];
  const newestPlan = rows[0].dump_id;
  return rows
    .filter((row) => row.dump_id === newestPlan && row.bucket === "today" && row.status === "active")
    .sort((a, b) => a.position - b.position)
    .slice(0, MAX_TODAY)
    .map(({ bucket: _bucket, status: _status, ...item }) => item);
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
