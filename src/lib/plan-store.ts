import type { SupabaseClient } from "@supabase/supabase-js";

import { SWITCHABLE_STATUSES } from "./item-status";
import { freshLaterFilter, withoutOlderCopies } from "./later";
import { StoreError, type AiRun, type PlanItem, type PlanStore } from "./plan-service";
import { hasTodayPlan, TodayReadError } from "./today-plan";

// Adapter PlanStore na kliencie Supabase z sesją użytkownika: każde zapytanie przechodzi przez RLS.
// Nigdy service_role (F3 z przeglądu fazy 1). Z błędów przenosimy tylko `code`.

/** Najwięcej tytułów z „Później” wysyłanych do modelu (PRD, Business Logic). */
const MAX_LATER_TITLES = 30;

type LaterRow = Parameters<typeof withoutOlderCopies>[0][number] & { bucket: string };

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

    // Tylko sprawy z koszyka „później”, które użytkownik jeszcze widzi (S-06): prompt każe modelowi nie tworzyć
    // ponownie spraw z tej listy, więc ukryta (po 14 dniach albo za nowszą kopią), a wpisana drugi raz, przepadłaby.
    async laterTitles(day: string) {
      const { data, error } = await db
        .from("items")
        .select("id, dump_id, title, due_date, is_hard, day_key, status, bucket")
        .eq("user_id", userId)
        .in("status", [...SWITCHABLE_STATUSES])
        .or(freshLaterFilter(day))
        .order("created_at", { ascending: false })
        .order("dump_id");
      if (error) fail(error);
      return withoutOlderCopies((data ?? []) as LaterRow[], day)
        .filter((row) => row.bucket === "later")
        .slice(0, MAX_LATER_TITLES)
        .map((row) => row.title);
    },

    async recordRun(run: AiRun) {
      const { error } = await db.from("ai_runs").insert(run);
      if (error) fail(error);
    },

    async hasPlan(day: string) {
      try {
        return await hasTodayPlan(db, userId, day);
      } catch (error) {
        return fail(error instanceof TodayReadError ? error : null);
      }
    },

    async createPlan(content: string, day: string, items: PlanItem[]) {
      const { error } = await db.rpc("create_plan", { p_content: content, p_day_key: day, p_items: items });
      if (error) fail(error);
    },
  };
}
