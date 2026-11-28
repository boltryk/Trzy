// „Dzień Trzy” (decyzja D7): doba zaczyna się o 4:00 czasu Europe/Warsaw, nie o północy,
// żeby zrzut wpisany o 1:30 w nocy należał jeszcze do mijającego dnia.
// Jedno źródło dla dziennego limitu, items.day_key i reguły twardego terminu.

const DAY_START_HOUR = 4;

const warsawParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Warsaw",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});

/** Dodaje `days` dni do daty `YYYY-MM-DD` (arytmetyka kalendarzowa, bez stref czasowych). */
export function addDays(day: string, days: number): string {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date + days)).toISOString().slice(0, 10);
}

/**
 * Klucz dnia `YYYY-MM-DD` dla chwili `now`: lokalna data w Warszawie, a przed 4:00 — dzień poprzedni.
 * Liczone na lokalnej godzinie, nie przez odjęcie 4 h, bo w noc zmiany czasu doba ma 23 albo 25 godzin.
 */
export function dayKey(now: Date): string {
  const parts = Object.fromEntries(warsawParts.formatToParts(now).map((p) => [p.type, p.value]));
  const localDay = `${parts.year}-${parts.month}-${parts.day}`;
  return Number(parts.hour) < DAY_START_HOUR ? addDays(localDay, -1) : localDay;
}

/**
 * Czy termin wypada najpóźniej jutro. Termin, który już minął, też się liczy (decyzja autora w fazie 2:
 * przeterminowany twardy termin jest najpilniejszy), ale UI nie pokazuje „po terminie” (reguła 2).
 */
export function isDueByTomorrow(due: string, today: string): boolean {
  return due <= addDays(today, 1);
}
