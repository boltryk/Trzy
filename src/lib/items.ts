import { z } from "astro/zod";

import { SWITCHABLE_STATUSES, type ItemStatus } from "./item-status";
import { StoreError, type ServiceResult } from "./plan-service";
import { MAX_TODAY } from "./proposal";

// Odhaczanie pozycji „Dzisiaj” bez HTTP i bez Supabase, jak dumps.ts.
// Baza jest za interfejsem ItemStore (adapter: items-store.ts), więc logika ma testy jednostkowe.
// Tytuły i id pozycji nigdy nie trafiają do logów (reguła 6): logujemy wyłącznie kod błędu.

/** Operacje na pozycjach użytkownika. Każda działa przez RLS, w imieniu zalogowanego użytkownika. */
export interface ItemStore {
  /** null, gdy nic nie zmieniono (brak pozycji, cudza albo w statusie innym niż active/done). */
  setStatus(id: string, status: ItemStatus): Promise<{ id: string; status: ItemStatus } | null>;
  /**
   * „Weź na dziś”: przenosi pozycje z ostatniego planu sprzed dnia do planu dnia `day` (RPC take_for_today).
   * Zwraca liczbę przeniesionych. Odmowa bazy → StoreError z kodem (22023, P0002, 55000).
   */
  takeForToday(ids: string[], day: string): Promise<number>;
}

export const ITEM_MESSAGES = {
  notFound: "Nie ma takiej pozycji. Mogła zostać usunięta.",
  badStatus: "Nieprawidłowy stan pozycji.",
  updateFailed: "Nie udało się zapisać. Spróbuj jeszcze raz.",
} as const;

const itemId = z.guid();
// Zod ogranicza stan docelowy; stan źródłowy ogranicza filtr w magazynie (bez wskrzeszania dismissed/archived).
const statusRequest = z.object({ status: z.enum(SWITCHABLE_STATUSES) });

const error = (status: number, message: string): ServiceResult => ({ status, body: { error: message } });

/** Odhaczenie („done”) albo odznaczenie („active”) jednej pozycji. */
export async function setItemStatus(id: string, input: unknown, store: ItemStore): Promise<ServiceResult> {
  if (!itemId.safeParse(id).success) return error(404, ITEM_MESSAGES.notFound);
  const parsed = statusRequest.safeParse(input);
  if (!parsed.success) return error(400, ITEM_MESSAGES.badStatus);

  try {
    const updated = await store.setStatus(id, parsed.data.status);
    if (!updated) return error(404, ITEM_MESSAGES.notFound);
    return { status: 200, body: { id: updated.id, status: updated.status } };
  } catch (err) {
    const code = err instanceof StoreError ? err.code : "unknown";
    // eslint-disable-next-line no-console -- celowy log samego kodu błędu do wrangler tail
    console.warn("items.update.failed", { code });
    return error(500, ITEM_MESSAGES.updateFailed);
  }
}

// „Weź na dziś” (S-05, FR-012). Reguła 1 i własność sprawdza funkcja take_for_today w bazie;
// tu walidacja ciała i mapowanie kodów bazy na łagodne komunikaty (reguła 2: bez winy).

export const TAKE_MESSAGES = {
  badRequest: "Wybierz od jednej do trzech pozycji.",
  notFound: "Tej pozycji nie ma już na liście z wczoraj. Odśwież stronę.",
  planExists: "Na dziś masz już plan. Odśwież stronę.",
  failed: "Nie udało się wziąć pozycji na dziś. Spróbuj jeszcze raz.",
} as const;

const takeRequest = z.object({
  itemIds: z
    .array(z.guid())
    .min(1)
    .max(MAX_TODAY)
    .refine((ids) => new Set(ids).size === ids.length),
});

/** Przeniesienie wybranych kandydatów do planu dnia `day` (liczonego na serwerze). */
export async function takeForToday(input: unknown, store: ItemStore, day: string): Promise<ServiceResult> {
  const parsed = takeRequest.safeParse(input);
  if (!parsed.success) return error(400, TAKE_MESSAGES.badRequest);

  try {
    await store.takeForToday(parsed.data.itemIds, day);
    return { status: 200, body: { redirect: "/dzisiaj" } };
  } catch (err) {
    const code = err instanceof StoreError ? err.code : "unknown";
    if (code === "22023") return error(400, TAKE_MESSAGES.badRequest);
    if (code === "P0002") return error(404, TAKE_MESSAGES.notFound);
    if (code === "55000") return error(409, TAKE_MESSAGES.planExists);
    // eslint-disable-next-line no-console -- celowy log samego kodu błędu do wrangler tail
    console.warn("items.take.failed", { code });
    return error(500, TAKE_MESSAGES.failed);
  }
}
