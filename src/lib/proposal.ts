import { z } from "astro/zod";

import { isUrgent, unconfirmedDeadline, type Deadline } from "./adjust-proposal";

// Walidator propozycji (reguły 1, 4, 7 z AGENTS.md). Odpowiedź modelu i propozycja odesłana
// z przeglądarki przy „Biorę to” to dane niezaufane: najpierw schemat, potem pokrycie w zrzucie,
// potem reguły; dopiero wynik trafia do UI albo do bazy.

/** Limit „Dzisiaj”. Stała, nie konfiguracja (reguła 1); baza egzekwuje go drugi raz w change_plan. */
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
/**
 * Pozycja odesłana przy „Biorę to”: może nieść potwierdzenie odłożenia terminu (FR-008). Tylko tutaj, a nie
 * w itemSchema: odpowiedź modelu z takim polem je traci, bo model nie potwierdza za człowieka (reguły 3 i 4).
 */
const planItemSchema = itemSchema.extend({ later_confirmed: z.boolean().optional() });
/** Koperta sprawdzana w całości; pozycje osobno, żeby jedna wadliwa nie przekreślała reszty (F1, przegląd fazy 2). */
const envelopeSchema = z.object({ items: z.array(z.unknown()).max(MAX_ITEMS) });

/** Najmniej liter lub cyfr w `source_text`, żeby „.” czy „do” nie udawały cytatu ze zrzutu (F2, przegląd fazy 2). */
const MIN_SOURCE_CHARS = 3;

export type ProposalItem = z.infer<typeof itemSchema>;
export type PlanDraftItem = z.infer<typeof planItemSchema>;

export interface ValidatedProposal {
  today: ProposalItem[];
  later: ProposalItem[];
  /** Ile pozycji odrzucono: wadliwy schemat pozycji albo brak pokrycia w zrzucie (sygnał jakości do ai_runs, bez treści). */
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

function parse<T extends ProposalItem>(raw: unknown, schema: z.ZodType<T>): { items: T[]; invalid: number } {
  let data = raw;
  if (typeof raw === "string") {
    try {
      data = JSON.parse(raw) as unknown;
    } catch {
      throw new InvalidProposalError();
    }
  }
  const envelope = envelopeSchema.safeParse(data);
  if (!envelope.success) throw new InvalidProposalError();
  const items: T[] = [];
  for (const candidate of envelope.data.items) {
    const item = schema.safeParse(candidate);
    if (item.success) items.push(item.data);
  }
  return { items, invalid: envelope.data.items.length - items.length };
}

const hasContent = (s: string) => (s.match(/[\p{L}\p{N}]/gu) ?? []).length >= MIN_SOURCE_CHARS;

/** Pokrycie (reguła 4): `source_text` musi występować w zrzucie po ujednoliceniu. */
const isGrounded = (item: ProposalItem, dump: string) =>
  hasContent(item.source_text) && dump.includes(normalize(item.source_text));

/**
 * Kolejność kroków ma znaczenie: schemat → pokrycie → pierwszeństwo twardych terminów → limit 3
 * → ułożenie wybranych w kolejności modelu.
 * Obcięcie przed odrzuceniem mogłoby zostawić „Dzisiaj” niepełne, a obcięcie przed
 * pierwszeństwem — wyrzucić twardy termin na jutro na rzecz zwykłej pozycji.
 * Pierwszeństwo decyduje tylko, CO wchodzi do „Dzisiaj”; w JAKIEJ kolejności — decyduje model (D3).
 */
export function validateProposal(raw: unknown, dumpText: string, today: string): ValidatedProposal {
  // 1. Schemat (reguła 4): zła koperta → wyjątek, zła pozycja → odrzucona
  const { items, invalid } = parse(raw, itemSchema);

  // 2. Pokrycie: source_text musi występować w zrzucie (po ujednoliceniu)
  const dump = normalize(dumpText);
  const grounded = items.filter((item) => isGrounded(item, dump));
  const rejected = invalid + items.length - grounded.length;

  // 3. Pierwszeństwo: twarde terminy na dziś (także minione) z dowolnej listy,
  //    po rosnącym due_date, remis rozstrzyga kolejność w zrzucie (reguła 7). Termin na jutro
  //    zostaje tam, gdzie dał go model: zadanie przed terminem → dziś, zdarzenie jutro → „Później”.
  const urgentToday = (item: ProposalItem) => isUrgent(item, today);
  const positionInDump = (item: ProposalItem) => dump.indexOf(normalize(item.source_text));
  const urgent = grounded
    .filter(urgentToday)
    .sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? "") || positionInDump(a) - positionInDump(b));
  const otherToday = grounded.filter((item) => !urgentToday(item) && item.bucket === "today");
  const otherLater = grounded.filter((item) => !urgentToday(item) && item.bucket === "later");

  // 4. Limit 3 (reguła 1): nadmiar trafia na początek „Później”, z zachowanym is_hard i due_date
  const candidates = [...urgent, ...otherToday];

  // 5. Kolejność „Dzisiaj” (D3): wybrane pozycje w kolejności z odpowiedzi modelu, żeby lista
  //    odpowiadała przebiegowi dnia. Sortujemy dopiero po obcięciu — sortowanie przed nim
  //    zmieniłoby, które pozycje wchodzą do „Dzisiaj” (reguły 1 i 7). „Później” bez zmian.
  const positionInResponse = new Map(items.map((item, index) => [item, index]));
  const selected = candidates
    .slice(0, MAX_TODAY)
    .sort((a, b) => (positionInResponse.get(a) ?? 0) - (positionInResponse.get(b) ?? 0));
  return {
    today: selected.map((item) => ({ ...item, bucket: "today" as const })),
    later: [...candidates.slice(MAX_TODAY), ...otherLater].map((item) => ({ ...item, bucket: "later" as const })),
    rejected,
  };
}

