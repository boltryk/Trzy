import { dayKey, type DayClock } from "./day";
import type { DayItem, DayProposal } from "./plan-merge";

// Szkic zrzutu w przeglądarce (S-03, FR-004): tekst i propozycja przetrwają przeładowanie, przejście pod inny
// adres i zamknięcie karty przez system telefonu. Plik trafia do paczki klienta (wyspa DumpFlow i skrypt paska),
// więc bez zod i bez wartościowych importów z modułów z zod — tylko `import type` (wzorzec consent-text.ts, S-09).
// To, co leży w localStorage, to dane niezaufane: sprawdzamy kształt ręcznie, a serwer i tak waliduje
// propozycję drugi raz przy „Biorę to”. Błędy magazynu (tryb prywatny, pełny magazyn) nie przerywają pracy
// i nie są logowane (reguła 6: treść zrzutu nigdy nie trafia do logów).

export const DRAFT_PREFIX = "trzy:draft:v1:";

/**
 * Zdarzenie na `document` wysyłane przez „Wyloguj” tuż przed czyszczeniem szkiców: wyspa DumpFlow przestaje
 * wtedy zapisywać, żeby `pagehide` przy wylogowaniu nie odtworzył szkicu.
 */
export const SIGNOUT_EVENT = "trzy:signout";

/** Podzbiór `Storage`, żeby testy mogły podać magazyn w pamięci. */
export interface DraftStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  key(index: number): string | null;
  readonly length: number;
}

export interface Draft {
  text: string;
  proposal: DayProposal | null;
  /** Kawałki tekstu, których nie ma w propozycji (S-25). Bez pola, gdy nic nie zostało. */
  leftOut?: string[];
  /** Kawałki przeczytane jako nastrój albo tło (S-26). Bez pola, gdy ich nie ma. */
  context?: string[];
}

interface StoredDraft {
  text: string;
  proposal: DayProposal | null;
  /** Tekst, z którego powstał wynik (propozycja albo same listy kawałków). */
  proposalText: string | null;
  dayKey: string;
  leftOut?: unknown;
  context?: unknown;
}

const draftKey = (userId: string) => `${DRAFT_PREFIX}${userId}`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function isProposalItem(value: unknown): value is DayItem {
  return (
    isRecord(value) &&
    typeof value.title === "string" &&
    typeof value.next_action === "string" &&
    typeof value.source_text === "string" &&
    (value.bucket === "today" || value.bucket === "later") &&
    typeof value.is_hard === "boolean" &&
    (value.due_date === null || typeof value.due_date === "string") &&
    (value.later_confirmed === undefined || typeof value.later_confirmed === "boolean") &&
    // Sprawa z zapisanego planu (S-12); czy dalej w nim jest, sprawdza rejoinPlan.
    (value.plan_id === undefined || typeof value.plan_id === "string") &&
    (value.waiting === undefined || typeof value.waiting === "boolean")
  );
}

const isItemList = (value: unknown): value is DayItem[] => Array.isArray(value) && value.every(isProposalItem);

function isProposal(value: unknown): value is DayProposal {
  return isRecord(value) && isItemList(value.today) && isItemList(value.later);
}

function isStoredDraft(value: unknown): value is StoredDraft {
  return (
    isRecord(value) &&
    typeof value.text === "string" &&
    (value.proposal === null || isProposal(value.proposal)) &&
    (value.proposalText === null || typeof value.proposalText === "string") &&
    typeof value.dayKey === "string"
  );
}

/** Starszy szkic nie ma tych pól. Kawałek spoza tekstu serwer i tak by odrzucił, więc go nie pokazujemy. */
const readPieces = (value: unknown, text: string): string[] =>
  Array.isArray(value)
    ? value.filter((piece): piece is string => typeof piece === "string" && piece !== "" && text.includes(piece))
    : [];

function safeRemove(storage: DraftStorage, key: string): void {
  try {
    storage.removeItem(key);
  } catch {
    // Magazyn niedostępny: nic więcej nie zrobimy, strona działa dalej.
  }
}

/** Zapisuje szkic; pusty (same spacje) tekst usuwa szkic. Propozycja jest zapamiętana razem z tekstem i dniem. */
export function saveDraft(storage: DraftStorage, userId: string, draft: Draft, now: Date, clock: DayClock): void {
  if (draft.text.trim().length === 0) {
    clearDraft(storage, userId);
    return;
  }
  const { leftOut = [], context = [] } = draft;
  const stored: StoredDraft = {
    text: draft.text,
    proposal: draft.proposal,
    proposalText: draft.proposal || leftOut.length + context.length > 0 ? draft.text : null,
    dayKey: dayKey(now, clock),
    leftOut,
    context,
  };
  try {
    storage.setItem(draftKey(userId), JSON.stringify(stored));
  } catch {
    // Pełny magazyn albo tryb prywatny: szkic się nie zapisze, ale pole i propozycja zostają na stronie.
  }
}

/**
 * Odczytuje szkic użytkownika. Propozycja wraca tylko, gdy powstała z dokładnie tego tekstu i tego samego dnia
 * (`dayKey` z początkiem dnia użytkownika); inaczej wraca sam tekst. Uszkodzony wpis jest usuwany.
 */
export function loadDraft(storage: DraftStorage, userId: string, now: Date, clock: DayClock): Draft | null {
  const key = draftKey(userId);
  let raw: string | null;
  try {
    raw = storage.getItem(key);
  } catch {
    return null;
  }
  if (raw === null) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = undefined;
  }
  if (!isStoredDraft(parsed) || parsed.text.trim().length === 0) {
    safeRemove(storage, key);
    return null;
  }

  const resultValid = parsed.proposalText === parsed.text && parsed.dayKey === dayKey(now, clock);
  const leftOut = resultValid ? readPieces(parsed.leftOut, parsed.text) : [];
  const context = resultValid ? readPieces(parsed.context, parsed.text) : [];
  return {
    text: parsed.text,
    proposal: resultValid ? parsed.proposal : null,
    ...(leftOut.length > 0 ? { leftOut } : {}),
    ...(context.length > 0 ? { context } : {}),
  };
}

export function clearDraft(storage: DraftStorage, userId: string): void {
  safeRemove(storage, draftKey(userId));
}

/** Usuwa szkice wszystkich użytkowników w tej przeglądarce (wylogowanie, w S-08 „Usuń wszystkie dane”). */
export function clearAllDrafts(storage: DraftStorage): void {
  // Najpierw zbieramy klucze, potem usuwamy: usuwanie w trakcie przechodzenia przesuwa indeksy key(i).
  const keys: string[] = [];
  try {
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key?.startsWith(DRAFT_PREFIX)) keys.push(key);
    }
  } catch {
    // Magazyn niedostępny: usuwamy to, co zdążyliśmy zebrać.
  }
  for (const key of keys) safeRemove(storage, key);
}

/**
 * Pilnuje, żeby karta zapisywała szkic tylko wtedy, gdy sama coś zmieniła. Bez tego zamknięcie drugiej, nieruszanej
 * karty (`pagehide`) nadpisałoby szkic starszym tekstem z tej karty (przegląd PR S-03, porcja 2).
 */
export function createDirtyFlag(): { markChanged(): void; flushIfChanged(save: () => void): void } {
  let changed = false;
  return {
    markChanged() {
      changed = true;
    },
    flushIfChanged(save) {
      if (!changed) return;
      changed = false;
      save();
    },
  };
}
