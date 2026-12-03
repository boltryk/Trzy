import type { SupabaseClient } from "@supabase/supabase-js";

import type { ItemStatus, ItemStore } from "./items";
import { StoreError } from "./plan-service";

// Adapter ItemStore na kliencie Supabase z sesją użytkownika: każde zapytanie przechodzi przez RLS,
// a jawne .eq("user_id") to druga linia obrony. Nigdy service_role. Z błędów przenosimy tylko `code`.

/** Statusy, między którymi wolno przełączać; dismissed i archived zostają nietknięte. */
const SWITCHABLE: ItemStatus[] = ["active", "done"];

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
        .in("status", SWITCHABLE)
        .select("id, status");
      if (error) fail(error);
      const row = (data ?? [])[0] as { id: string; status: ItemStatus } | undefined;
      return row ?? null;
    },
  };
}
