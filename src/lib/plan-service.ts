import { z } from "astro/zod";

import { AIProviderError, type AIProvider } from "./ai/provider";
import { hasCurrentConsent, type ConsentStore } from "./consent";
import { CONSENT_REQUIRED_MESSAGE } from "./consent-text";
import { dayKey, type DayClock } from "./day";
import { InvalidProposalError, validatePlan, validateProposal, type ProposalItem } from "./proposal";

// Logika „Uporządkuj” i „Biorę to” bez HTTP i bez Supabase: endpointy w src/pages/api/ tylko
// tłumaczą żądanie i odpowiedź, a baza jest za interfejsem PlanStore (adapter: plan-store.ts).
// Dzięki temu limit, mapowanie błędów i zapis ai_runs mają testy jednostkowe.

/** Uporządkowań na użytkownika na dzień Trzy (`dayKey`). Ochrona kosztu przed pętlą lub nadużyciem. */
export const DAILY_LIMIT = 20;

/** Operacje na danych użytkownika. Każda działa przez RLS, w imieniu zalogowanego użytkownika. */
export interface PlanStore {
  countRunsOn(day: string): Promise<number>;
  /** Do 30 tytułów aktywnych pozycji z „Później”, najnowsze najpierw. */
  laterTitles(day: string): Promise<string[]>;
  recordRun(run: AiRun): Promise<void>;
  /** Czy na ten dzień jest już plan, który „Dzisiaj” pokazuje. */
  hasPlan(day: string): Promise<boolean>;
  createPlan(content: string, day: string, items: PlanItem[]): Promise<void>;
}

export interface AiRun {
  day_key: string;
  provider: string;
  model: string | null;
  latency_ms: number;
  outcome: "ok" | "rejected" | "error";
  rejected_count: number;
}

export type PlanItem = ProposalItem & { position: number };

/** Błąd bazy z samym kodem; treści i szczegółów nie przenosimy (reguła 6, F3 z przeglądu fazy 1). */
export class StoreError extends Error {
  constructor(readonly code: string) {
    super(`Store error ${code}`);
    this.name = "StoreError";
  }
}

export interface ServiceResult {
  status: number;
  body: Record<string, unknown>;
}

export interface ProposalDeps {
  store: PlanStore;
  /** Zgoda na wysyłanie tekstu do AI (S-09); bez niej model nie jest wołany. */
  consent: ConsentStore;
  provider: AIProvider;
  providerName: string;
  model: string | null;
  /** Początek dnia użytkownika (B3); endpoint czyta go przez `withDayClock`. */
  clock: DayClock;
  now?: () => Date;
}

export interface PlanDeps {
  store: PlanStore;
  clock: DayClock;
  now?: () => Date;
}

export const MESSAGES = {
  badDump: "Wpisz od 1 do 5000 znaków.",
  limit: "Na dziś wystarczy porządkowania. Wróć jutro — Twój tekst zostaje w polu.",
  unavailable: "Porządkowanie jest chwilowo niedostępne. Twój tekst zostaje w polu — spróbuj za chwilę.",
  invalid: "Nie udało się ułożyć propozycji. Twój tekst zostaje w polu — spróbuj jeszcze raz.",
  nothingToSave: "Nie ma czego zapisać. Uporządkuj tekst jeszcze raz.",
  tooMany: "Na dziś mieszczą się trzy sprawy. Odłóż jedną i spróbuj jeszcze raz.",
  deadline: "W „Później” jest sprawa z terminem na dziś. Weź ją na dziś albo odłóż jeszcze raz.",
  planExists: "Na dziś jest już plan zapisany w innym oknie. Na razie nic się nie zmieniło.",
  saveFailed: "Nie udało się zapisać planu. Spróbuj jeszcze raz.",
  failed: "Coś poszło nie tak. Twój tekst zostaje w polu — spróbuj jeszcze raz.",
  consentRequired: CONSENT_REQUIRED_MESSAGE,
} as const;

const dumpText = z.string().trim().min(1).max(5000);
const proposalRequest = z.object({ dumpText });
const planRequest = z.object({
  dumpText,
  items: z.array(z.unknown()).max(30),
  // `false` = ekran nie pokazał zdania o zastąpieniu planu (S-16). Brak pola = strona otwarta przed tą zmianą, bez sprawdzania.
  replaces_plan: z.boolean().optional(),
});

const error = (status: number, message: string): ServiceResult => ({ status, body: { error: message } });

function logStoreError(label: string, err: unknown) {
  const code = err instanceof StoreError ? err.code : "unknown";
  // eslint-disable-next-line no-console -- celowy log samego kodu błędu do wrangler tail
  console.warn(label, { code });
}

