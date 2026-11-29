import { z } from "astro/zod";

import { MAX_TODAY, modelProposalSchema } from "../proposal";
import type { ProposalInput } from "./provider";

// Prompt dla „Uporządkuj”. Model tylko proponuje: limit 3, pokrycie w zrzucie i twarde terminy
// i tak egzekwuje validateProposal (reguły 1 i 4), więc prompt może się mylić bez szkody dla użytkownika.

/** Schemat JSON odpowiedzi wyprowadzony z tego samego schematu zod co walidator — jedno źródło kształtu. */
export const RESPONSE_SCHEMA: Record<string, unknown> = (() => {
  const { $schema: _ignored, ...schema } = z.toJSONSchema(modelProposalSchema);
  return schema;
})();

const SYSTEM = `Jesteś asystentem dnia w aplikacji Trzy. Użytkownik wkleja wszystko, co ma w głowie.
Podziel ten tekst na osobne sprawy i zaproponuj, czym zająć się dziś.

Zasady:
- Każda sprawa to jedna pozycja z polami: title (krótko, po polsku), next_action (pierwszy, mały, fizyczny krok, który da się zacząć od razu), source_text, bucket, is_hard, due_date.
- source_text to fragment skopiowany dosłownie z tekstu użytkownika, bez poprawiania pisowni i bez parafrazy. Pozycja bez takiego fragmentu zostanie odrzucona.
- Nie wymyślaj spraw, których nie ma w tekście.
- bucket "today" dostaje najwyżej ${String(MAX_TODAY)} pozycje; pozostałe dostają "later".
- is_hard = true tylko dla terminu, którego nie da się przesunąć (spotkanie, oddanie pracy, opłata). due_date to wtedy data w formacie YYYY-MM-DD; w innym wypadku null.
- Nie twórz pozycji, które powtarzają sprawy z listy „Już w Później”.
- Pisz spokojnie i bez oceniania. Nie dodawaj komentarzy poza JSON.`;

/**
 * Wiadomości do modelu: tylko zrzut, data dnia, godzina w Warszawie i tytuły z „Później” —
 * bez e-maila i identyfikatorów (reguła 6). Godzina mówi modelowi, jaka jest pora dnia (D6).
 */
export function buildMessages(input: ProposalInput, today: string, time: string) {
  const later = input.laterTitles.length > 0 ? input.laterTitles.map((t) => `- ${t}`).join("\n") : "(pusto)";
  return [
    { role: "system" as const, content: SYSTEM },
    {
      role: "user" as const,
      content: `Data dnia: ${today}, godzina w Warszawie: ${time}\n\nJuż w Później:\n${later}\n\nTekst użytkownika:\n<<<\n${input.dumpText}\n>>>`,
    },
  ];
}