export type CheckedPlan =
  | { ok: true; today: ProposalItem[]; later: ProposalItem[] }
  /** `limit`: ponad 3 na dziś (reguła 1); `deadline`: odłożony termin bez potwierdzenia (reguła 7). */
  | { ok: false; reason: "limit" | "deadline" };

/** Sprawy z zapisanego planu dnia przy dokładaniu (S-12); `later_confirmed` tylko z potwierdzenia użytkownika. */
export interface CurrentPlan {
  /** Zostają w „Dzisiaj”; zrobione też zajmują miejsce (reguła 1). */
  kept: { is_hard: boolean; due_date: string | null; status: string }[];
  putOff: { is_hard: boolean; due_date: string | null; later_confirmed: boolean }[];
}

/**
 * Plan z przeglądarki przy „Biorę to” (S-02): ten sam schemat i pokrycie co propozycja, ale podział i kolejność
 * ustalił człowiek, więc ich nie zmieniamy. Złamana reguła 1 albo 7 → odmowa, a nie ciche przestawienie.
 * Obie reguły liczą cały dzień: nowe sprawy razem z tym, co już jest w planie (`current`).
 */
export function validatePlan(
  raw: unknown,
  dumpText: string,
  today: string,
  current: CurrentPlan = { kept: [], putOff: [] },
): CheckedPlan {
  const dump = normalize(dumpText);
  const items = parse(raw, planItemSchema).items.filter((item) => isGrounded(item, dump));
  const plan = {
    today: items.filter((item) => item.bucket === "today"),
    later: items.filter((item) => item.bucket === "later"),
  };
  if (current.kept.length + plan.today.length > MAX_TODAY) return { ok: false, reason: "limit" };
  const toDo = current.kept.filter((item) => item.status === "active");
  const day = { today: [...toDo, ...plan.today], later: [...current.putOff, ...plan.later] };
  if (unconfirmedDeadline<Deadline>(day, today)) return { ok: false, reason: "deadline" };
  // Potwierdzenie jest tylko dla tej kontroli; do bazy nie trafia.
  const saved = ({ later_confirmed: _confirmed, ...item }: PlanDraftItem): ProposalItem => item;
  return { ok: true, today: plan.today.map(saved), later: plan.later.map(saved) };
}