/** „Uporządkuj”: zgoda → limit → dostawca → walidacja. Zapisuje tylko metadane w ai_runs, nigdy planu ani treści. */
export async function runProposal(input: unknown, deps: ProposalDeps): Promise<ServiceResult> {
  const parsed = proposalRequest.safeParse(input);
  if (!parsed.success) return error(400, MESSAGES.badDump);

  // Zgoda przed licznikiem: odmowa nie zużywa limitu i nie zapisuje ai_runs (S-09, FR-015).
  let consented: boolean;
  try {
    consented = await hasCurrentConsent(deps.consent);
  } catch (err) {
    // Bez odczytu zgody nie wiemy, czy wolno wysłać tekst: odmawiamy (fail closed).
    logStoreError("plan.consent.failed", err);
    return error(503, MESSAGES.unavailable);
  }
  if (!consented) return { status: 403, body: { error: MESSAGES.consentRequired, code: "consent_required" } };

  const now = deps.now ?? (() => new Date());
  const today = dayKey(now(), deps.clock);

  let runsToday: number;
  try {
    runsToday = await deps.store.countRunsOn(today);
  } catch (err) {
    // Bez licznika nie wiemy, czy limit nie jest przekroczony: odmawiamy (fail closed).
    logStoreError("plan.count_runs.failed", err);
    return error(503, MESSAGES.unavailable);
  }
  if (runsToday >= DAILY_LIMIT) return error(429, MESSAGES.limit);

  let laterTitles: string[] = [];
  try {
    laterTitles = await deps.store.laterTitles(today);
  } catch (err) {
    // Tytuły tylko pomagają uniknąć duplikatów; bez nich propozycja nadal ma sens.
    logStoreError("plan.later_titles.failed", err);
  }

  const started = now().getTime();
  let result: ServiceResult;
  let run: Pick<AiRun, "outcome" | "rejected_count">;
  try {
    const raw = await deps.provider.propose({ dumpText: parsed.data.dumpText, laterTitles });
    const proposal = validateProposal(raw, parsed.data.dumpText, today);
    result = { status: 200, body: { ...proposal } };
    run = { outcome: "ok", rejected_count: proposal.rejected };
  } catch (err) {
    if (err instanceof InvalidProposalError) {
      result = error(502, MESSAGES.invalid);
      run = { outcome: "rejected", rejected_count: 0 };
    } else if (err instanceof AIProviderError) {
      result = error(503, MESSAGES.unavailable);
      run = { outcome: "error", rejected_count: 0 };
    } else {
      // Nieoczekiwany błąd też liczy się do limitu (F3, przegląd fazy 3); w logu tylko nazwa błędu.
      // eslint-disable-next-line no-console -- celowy log samej nazwy błędu do wrangler tail
      console.warn("plan.proposal.failed", { name: err instanceof Error ? err.name : "unknown" });
      result = error(500, MESSAGES.failed);
      run = { outcome: "error", rejected_count: 0 };
    }
  }

  try {
    await deps.store.recordRun({
      day_key: today,
      provider: deps.providerName,
      model: deps.model,
      latency_ms: Math.max(0, now().getTime() - started),
      ...run,
    });
  } catch (err) {
    // Propozycję i tak oddajemy; to jedno uporządkowanie poza licznikiem.
    logStoreError("plan.record_run.failed", err);
  }
  return result;
}

/**
 * „Biorę to”: dane z przeglądarki są niezaufane, więc walidujemy je ponownie, z bieżącym dniem.
 * Podział ustalił użytkownik (S-02): serwer go nie poprawia, tylko odmawia, gdy łamie regułę 1 albo 7.
 * Tak samo odmawia, gdy ekran nie wiedział o planie na dziś (np. z telefonu), a zapis by go zastąpił (S-16).
 * Odmowa z powodu terminu podaje `day`, bo przeglądarka mogła liczyć dzień ze starej godziny (B3).
 */
export async function runPlan(input: unknown, deps: PlanDeps): Promise<ServiceResult> {
  const parsed = planRequest.safeParse(input);
  if (!parsed.success) return error(400, MESSAGES.badDump);

  const today = dayKey((deps.now ?? (() => new Date()))(), deps.clock);
  const plan = validatePlan({ items: parsed.data.items }, parsed.data.dumpText, today);
  if (!plan.ok) {
    return plan.reason === "limit"
      ? { status: 422, body: { error: MESSAGES.tooMany, code: "too_many_today" } }
      : { status: 409, body: { error: MESSAGES.deadline, code: "deadline_unconfirmed", day: today } };
  }
  if (plan.today.length + plan.later.length === 0) return error(422, MESSAGES.nothingToSave);

  const items: PlanItem[] = [
    ...plan.today.map((item, position) => ({ ...item, position })),
    ...plan.later.map((item, position) => ({ ...item, position })),
  ];
  try {
    if (parsed.data.replaces_plan === false && (await deps.store.hasPlan(today))) {
      return { status: 409, body: { error: MESSAGES.planExists, code: "plan_exists" } };
    }
    await deps.store.createPlan(parsed.data.dumpText, today, items);
  } catch (err) {
    logStoreError("plan.create.failed", err);
    return error(500, MESSAGES.saveFailed);
  }
  return { status: 200, body: { redirect: "/dzisiaj" } };
}
