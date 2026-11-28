import type { SupabaseClient } from "@supabase/supabase-js";

import { MAX_TODAY } from "./proposal";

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

/** Wiersze posortowane od najnowszego; zwraca do 3 pozycji planu, z którego pochodzi najnowszy wiersz. */
export function latestPlan(rows: TodayItem[]): TodayItem[] {
  if (rows.length === 0) return [];
  const newestPlan = rows[0].dump_id;
  return rows
    .filter((row) => row.dump_id === newestPlan)
    .sort((a, b) => a.position - b.position)
    .slice(0, MAX_TODAY);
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
    .select("id, dump_id, title, next_action, is_hard, due_date, position, created_at")
    .eq("user_id", userId)
    .eq("day_key", day)
    .eq("bucket", "today")
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw new TodayReadError(error.code);
  return latestPlan(data);
}
