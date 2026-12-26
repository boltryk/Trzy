import { isDueByToday } from "./day";
// Limit 3 z fragments.ts, a nie z proposal.ts: tamten plik wciągnąłby zod do paczki przeglądarki.
import { MAX_MANUAL } from "./fragments";
import type { PlanDraftItem } from "./proposal";

// Poprawianie propozycji przed „Biorę to” (S-02, FR-007, FR-008). Czyste funkcje: ekran (DumpFlow) nimi przenosi,
// a serwer (validatePlan) tym samym `unconfirmedDeadline` sprawdza regułę 7, więc obie strony liczą tak samo.

export interface AdjustableProposal {
  today: PlanDraftItem[];
  later: PlanDraftItem[];
}

/** Tyle o sprawie wystarczy regule 7, więc działa tak samo dla nowych i dla tych z zapisanego planu (S-12). */
export type Deadline = Pick<PlanDraftItem, "is_hard" | "due_date" | "later_confirmed">;

/** Twardy termin na dziś albo miniony: do „Później” tylko po jawnym potwierdzeniu (reguła 7). */
export const isUrgent = (item: Deadline, day: string) =>
  item.is_hard && item.due_date !== null && isDueByToday(item.due_date, day);

export const isTodayFull = (proposal: { today: unknown[] }) => proposal.today.length >= MAX_MANUAL;

function asToday(item: PlanDraftItem & { waiting?: boolean }): PlanDraftItem {
  // Powrót na dziś kasuje potwierdzenie (następne odłożenie zapyta od nowa) i czekanie na miejsce (plan-merge.ts).
  const { later_confirmed: _confirmed, waiting: _waiting, ...rest } = item;
  return { ...rest, bucket: "today" };
}

function asLater(item: PlanDraftItem & { waiting?: boolean }, confirmed: boolean): PlanDraftItem {
  // Odłożona świadomie nie czeka już na miejsce: po zmianie planu nie może sama wrócić na dziś.
  const { waiting: _waiting, ...rest } = item;
  return { ...rest, bucket: "later", ...(confirmed ? { later_confirmed: true } : {}) };
}

/** Odłożona sprawa jest pierwsza w „Później”, żeby było widać, dokąd trafiła. */
export function moveToLater<T extends AdjustableProposal>(proposal: T, item: PlanDraftItem, confirmed: boolean): T {
  if (!proposal.today.includes(item)) return proposal;
  return {
    ...proposal,
    today: proposal.today.filter((other) => other !== item),
    later: [asLater(item, confirmed), ...proposal.later],
  };
}

/** Na koniec „Dzisiaj”. Przy pełnym planie nic nie zmienia (reguła 1): wtedy potrzebna jest zamiana. */
export function moveToToday<T extends AdjustableProposal>(proposal: T, item: PlanDraftItem): T {
  if (isTodayFull(proposal) || !proposal.later.includes(item)) return proposal;
  return {
    ...proposal,
    today: [...proposal.today, asToday(item)],
    later: proposal.later.filter((other) => other !== item),
  };
}

/** Zamiana przy pełnym planie: nowa sprawa wchodzi dokładnie na miejsce odłożonej. */
export function swapToday<T extends AdjustableProposal>(
  proposal: T,
  outgoing: PlanDraftItem,
  incoming: PlanDraftItem,
  confirmed: boolean,
): T {
  if (!proposal.today.includes(outgoing) || !proposal.later.includes(incoming)) return proposal;
  return {
    ...proposal,
    today: proposal.today.map((item) => (item === outgoing ? asToday(incoming) : item)),
    later: [asLater(outgoing, confirmed), ...proposal.later.filter((item) => item !== incoming)],
  };
}

/** Potwierdzenie sprawy, która już jest w „Później”. */
export function confirmLater<T extends AdjustableProposal>(proposal: T, item: PlanDraftItem): T {
  return { ...proposal, later: proposal.later.map((other) => (other === item ? asLater(item, true) : other)) };
}

/**
 * Pierwsza sprawa z terminem na dziś odłożona bez potwierdzenia, albo null.
 * Wyjątek: gdy „Dzisiaj” wypełniają same takie terminy, kolejne nie mają gdzie się zmieścić (reguła 1 przed 7).
 */
export function unconfirmedDeadline<T extends Deadline>(proposal: { today: T[]; later: T[] }, day: string): T | null {
  if (isTodayFull(proposal) && proposal.today.every((item) => isUrgent(item, day))) return null;
  return proposal.later.find((item) => isUrgent(item, day) && item.later_confirmed !== true) ?? null;
}
