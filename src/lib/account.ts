import { StoreError, type ServiceResult } from "./plan-service";

// „Usuń wszystkie dane” (S-08, FR-014) bez HTTP i bez Supabase, jak consent.ts.
// Baza jest za interfejsem AccountStore (adapter: account-store.ts), więc logika ma testy jednostkowe.
// Z błędów logujemy wyłącznie kod (reguła 6).

/** Konto zalogowanego użytkownika. Działa jego sesją, nigdy service_role. */
export interface AccountStore {
  /** Usuwa konto i kaskadą wszystkie dane użytkownika; błąd to StoreError. */
  deleteAccount(): Promise<void>;
  /** Kończy sesję (czyści ciasteczka); nie rzuca. */
  signOut(): Promise<void>;
}

export const ACCOUNT_MESSAGES = {
  deleteFailed: "Nie udało się usunąć danych. Spróbuj jeszcze raz za chwilę.",
} as const;

function logStoreError(label: string, err: unknown) {
  const code = err instanceof StoreError ? err.code : "unknown";
  // eslint-disable-next-line no-console -- celowy log samego kodu błędu do wrangler tail
  console.warn(label, { code });
}

/**
 * Najpierw usunięcie (potrzebuje sesji), dopiero po sukcesie wylogowanie. Przy błędzie nic nie zostaje
 * usunięte (jedna transakcja), a sesja zostaje, żeby można było spróbować ponownie.
 */
export async function deleteAllData(store: AccountStore): Promise<ServiceResult> {
  try {
    await store.deleteAccount();
  } catch (err) {
    logStoreError("account.delete.failed", err);
    return { status: 500, body: { error: ACCOUNT_MESSAGES.deleteFailed } };
  }

  try {
    await store.signOut();
  } catch {
    // Dane są usunięte; błąd wylogowania nie zmienia wyniku (biblioteka i tak czyści sesję lokalnie).
  }
  return { status: 200, body: { deleted: true } };
}
