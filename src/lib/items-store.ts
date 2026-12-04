import type { SupabaseClient } from "@supabase/supabase-js";

import { SWITCHABLE_STATUSES, type ItemStatus } from "./item-status";
import type { ItemStore } from "./items";
import { StoreError } from "./plan-service";

// Adapter ItemStore na kliencie Supabase z sesją użytkownika: każde zapytanie przechodzi przez RLS,
// a jawne .eq("user_id") to druga linia obrony. Nigdy service_role. Z błędów przenosimy tylko `code`.

const fail = (error: { code?: string } | null): never => {
  throw new StoreError(error?.code ?? "unknown");
};

export function supabaseItemStore(db: SupabaseClient, userId: string): ItemStore {
  return {
    async setStatus(id: string, status: ItemStatus) {
      const { data, error } = await db
        .from("items")
        .update({ status })
        .eq("id", id)
        .eq("user_id", userId)
        // filtr statusu źródłowego: dismissed i archived zostają nietknięte
        .in("status", [...SWITCHABLE_STATUSES])
        .select("id, status");
      if (error) fail(error);
      const row = (data ?? [])[0] as { id: string; status: ItemStatus } | undefined;
      return row ?? null;
    },

    // Funkcja SQL (security invoker, RLS) sprawdza limit 3, własność i kandydatów w jednej transakcji.
    async takeForToday(ids: string[], day: string) {
      const result = await db.rpc("take_for_today", { p_item_ids: ids, p_day_key: day });
      if (result.error) fail(result.error);
      const moved: unknown = result.data;
      return typeof moved === "number" ? moved : 0;
    },
  };
}
