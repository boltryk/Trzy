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

const copyKey = (row: { title: string; due_date: string | null }) =>
  `${row.title.trim().toLowerCase()}|${row.due_date ?? ""}`;

interface Copy {
  id: string;
  dump_id: string;
  title: string;
  due_date: string | null;
  is_hard: boolean;
  day_key: string;
  status: string;
}

/**
 * Aktywne, świeże sprawy bez starszych kopii: ta sama sprawa (tytuł i data) z innego zrzutu jest widoczna raz,
 * w nowszej wersji (decyzja autora 24.12). Zrobiona nowsza też zasłania starszą, więc kopia nie wraca po odhaczeniu.
 * Dwie sprawy o tym samym tytule w jednym zrzucie to nie kopie: zostają obie.
 * `newestFirst` to aktywne i zrobione od najnowszego zrzutu; `shown` to sprawy widoczne wyżej na stronie.
 * Aktywna z `shown` zasłania każdą kopię, a zrobiona tylko starsze: sprawa wpisana jeszcze raz po odhaczeniu
 * jest do zrobienia i musi być widoczna.
 */
export function withoutOlderCopies<T extends Copy>(
  newestFirst: T[],
  day: string,
  shown: Pick<Copy, "id" | "dump_id" | "title" | "due_date" | "status">[] = [],
): T[] {
  const shownIds = new Set(shown.map((item) => item.id));
  const dumpOf = new Map<string, string>();
  for (const item of shown) {
    if (item.status === "active" && !dumpOf.has(copyKey(item))) dumpOf.set(copyKey(item), item.dump_id);
  }
  return newestFirst.filter((row) => {
    // Nieświeża kopia nie może zasłonić świeżej (np. starszej, wziętej ostatnio na dziś).
    if (!isFreshLater(row, day)) return false;
    const dump = dumpOf.get(copyKey(row));
    if (dump !== undefined && dump !== row.dump_id) return false;
    dumpOf.set(copyKey(row), row.dump_id);
    return row.status === "active" && !shownIds.has(row.id);
  });
}

/** To samo co `isFreshLater` jako filtr PostgREST (`.or(...)`); wartości to tylko daty liczone na serwerze. */
export const freshLaterFilter = (day: string) =>
  `day_key.gte.${laterCutoff(day)},due_date.gte.${day},and(is_hard.eq.true,due_date.not.is.null)`;
