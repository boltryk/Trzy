// „Dzień Trzy” (decyzja D7): doba zaczyna się o godzinie wybranej w Ustawieniach (B3), domyślnie o 4:00
// czasu Europe/Warsaw, a nie o północy, żeby zrzut wpisany o 1:30 w nocy należał jeszcze do mijającego dnia.
// Jedno źródło dla dziennego limitu, items.day_key i reguły twardego terminu.

/** Najpóźniejszy początek dnia; to samo ograniczenie ma `check` w tabeli user_settings. */
export const LATEST_DAY_START = 8;

/** Kiedy u danego użytkownika zaczyna się dzień. */
export interface DayClock {
  /** Pełna godzina 0–8 czasu Europe/Warsaw. */
  dayStart: number;
  /** Dzień trwający w chwili ostatniej zmiany godziny (`YYYY-MM-DD`); dzień nie cofa się przed tę datę. */
  notBefore: string | null;
}

/** Zegar kogoś, kto niczego nie zmieniał w Ustawieniach (brak wiersza w user_settings). */
export const DEFAULT_CLOCK: DayClock = { dayStart: 4, notBefore: null };

const warsawParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Warsaw",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});

const warsawClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Warsaw",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Dodaje `days` dni do daty `YYYY-MM-DD` (arytmetyka kalendarzowa, bez stref czasowych). */
export function addDays(day: string, days: number): string {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date + days)).toISOString().slice(0, 10);
}

function warsawDateAndHour(now: Date): { date: string; hour: number } {
  const parts = Object.fromEntries(warsawParts.formatToParts(now).map((p) => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
}

/** Data z kalendarza w Warszawie, bez granicy dnia (o 1:30 w nocy to już nowa data). */
export function calendarDay(now: Date): string {
  return warsawDateAndHour(now).date;
}

/**
 * Klucz dnia `YYYY-MM-DD` dla chwili `now`: data w Warszawie, a przed początkiem dnia użytkownika — dzień poprzedni.
 * Liczone na lokalnej godzinie, nie przez odjęcie godzin, bo w noc zmiany czasu doba ma 23 albo 25 godzin.
 *
 * Zmiana godziny w Ustawieniach nie cofa dnia: gdy dzisiejsza data już się zaczęła (`notBefore`), przesunięcie
 * granicy na później działa dopiero od jutra. Wynik nigdy nie wyprzedza kalendarza, także przy błędnym `notBefore`.
 * `clock` jest wymagany, żeby TypeScript wskazał każde miejsce, które pominęłoby ustawienie użytkownika.
 */
export function dayKey(now: Date, clock: DayClock): string {
  const { date, hour } = warsawDateAndHour(now);
  const started = hour >= clock.dayStart || (clock.notBefore !== null && clock.notBefore >= date);
  return started ? date : addDays(date, -1);
}

/**
 * Lokalna godzina `HH:MM` (zegar 24-godzinny) w Warszawie dla chwili `now`, np. do promptu (pora dnia, D6).
 * To godzina zegarowa, nie „godzina dnia Trzy”: o 1:30 w nocy zwraca „01:30”, choć dayKey to jeszcze dzień poprzedni.
 */
export function warsawTime(now: Date): string {
  const parts = Object.fromEntries(warsawClock.formatToParts(now).map((p) => [p.type, p.value]));
  return `${parts.hour}:${parts.minute}`;
}

/**
 * Czy termin wypada najpóźniej dziś. Termin, który już minął, też się liczy (decyzja autora w fazie 2 S-01:
 * przeterminowany twardy termin jest najpilniejszy), ale UI nie pokazuje „po terminie” (reguła 2).
 * Termin na jutro nie jest tu pilny: model rozróżnia zadanie przed terminem (dziś) od zdarzenia jutro
 * („Później”) — decyzja autora 29.11 przy prompcie v2 (proposal-quality).
 */
export function isDueByToday(due: string, today: string): boolean {
  return due <= today;
}
