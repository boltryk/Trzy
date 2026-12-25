import type { SupabaseClient } from "@supabase/supabase-js";

import { DEFAULT_CLOCK } from "./day";
import { StoreError } from "./plan-service";
import type { SettingsStore } from "./settings";

// Adapter SettingsStore na kliencie Supabase z sesją użytkownika: każde zapytanie przechodzi przez RLS,
// a jawne user_id to druga linia obrony. Nigdy service_role. Z błędów przenosimy tylko `code`.

const fail = (error: { code?: string } | null): never => {
  throw new StoreError(error?.code ?? "unknown");
};

export function supabaseSettingsStore(db: SupabaseClient, userId: string): SettingsStore {
  return {
    async readClock() {
      const { data, error } = await db
        .from("user_settings")
        .select("day_start, not_before")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) fail(error);
      const row: { day_start: number; not_before: string } | null = data;
      return row ? { dayStart: row.day_start, notBefore: row.not_before } : DEFAULT_CLOCK;
    },

    async saveClock({ dayStart, notBefore }) {
      // Upsert to INSERT … ON CONFLICT: user_id w samym wierszu zawęża zapis, a RLS (with check) to sprawdza.
      const { error } = await db
        .from("user_settings")
        .upsert({ user_id: userId, day_start: dayStart, not_before: notBefore }, { onConflict: "user_id" });
      if (error) fail(error);
    },
  };
}
