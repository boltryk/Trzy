import type { SupabaseClient } from "@supabase/supabase-js";

import type { AccountStore } from "./account";
import { StoreError } from "./plan-service";

// Adapter AccountStore na kliencie Supabase z sesją użytkownika. Konto usuwa funkcja delete_my_account
// (security definer, id tylko z auth.uid()), więc nigdy service_role. Z błędów przenosimy tylko `code`.

const fail = (error: { code?: string } | null): never => {
  throw new StoreError(error?.code ?? "unknown");
};

export function supabaseAccountStore(db: SupabaseClient): AccountStore {
  return {
    async deleteAccount() {
      const { error } = await db.rpc("delete_my_account");
      if (error) fail(error);
    },

    async signOut() {
      // Po usunięciu konta serwer może odpowiedzieć 401/403/404; biblioteka i tak czyści sesję lokalnie
      // (ciasteczka przez setAll). Błąd wylogowania nie zmienia wyniku, więc go nie przekazujemy.
      try {
        await db.auth.signOut();
      } catch {
        // celowo pusto: dane są już usunięte
      }
    },
  };
}
