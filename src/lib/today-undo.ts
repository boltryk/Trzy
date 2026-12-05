// Stan odhaczania na /dzisiaj (S-04) bez Reacta i bez HTTP, żeby kolejność kroków miała testy jednostkowe.
// Zmiana jest optymistyczna: ekran zmienia się od razu, a przy błędzie wraca do stanu sprzed kliknięcia.
// Pasek „Cofnij” pamięta ostatnią akcję jako { itemId, previousStatus } zapisane PRZED wysłaniem żądania,
// więc „Cofnij” wysyła poprzedni status (a nie „przeciwieństwo bieżącego”): cofnięcie odznaczenia przywraca „done”.
// Pozycja z żądaniem w locie jest zablokowana (pending), żeby odpowiedzi w odwrotnej kolejności nie rozjechały
// ekranu z bazą (F3 z przeglądu planu). Bez liczników i czerwieni (reguła 2).

import type { ItemStatus } from "./item-status";

export const SAVE_ERROR = "Nie udało się zapisać. Spróbuj jeszcze raz.";

export interface LastAction {
  itemId: string;
  /** Status sprzed akcji — to wysyła „Cofnij”. */
  previousStatus: ItemStatus;
  /** Status po akcji — z niego tekst paska: „Zrobione” albo „Odznaczone”. */
  status: ItemStatus;
}

export interface TodayState {
  statuses: Partial<Record<string, ItemStatus>>;
  pending: Partial<Record<string, boolean>>;
  last: LastAction | null;
  message: string;
}

export type TodayAction =
  /** Kliknięcie pola (`undo: false`) albo „Cofnij” (`undo: true`): zmiana na ekranie przed żądaniem. */
  | { type: "start"; itemId: string; status: ItemStatus; undo: boolean }
  /** Odpowiedź serwera; `previousStatus` to stan sprzed tego żądania (do przywrócenia przy błędzie). */
  | { type: "settle"; itemId: string; ok: boolean; previousStatus: ItemStatus; undo: boolean };

export function initialTodayState(items: { id: string; status: ItemStatus }[]): TodayState {
  const statuses: Record<string, ItemStatus> = {};
  for (const item of items) statuses[item.id] = item.status;
  return { statuses, pending: {}, last: null, message: "" };
}

export const barLabel = (last: LastAction) => (last.status === "done" ? "Zrobione" : "Odznaczone");

export function todayReducer(state: TodayState, action: TodayAction): TodayState {
  const current = state.statuses[action.itemId];
  if (current === undefined) return state;

  if (action.type === "start") {
    if (state.pending[action.itemId]) return state;
    return {
      statuses: { ...state.statuses, [action.itemId]: action.status },
      pending: { ...state.pending, [action.itemId]: true },
      // Nowa akcja nadpisuje zapamiętaną; „Cofnij” jej nie zmienia, dopóki serwer nie potwierdzi.
      last: action.undo ? state.last : { itemId: action.itemId, previousStatus: current, status: action.status },
      message: "",
    };
  }

  const { [action.itemId]: _settled, ...pending } = state.pending;

  if (action.ok) {
    // Udane cofnięcie zamyka pasek; zwykła akcja zostawia go z „Cofnij”.
    const last = action.undo && state.last?.itemId === action.itemId ? null : state.last;
    return { ...state, pending, last };
  }

  // Błąd: ekran wraca do stanu sprzed żądania. Po nieudanym cofnięciu pasek zostaje, żeby dało się ponowić;
  // po nieudanej zwykłej akcji nie ma czego cofać.
  const last = !action.undo && state.last?.itemId === action.itemId ? null : state.last;
  return {
    statuses: { ...state.statuses, [action.itemId]: action.previousStatus },
    pending,
    last,
    message: SAVE_ERROR,
  };
}
