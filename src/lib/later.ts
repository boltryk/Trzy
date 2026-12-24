import { addDays } from "./day";

// „Później” (S-06, FR-013): kiedy sprawa jest jeszcze widoczna. Wiek liczymy przy odczycie, od day_key,
// bez zapisu przy otwarciu i bez crona (jak nowy dzień w S-05). Zrzut zostaje w historii.

/** Po tylu dniach sprawa bez ważnego terminu znika z „Później” bez komunikatu (reguła 2). */
export const LATER_DAYS = 14;

/** Najstarszy `day_key`, który jeszcze widać w „Później”. */
export const laterCutoff = (day: string) => addDays(day, -LATER_DAYS);

/**
 * Sprawa nie znika, gdy jest świeża, ma datę dziś lub później albo ma miniony twardy termin (reguła 7).
 * Lustro dla bazy: `freshLaterFilter`. Zmiana tutaj wymaga zmiany tam.
 */
export function isFreshLater(row: { day_key: string; due_date: string | null; is_hard: boolean }, day: string) {
  return row.day_key >= laterCutoff(day) || (row.due_date !== null && (row.due_date >= day || row.is_hard));
}

/** To samo co `isFreshLater` jako filtr PostgREST (`.or(...)`); wartości to tylko daty liczone na serwerze. */
export const freshLaterFilter = (day: string) =>
  `day_key.gte.${laterCutoff(day)},due_date.gte.${day},and(is_hard.eq.true,due_date.not.is.null)`;
