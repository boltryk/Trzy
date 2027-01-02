// Ekran zrzutu (uwagi Karoliny z testu S-03, 1.12): w każdym stanie jest dokładnie jedna główna akcja
// (jeden fioletowy przycisk), a tekst zrzutu zawsze da się poprawić. Czysta funkcja, żeby testy
// sprawdzały te reguły bez renderowania komponentu (DumpFlow tylko z niej korzysta).

// Limit 3 z fragments.ts, a nie z proposal.ts: tamten plik wciągnąłby zod do paczki przeglądarki.
import { MAX_MANUAL, truncate } from "./fragments";

/** Główna akcja ekranu: jedyny fioletowy przycisk. */
export type PrimaryAction = "sort" | "consent" | "accept" | "manual-save";

/** Jak wygląda „Uporządkuj”: główny, obrys („Uporządkuj ponownie”) albo ukryty. */
export type SortButton = "primary" | "secondary" | "hidden";

export interface DumpViewState {
  /** Otwarta karta zgody na AI. */
  askConsent: boolean;
  /** Gotowa propozycja modelu. */
  hasProposal: boolean;
  /** Lista fragmentów do ręcznego wyboru (tryb bez AI). */
  hasFragments: boolean;
  /** Użytkownik kliknął „Popraw tekst” przy gotowym wyniku. */
  editing: boolean;
}

export interface DumpView {
  primary: PrimaryAction;
  sortButton: SortButton;
  /** Pole tekstu zwinięte do ramki z „Popraw tekst”. */
  textCollapsed: boolean;
}

/** Stały opis pod nagłówkiem „Później”, w propozycji i na „Dzisiaj”: to osobna lista, a nie część planu (S-24). */
export const LATER_NOTE = "To nie na dziś. Może poczekać.";

/**
 * Opis pod „Później” w propozycji: limit 3 to sposób działania, a nie ucięcie (uwaga Karoliny, 5.12).
 * Bez liczby odłożonych spraw (reguła 2). Przy pustym „Dzisiaj” ekran ma już własne zdanie, więc tu nic.
 */
export function laterNote(todayCount: number, laterCount: number): string {
  if (laterCount === 0 || todayCount === 0) return "";
  return todayCount >= MAX_MANUAL ? "Na dziś trzy. Reszta może poczekać." : LATER_NOTE;
}

/** Opis pod otwartym „Później”, gdy nowa sprawa nie zmieściła się obok planu (S-12): co z nią zrobić. */
export const CROWDED_NOTE = "Na dziś są już trzy. Wybierz „Na dziś”, żeby którąś zamienić.";

/** Każdy tytuł skrócony osobno: przycięcie całego zdania schowałoby sprawy, których nie ma już na kartach. */
const MAX_NOTE_TITLE = 32;
const quoted = (titles: string[]) =>
  titles
    .map((title) => (title.length > MAX_NOTE_TITLE ? `„${truncate(title, MAX_NOTE_TITLE - 1)}…”` : `„${title}”`))
    .join(", ");

/** Zdanie przy „Biorę to”: co z nowych spraw nie weszło na dziś. Lista niżej bywa pod krawędzią ekranu telefonu. */
export const waitingNote = (titles: string[]) =>
  titles.length === 0 ? "" : `Na dziś są już trzy. W „Później” czeka: ${quoted(titles)}.`;

/** Zdanie przy „Biorę to”: zrobione z planu, które schodzą z „Dzisiaj”, bo nowe sprawy zajmują ich miejsca (S-12). */
export const makesRoomNote = (titles: string[]) =>
  titles.length === 0 ? "" : `Zrobione schodzi z listy i robi miejsce: ${quoted(titles)}.`;

/** Zdanie przy „Biorę to”: czego z tekstu nie ma w propozycji (S-25). Lista bywa na telefonie pod przyciskiem. */
export function leftOutNote(pieces: string[]): string {
  if (pieces.length === 0) return "";
  // Przy dłuższej liście bez wyliczania i bez liczby (reguła 2): pasek zasłoniłby karty.
  return pieces.length > 2 ? "Nie wszystko z Twojego tekstu tu jest." : `Nie ma tu: ${quoted(pieces)}.`;
}

/** Zdanie o kawałkach, które są nastrojem albo tłem (S-26): cytat w całości, żeby było widać ewentualną pomyłkę. */
export const contextNote = (pieces: string[]) =>
  pieces.length === 0
    ? ""
    : `Przeczytane, to nie ${pieces.length > 1 ? "sprawy" : "sprawa"}: ${pieces.map((piece) => `„${piece}”`).join(", ")}.`;

export function dumpView(state: DumpViewState): DumpView {
  // Karta zgody: jej przycisk jest jedyną główną akcją, drugi „Uporządkuj” pod nią znika (uwaga 1).
  if (state.askConsent) return { primary: "consent", sortButton: "hidden", textCollapsed: false };

  const result: PrimaryAction | null = state.hasProposal ? "accept" : state.hasFragments ? "manual-save" : null;
  if (!result) return { primary: "sort", sortButton: "primary", textCollapsed: false };

  // Gotowy wynik: główną akcją jest jego zapis, a tekst zwija się do ramki (uwaga 2).
  // Po „Popraw tekst” pole wraca, a „Uporządkuj ponownie” jest tylko obrysem.
  return state.editing
    ? { primary: result, sortButton: "secondary", textCollapsed: false }
    : { primary: result, sortButton: "hidden", textCollapsed: true };
}
