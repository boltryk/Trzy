import { MAX_TODAY } from "./proposal";

// Wybór pozycji na karcie „Z wczoraj możesz kontynuować” (S-05). Limit 3 pilnuje też baza (take_for_today);
// tutaj tylko po to, żeby nie dało się zaznaczyć czwartej pozycji (reguła 1).

/** Przełącza id w wyborze; nowa pozycja ponad limit jest ignorowana. Kolejność wyboru zostaje. */
export function toggleSelection(selected: string[], id: string, max: number = MAX_TODAY): string[] {
  if (selected.includes(id)) return selected.filter((value) => value !== id);
  if (selected.length >= max) return selected;
  return [...selected, id];
}
