import type { SupabaseClient } from "@supabase/supabase-js";

import type { ConsentStore } from "./consent";
import { StoreError } from "./plan-service";

// Adapter ConsentStore na kliencie Supabase z sesją użytkownika: każde zapytanie przechodzi przez RLS,
// a jawne user_id to druga linia obrony. Nigdy service_role. Z błędów przenosimy tylko `code`.

const fail = (error: { code?: string } | null): never => {
  throw new StoreError(error?.code ?? "unknown");
};

export function supabaseConsentStore(db: SupabaseClient, userId: string): ConsentStore {
  return {
    async currentVersion() {
      const { data, error } = await db.from("ai_consents").select("version").eq("user_id", userId).maybeSingle();
      if (error) fail(error);
      const row: { version: number } | null = data;
      return row?.version ?? null;
    },

    async accept(version: number) {
      // accepted_at jawnie, z zegara Workera: default now() działa tylko przy INSERT, a ponowna zgoda
      // po podbiciu wersji to UPDATE w upsercie (F1 z przeglądu planu). Upsert to INSERT … ON CONFLICT,
      // więc zamiast .eq() zawęża go user_id w samym wierszu, a RLS (insert/update z with check) to sprawdza.
      const { error } = await db
        .from("ai_consents")
        .upsert({ user_id: userId, version, accepted_at: new Date().toISOString() }, { onConflict: "user_id" });
      if (error) fail(error);
    },

    async withdraw() {
      const { error } = await db.from("ai_consents").delete().eq("user_id", userId);
      if (error) fail(error);
    },
  };
}
