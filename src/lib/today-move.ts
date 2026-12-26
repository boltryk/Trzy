// Limit 3 z fragments.ts, a nie z proposal.ts: tamten plik wciągnąłby zod do paczki przeglądarki.
import { MAX_MANUAL } from "./fragments";
import type { ItemStatus } from "./item-status";

// Przenoszenie spraw na „Dzisiaj” (S-12, FR-021): plan docelowy i ślad po ruchu. Bez Reacta i bez HTTP.
// Po zapisie strona wczytuje się od nowa, bo z planem zmienia się wszystko: nagłówek, etap, terminy, „Później”
// i karta z wczoraj. Liczy je serwer (dayView), a ślad w sessionStorage oddaje pasek „Cofnij” i miejsce na stronie.

export interface PlanRow {
  id: string;
  status: ItemStatus;
}

export interface Move {
  /** Plan docelowy w kolejności miejsc. */
  plan: string[];
  /** Zrobiona sprawa zeszła z listy, żeby zrobić miejsce (decyzja autora 26.12). */
  madeRoom: boolean;
}

export const withoutItem = (plan: PlanRow[], id: string): Move => ({
  plan: plan.filter((row) => row.id !== id).map((row) => row.id),
  madeRoom: false,
});

/** Na koniec planu; w pełnym ustępuje pierwsza zrobiona. null: trzy do zrobienia, więc trzeba zapytać o zamianę. */
export function withItem(plan: PlanRow[], id: string): Move | null {
  const ids = plan.map((row) => row.id);
  if (plan.length < MAX_MANUAL) return { plan: [...ids, id], madeRoom: false };
  const done = plan.find((row) => row.status === "done");
  return done ? { plan: [...ids.filter((other) => other !== done.id), id], madeRoom: true } : null;
}

/** Zamiana: nowa sprawa wchodzi dokładnie na miejsce odłożonej. */
export const swapItem = (plan: PlanRow[], outgoing: string, incoming: string): Move => ({
  plan: plan.map((row) => (row.id === outgoing ? incoming : row.id)),
  madeRoom: false,
});

/** Ślad po ruchu dla strony wczytanej od nowa. Tylko id, bez tytułów. */
export interface MoveTrace {
  kind: "today" | "later" | "undone" | "changed";
  itemId: string;
  madeRoom: boolean;
  /** Plan sprzed ruchu, do którego wraca „Cofnij”; null, gdy nie ma czego cofać. */
  undo: string[] | null;
  laterOpen: boolean;
  scrollY: number;
  at: number;
}

const KEY = "trzy:move:v1";
/** Starszy ślad to nie ten ruch (np. strona nie wczytała się po zapisie). */
const MAX_AGE_MS = 30_000;

type TraceStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function saveTrace(storage: TraceStorage, trace: Omit<MoveTrace, "at">, now = Date.now()): void {
  try {
    storage.setItem(KEY, JSON.stringify({ ...trace, at: now }));
  } catch {
    // Tryb prywatny albo pełny magazyn: ruch jest zapisany w bazie, zabraknie tylko paska „Cofnij”.
  }
}

/** Odczytuje ślad i od razu go usuwa. Dane niezaufane: zły kształt albo stary ślad → null. */
export function takeTrace(storage: TraceStorage, now: number): MoveTrace | null {
  try {
    const raw = storage.getItem(KEY);
    if (raw === null) return null;
    storage.removeItem(KEY);
    const value = JSON.parse(raw) as Partial<MoveTrace> | null;
    const ok =
      value !== null &&
      ["today", "later", "undone", "changed"].includes(String(value.kind)) &&
      typeof value.itemId === "string" &&
      typeof value.madeRoom === "boolean" &&
      (value.undo === null || (Array.isArray(value.undo) && value.undo.every((id) => typeof id === "string"))) &&
      typeof value.laterOpen === "boolean" &&
      typeof value.scrollY === "number" &&
      typeof value.at === "number" &&
      Math.abs(now - value.at) < MAX_AGE_MS;
    return ok ? (value as MoveTrace) : null;
  } catch {
    return null;
  }
}

export const PLAN_CHANGED_NOTE = "Plan zmienił się w międzyczasie. Oto aktualny.";

/** Tekst paska po ruchu. `isDue`: odłożona sprawa ma termin na dziś, więc stoi pod planem, a nie w „Później”. */
export function traceText(trace: Pick<MoveTrace, "kind" | "madeRoom">, isDue: boolean): string {
  switch (trace.kind) {
    case "today":
      return trace.madeRoom ? "Przeniesione na dziś. Zrobione robi miejsce." : "Przeniesione na dziś";
    case "later":
      return isDue ? "Odłożone pod plan, do „Z terminem na dziś”" : "Przeniesione do „Później”";
    case "undone":
      return "Cofnięte";
    case "changed":
      return PLAN_CHANGED_NOTE;
  }
}
