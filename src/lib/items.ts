import { z } from "astro/zod";

import { SWITCHABLE_STATUSES, type ItemStatus } from "./item-status";
import { StoreError, type ServiceResult } from "./plan-service";

// Odhaczanie pozycji „Dzisiaj” bez HTTP i bez Supabase, jak dumps.ts.
// Baza jest za interfejsem ItemStore (adapter: items-store.ts), więc logika ma testy jednostkowe.
// Tytuły i id pozycji nigdy nie trafiają do logów (reguła 6): logujemy wyłącznie kod błędu.

/** Operacje na pozycjach użytkownika. Każda działa przez RLS, w imieniu zalogowanego użytkownika. */
export interface ItemStore {
  /** null, gdy nic nie zmieniono (brak pozycji, cudza albo w statusie innym niż active/done). */
  setStatus(id: string, status: ItemStatus): Promise<{ id: string; status: ItemStatus } | null>;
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
