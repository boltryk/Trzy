import { z } from "astro/zod";

import { dayKey, LATEST_DAY_START, type DayClock } from "./day";
import { StoreError, type ServiceResult } from "./plan-service";

// Ustawienie „O której zaczyna się Twój dzień” (B3, FR-012) bez HTTP i bez Supabase, jak consent.ts.
// Baza jest za interfejsem SettingsStore (adapter: settings-store.ts). Z błędów logujemy wyłącznie kod (reguła 6).

/** Ustawienia zalogowanego użytkownika. Każda operacja działa przez RLS, w jego imieniu. */
export interface SettingsStore {
  /** Zegar użytkownika; DEFAULT_CLOCK, gdy niczego nie zmieniał. */
  readClock(): Promise<DayClock>;
  saveClock(clock: { dayStart: number; notBefore: string }): Promise<void>;
}

export const SETTINGS_MESSAGES = {
  badHour: "Wybierz pełną godzinę od 0:00 do 8:00.",
  saveFailed: "Nie udało się zapisać godziny. Spróbuj jeszcze raz.",
} as const;

const dayStartRequest = z.object({ dayStart: z.number().int().min(0).max(LATEST_DAY_START) });

const error = (status: number, message: string): ServiceResult => ({ status, body: { error: message } });

function logStoreError(label: string, err: unknown) {
  const code = err instanceof StoreError ? err.code : "unknown";
  // eslint-disable-next-line no-console -- celowy log samego kodu błędu do wrangler tail
  console.warn(label, { code });
}

/**
 * Zapisuje godzinę razem z dniem, który trwa według dotychczasowego ustawienia (`notBefore`), więc zmiana nigdy
 * nie cofa dnia. `newDay`: granica przesunęła się przed bieżącą godzinę i nowy dzień zaczął się od razu.
 */
export async function setDayStart(
  input: unknown,
  { store, now = () => new Date() }: { store: SettingsStore; now?: () => Date },
): Promise<ServiceResult> {
  const parsed = dayStartRequest.safeParse(input);
  if (!parsed.success) return error(400, SETTINGS_MESSAGES.badHour);
  const { dayStart } = parsed.data;

  try {
    const moment = now();
    const before = dayKey(moment, await store.readClock());
    const clock = { dayStart, notBefore: before };
    await store.saveClock(clock);
    return { status: 200, body: { dayStart, newDay: dayKey(moment, clock) !== before } };
  } catch (err) {
    logStoreError("settings.day_start.failed", err);
    return error(500, SETTINGS_MESSAGES.saveFailed);
  }
}

/**
 * Wspólny odczyt zegara dla endpointów, które liczą dzień. Bez niego nie wiemy, który dzień trwa, więc
 * odmawiamy (fail closed), zamiast zapisać plan pod złą datą.
 */
export async function withDayClock(
  store: SettingsStore,
  unavailable: string,
  next: (clock: DayClock) => Promise<ServiceResult>,
): Promise<ServiceResult> {
  let clock: DayClock;
  try {
    clock = await store.readClock();
  } catch (err) {
    logStoreError("settings.read.failed", err);
    return error(503, unavailable);
  }
  return next(clock);
}
