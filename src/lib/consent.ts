import { z } from "astro/zod";

import { StoreError, type ServiceResult } from "./plan-service";

// Zgoda na wysyłanie zrzutu do modelu AI (S-09, FR-015) bez HTTP i bez Supabase, jak plan-service.ts.
// Baza jest za interfejsem ConsentStore (adapter: consent-store.ts), więc logika ma testy jednostkowe.
// Z błędów logujemy wyłącznie kod (reguła 6).

export { CONSENT_REQUIRED_MESSAGE, CONSENT_TEXT, CONSENT_VERSION } from "./consent-text";
import { CONSENT_VERSION } from "./consent-text";

/** Zgoda zalogowanego użytkownika. Każda operacja działa przez RLS, w jego imieniu. */
export interface ConsentStore {
  /** Wersja treści, na którą użytkownik się zgodził; null, gdy zgody nie ma. */
  currentVersion(): Promise<number | null>;
  /** Zapisuje zgodę na `version` z bieżącą chwilą (także ponowną, po zmianie wersji). */
  accept(version: number): Promise<void>;
  /** Usuwa zgodę; brak wiersza nie jest błędem. */
  withdraw(): Promise<void>;
}

export const CONSENT_MESSAGES = {
  badRequest: "Nie udało się zapisać zgody. Odśwież stronę i spróbuj jeszcze raz.",
  outdated: "Treść zgody się zmieniła. Odśwież stronę, żeby zobaczyć aktualną wersję.",
  acceptFailed: "Nie udało się zapisać zgody. Spróbuj jeszcze raz.",
  withdrawFailed: "Nie udało się wycofać zgody. Spróbuj jeszcze raz.",
} as const;

const acceptRequest = z.object({ version: z.number().int() });

const error = (status: number, message: string): ServiceResult => ({ status, body: { error: message } });

function logStoreError(label: string, err: unknown) {
  const code = err instanceof StoreError ? err.code : "unknown";
  // eslint-disable-next-line no-console -- celowy log samego kodu błędu do wrangler tail
  console.warn(label, { code });
}

/** Zgoda obowiązuje tylko w bieżącej wersji treści. Błąd magazynu przechodzi dalej (fail closed u wołającego). */
export async function hasCurrentConsent(store: ConsentStore): Promise<boolean> {
  return (await store.currentVersion()) === CONSENT_VERSION;
}

/**
 * „Zgadzam się”: klient wysyła wersję treści, którą pokazał. Przyjmujemy tylko bieżącą,
 * żeby nikt nie zgodził się na tekst, którego nie widział (inaczej 409 i prośba o odświeżenie).
 */
export async function acceptConsent(input: unknown, store: ConsentStore): Promise<ServiceResult> {
  const parsed = acceptRequest.safeParse(input);
  if (!parsed.success) return error(400, CONSENT_MESSAGES.badRequest);
  if (parsed.data.version !== CONSENT_VERSION) return error(409, CONSENT_MESSAGES.outdated);

  try {
    await store.accept(CONSENT_VERSION);
  } catch (err) {
    logStoreError("consent.accept.failed", err);
    return error(500, CONSENT_MESSAGES.acceptFailed);
  }
  return { status: 200, body: { version: CONSENT_VERSION } };
}

/** „Wycofaj zgodę”: wynik ten sam, także gdy zgody nie było. */
export async function withdrawConsent(store: ConsentStore): Promise<ServiceResult> {
  try {
    await store.withdraw();
  } catch (err) {
    logStoreError("consent.withdraw.failed", err);
    return error(500, CONSENT_MESSAGES.withdrawFailed);
  }
  return { status: 200, body: { withdrawn: true } };
}
