import { z } from "astro/zod";

import { isDueByTomorrow } from "./day";

// Walidator propozycji (reguły 1, 4, 7 z AGENTS.md). Odpowiedź modelu i propozycja odesłana
// z przeglądarki przy „Biorę to” to dane niezaufane: najpierw schemat, potem pokrycie w zrzucie,
// potem reguły; dopiero wynik trafia do UI albo do bazy.

/** Limit „Dzisiaj”. Stała, nie konfiguracja (reguła 1); baza egzekwuje go drugi raz w create_plan. */
export const MAX_TODAY = 3;
const MAX_ITEMS = 30;

/**
 * Kształt pozycji wysyłany modelowi jako schemat JSON (tylko typy i wartości wyliczeniowe:
 * tryb strict u dostawców nie zawsze obsługuje minLength czy pattern).
 */
export const modelItemSchema = z.object({
  title: z.string(),
  next_action: z.string(),
  source_text: z.string(),
  bucket: z.enum(["today", "later"]),
  is_hard: z.boolean(),
  due_date: z.string().nullable(),
});
export const modelProposalSchema = z.object({ items: z.array(modelItemSchema) });

const isRealDate = (s: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
};

/** Ten sam kształt, ale z ograniczeniami, które sprawdzamy sami (nie ufamy, że model ich dotrzymał). */
const itemSchema = modelItemSchema.extend({
  title: z.string().trim().min(1).max(200),
  next_action: z.string().trim().min(1).max(300),
  source_text: z.string().trim().min(1).max(5000),
  due_date: z.string().refine(isRealDate, "due_date musi być datą YYYY-MM-DD").nullable(),
});
const proposalSchema = z.object({ items: z.array(itemSchema).max(MAX_ITEMS) });

export type ProposalItem = z.infer<typeof itemSchema>;

export interface ValidatedProposal {
  today: ProposalItem[];
  later: ProposalItem[];
  /** Ile pozycji odrzucono za brak pokrycia w zrzucie (sygnał jakości do ai_runs, bez treści). */
  rejected: number;
}

/** Odpowiedź, której nie da się odczytać jako propozycji. Komunikat bez treści odpowiedzi (reguła 6). */
export class InvalidProposalError extends Error {
  constructor() {
    super("Invalid proposal");
    this.name = "InvalidProposalError";
  }
}

/** Ujednolicenie do porównań: małe litery, ciągi białych znaków → jedna spacja; ogonki zostają. */
export function normalize(s: string): string {
  return s.toLowerCase().replace(/\s+/g, " ").trim();
}

function parse(raw: unknown): ProposalItem[] {
  let data = raw;
  if (typeof raw === "string") {
    try {
      data = JSON.parse(raw) as unknown;
    } catch {
      throw new InvalidProposalError();
    }
  }
  const result = proposalSchema.safeParse(data);
  if (!result.success) throw new InvalidProposalError();
  return result.data.items;
}

/**
 * Kolejność kroków ma znaczenie: schemat → pokrycie → pierwszeństwo twardych terminów → limit 3.
 * Obcięcie przed odrzuceniem mogłoby zostawić „Dzisiaj” niepełne, a obcięcie przed
 * pierwszeństwem — wyrzucić twardy termin na jutro na rzecz zwykłej pozycji.
 */
export function validateProposal(raw: unknown, dumpText: string, today: string): ValidatedProposal {
  // 1. Schemat (reguła 4)
  const items = parse(raw);

  // 2. Pokrycie: source_text musi występować w zrzucie (po ujednoliceniu)
  const dump = normalize(dumpText);
  const grounded = items.filter((item) => dump.includes(normalize(item.source_text)));
  const rejected = items.length - grounded.length;

  // 3. Pierwszeństwo: twarde terminy do jutra (także minione) z dowolnej listy,
  //    po rosnącym due_date, remis rozstrzyga kolejność w zrzucie (reguła 7)
  const isUrgent = (item: ProposalItem) =>
    item.is_hard && item.due_date !== null && isDueByTomorrow(item.due_date, today);
  const positionInDump = (item: ProposalItem) => dump.indexOf(normalize(item.source_text));
  const urgent = grounded
    .filter(isUrgent)
    .sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? "") || positionInDump(a) - positionInDump(b));
  const otherToday = grounded.filter((item) => !isUrgent(item) && item.bucket === "today");
  const otherLater = grounded.filter((item) => !isUrgent(item) && item.bucket === "later");

  // 4. Limit 3 (reguła 1): nadmiar trafia na początek „Później”, z zachowanym is_hard i due_date
  const candidates = [...urgent, ...otherToday];
  return {
    today: candidates.slice(0, MAX_TODAY).map((item) => ({ ...item, bucket: "today" as const })),
    later: [...candidates.slice(MAX_TODAY), ...otherLater].map((item) => ({ ...item, bucket: "later" as const })),
    rejected,
  };
}
