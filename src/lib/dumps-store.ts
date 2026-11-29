import type { SupabaseClient } from "@supabase/supabase-js";

import type { DumpCursor, DumpStore } from "./dumps";
import { StoreError } from "./plan-service";

// Adapter DumpStore na kliencie Supabase z sesją użytkownika: każde zapytanie przechodzi przez RLS,
// a jawne .eq("user_id") to druga linia obrony. Nigdy service_role. Z błędów przenosimy tylko `code`.

/** Jeden zrzut ma najwyżej 30 pozycji (MAX_ITEMS w proposal.ts). */
const MAX_ITEMS_PER_DUMP = 30;

const fail = (error: { code?: string } | null): never => {
  throw new StoreError(error?.code ?? "unknown");
};

export function supabaseDumpStore(db: SupabaseClient, userId: string): DumpStore {
  return {
    async listDumps(limit: number, before?: DumpCursor) {
      let query = db.from("dumps").select("id, content, created_at, updated_at").eq("user_id", userId);
      if (before) {
        // (created_at, id) < (before): PostgREST nie ma porównania krotek, więc rozpisujemy je w .or().
        // Wartości są zwalidowane w decodeCursor (znacznik czasu i UUID), cudzysłów chroni kropki i dwukropki.
        const at = `"${before.createdAt}"`;
        query = query.or(`created_at.lt.${at},and(created_at.eq.${at},id.lt.${before.id})`);
      }
      const { data, error } = await query
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(limit);
      if (error) fail(error);
      return data ?? [];
    },

    async itemsOf(dumpIds: string[]) {
      const { data, error } = await db
        .from("items")
        .select("dump_id, title, bucket, position")
        .eq("user_id", userId)
        .in("dump_id", dumpIds)
        .order("position")
        .limit(dumpIds.length * MAX_ITEMS_PER_DUMP);
      if (error) fail(error);
      return data ?? [];
    },

    async updateContent(id: string, content: string) {
      const { data, error } = await db
        .from("dumps")
        .update({ content })
        .eq("id", id)
        .eq("user_id", userId)
        .select("id, updated_at");
      if (error) fail(error);
      const row = (data ?? [])[0] as { id: string; updated_at: string | null } | undefined;
      return row ?? null;
    },

    async deleteDump(id: string) {
      const { data, error } = await db.from("dumps").delete().eq("id", id).eq("user_id", userId).select("id");
      if (error) fail(error);
      return (data ?? []).length > 0;
    },
  };
}
