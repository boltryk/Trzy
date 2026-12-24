import type { SupabaseClient } from "@supabase/supabase-js";

import { freshLaterFilter } from "./later";
import { StoreError, type AiRun, type PlanItem, type PlanStore } from "./plan-service";

// Adapter PlanStore na kliencie Supabase z sesją użytkownika: każde zapytanie przechodzi przez RLS.
// Nigdy service_role (F3 z przeglądu fazy 1). Z błędów przenosimy tylko `code`.

const fail = (error: { code?: string } | null): never => {
  throw new StoreError(error?.code ?? "unknown");
};

export function supabaseStore(db: SupabaseClient, userId: string): PlanStore {
  return {
    async countRunsOn(day) {
      const { count, error } = await db
        .from("ai_runs")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("day_key", day);
      if (error) fail(error);
      return count ?? 0;
    },

    // Tylko sprawy, które użytkownik jeszcze widzi (S-06): prompt każe modelowi nie tworzyć ponownie spraw
    // z tej listy, więc ukryta po 14 dniach, a wpisana drugi raz, przepadłaby.
    async laterTitles(day: string) {
      const { data, error } = await db
        .from("items")
        .select("title")
        .eq("user_id", userId)
        .eq("bucket", "later")
        .eq("status", "active")
        .or(freshLaterFilter(day))
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) fail(error);
      return (data ?? []).map((row: { title: string }) => row.title);
    },

    async recordRun(run: AiRun) {
      const { error } = await db.from("ai_runs").insert(run);
      if (error) fail(error);
    },

    async createPlan(content: string, day: string, items: PlanItem[]) {
      const { error } = await db.rpc("create_plan", { p_content: content, p_day_key: day, p_items: items });
      if (error) fail(error);
    },
  };
}
