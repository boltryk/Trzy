import { z } from "astro/zod";

// Druga, szybka ocena (S-26, decyzja autora 2.01.2027): czy kawałek tekstu, którego nie użyła żadna sprawa, to
// sprawa do zrobienia, czy nastrój albo tło („jestem dziś padnięty”). Model tylko wybiera odpowiedź z listy i podaje
// prawdopodobieństwo, niczego nie pisze.

/** Zwraca surową odpowiedź (`unknown`): to dane niezaufane (reguła 4), czyta je dopiero `readContext`. */
export interface ContextJudge {
  judge(pieces: string[]): Promise<unknown>;
}

/** Najwyżej tyle kawałków w jednym zapytaniu; reszta zostaje na zwykłej liście pominiętych. */
export const MAX_JUDGED = 30;

/**
 * Próg wysoki celowo: schowana sprawa kosztuje więcej niż nastrój na liście z „Dodaj”. W próbie po polsku
 * (context/changes/mood-not-lost/change.md) pojedyncze „śmieci” miało 0,83, a zdania o nastroju od 0,95.
 */
export const CONTEXT_THRESHOLD = 0.95;

/** Klucz pytania o kawałek; odpowiedź wraca pod tym samym kluczem. */
export const pieceKey = (index: number) => `p${String(index)}`;

const response = z.object({ answers: z.record(z.string(), z.unknown()) });
const answer = z.object({ probabilities: z.object({ context: z.number().min(0).max(1) }) });

/** Kawałki uznane na pewno za nastrój albo tło. Brak odpowiedzi albo zły kształt = kawałek zostaje pominięty jawnie. */
export function readContext(raw: unknown, pieces: string[]): string[] {
  const parsed = response.safeParse(raw);
  if (!parsed.success) return [];
  return pieces.filter((_, index) => {
    const one = answer.safeParse(parsed.data.answers[pieceKey(index)]);
    return one.success && one.data.probabilities.context >= CONTEXT_THRESHOLD;
  });
}
