import { z } from "astro/zod";

import { MESSAGES, StoreError, type ServiceResult } from "./plan-service";

// Historia zrzutów (S-07): lista, edycja i usuwanie bez HTTP i bez Supabase, jak plan-service.ts.
// Baza jest za interfejsem DumpStore (adapter: dumps-store.ts), więc logika ma testy jednostkowe.
// Treść zrzutu nigdy nie trafia do logów (reguła 6): logujemy wyłącznie kod błędu.

/** Zrzutów na stronę historii. */
export const PAGE_SIZE = 20;

/** Pozycja kursora: ostatni pokazany zrzut. Sam `created_at` nie wystarcza, bo dwa zrzuty mogą mieć tę samą chwilę. */
export interface DumpCursor {
  createdAt: string;
  id: string;
}

export interface DumpRow {
  id: string;
  content: string;
  created_at: string;
  updated_at: string | null;
}

export interface DumpItemRow {
  dump_id: string;
  title: string;
  bucket: "today" | "later";
  position: number;
}

export type DumpEntry = DumpRow & { itemTitles: string[] };

/** Operacje na zrzutach użytkownika. Każda działa przez RLS, w imieniu zalogowanego użytkownika. */
export interface DumpStore {
  /** Do `limit` zrzutów od najnowszego (created_at desc, id desc), starszych niż `before`. */
  listDumps(limit: number, before?: DumpCursor): Promise<DumpRow[]>;
  /** Pozycje podanych zrzutów, w każdym statusie i koszyku. */
  itemsOf(dumpIds: string[]): Promise<DumpItemRow[]>;
  /** null, gdy nic nie zmieniono (brak zrzutu albo cudzy). */
  updateContent(id: string, content: string): Promise<{ id: string; updated_at: string | null } | null>;
  /** false, gdy nic nie usunięto (brak zrzutu albo cudzy). */
  deleteDump(id: string): Promise<boolean>;
}

export const DUMP_MESSAGES = {
  notFound: "Nie ma takiego zrzutu. Mógł już zostać usunięty.",
  updateFailed: "Nie udało się zapisać zmian. Twój tekst zostaje w polu — spróbuj jeszcze raz.",
  deleteFailed: "Nie udało się usunąć zrzutu. Spróbuj jeszcze raz.",
} as const;

const dumpId = z.guid();
const updateRequest = z.object({ content: z.string().trim().min(1).max(5000) });

// Ścisły format znacznika czasu z PostgREST (do mikrosekund); wartość trafia do filtra .or(),
// więc nie może zawierać przecinków, nawiasów ani cudzysłowów.
const timestamp = z.string().regex(/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}(:?\d{2})?)$/);
const cursorSchema = z.object({ createdAt: timestamp, id: dumpId });

/** Kursor jako bezpieczny dla adresu napis (base64url z JSON-a), np. do `/historia?before=…`. */
export function encodeCursor(cursor: DumpCursor): string {
  const bytes = new TextEncoder().encode(JSON.stringify({ createdAt: cursor.createdAt, id: cursor.id }));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/** Zły lub brakujący kursor daje undefined, czyli pierwszą stronę. */
export function decodeCursor(value: string | null | undefined): DumpCursor | undefined {
  if (!value) return undefined;
  try {
    const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const parsed = cursorSchema.safeParse(JSON.parse(new TextDecoder().decode(bytes)));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

const error = (status: number, message: string): ServiceResult => ({ status, body: { error: message } });

function logStoreError(label: string, err: unknown) {
  const code = err instanceof StoreError ? err.code : "unknown";
  // eslint-disable-next-line no-console -- celowy log samego kodu błędu do wrangler tail
  console.warn(label, { code });
}

/**
 * Strona historii: do PAGE_SIZE zrzutów od najnowszego, każdy z tytułami wszystkich swoich pozycji
 * (najpierw „Dzisiaj”, potem „Później”, każdy koszyk wg position). Tytuły jednym zapytaniem, nie N+1.
 * Błąd bazy rzuca StoreError; obsługuje go strona.
 */
export async function listDumps(
  store: DumpStore,
  options: { before?: DumpCursor } = {},
): Promise<{ dumps: DumpEntry[]; nextBefore: DumpCursor | null }> {
  // Jeden wiersz ponad stronę mówi, czy jest następna strona, bez osobnego liczenia.
  const rows = await store.listDumps(PAGE_SIZE + 1, options.before);
  const page = rows.slice(0, PAGE_SIZE);
  if (page.length === 0) return { dumps: [], nextBefore: null };

  const items = await store.itemsOf(page.map((row) => row.id));
  const bucketOrder = { today: 0, later: 1 } as const;
  const sorted = [...items].sort((a, b) => bucketOrder[a.bucket] - bucketOrder[b.bucket] || a.position - b.position);
  const titles = new Map<string, string[]>();
  for (const item of sorted) {
    const list = titles.get(item.dump_id) ?? [];
    list.push(item.title);
    titles.set(item.dump_id, list);
  }

  const dumps = page.map((row) => ({
    id: row.id,
    content: row.content,
    created_at: row.created_at,
    updated_at: row.updated_at,
    itemTitles: titles.get(row.id) ?? [],
  }));
  const last = page[page.length - 1];
  const nextBefore = rows.length > PAGE_SIZE ? { createdAt: last.created_at, id: last.id } : null;
  return { dumps, nextBefore };
}

/** Edycja treści zrzutu. Pozycji planu nie zmienia; `updated_at` ustawia trigger w bazie. */
export async function updateDump(id: string, input: unknown, store: DumpStore): Promise<ServiceResult> {
  if (!dumpId.safeParse(id).success) return error(404, DUMP_MESSAGES.notFound);
  const parsed = updateRequest.safeParse(input);
  if (!parsed.success) return error(400, MESSAGES.badDump);

  try {
    const updated = await store.updateContent(id, parsed.data.content);
    if (!updated) return error(404, DUMP_MESSAGES.notFound);
    return { status: 200, body: { id: updated.id, updated_at: updated.updated_at } };
  } catch (err) {
    logStoreError("dumps.update.failed", err);
    return error(500, DUMP_MESSAGES.updateFailed);
  }
}

/** Usunięcie zrzutu; jego pozycje usuwa kaskada w bazie. */
export async function deleteDump(id: string, store: DumpStore): Promise<ServiceResult> {
  if (!dumpId.safeParse(id).success) return error(404, DUMP_MESSAGES.notFound);

  try {
    if (!(await store.deleteDump(id))) return error(404, DUMP_MESSAGES.notFound);
    return { status: 200, body: { deleted: true } };
  } catch (err) {
    logStoreError("dumps.delete.failed", err);
    return error(500, DUMP_MESSAGES.deleteFailed);
  }
}
