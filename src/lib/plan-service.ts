import { z } from "astro/zod";

import { MAX_JUDGED, readContext, type ContextJudge } from "./ai/context-judge";
import { AIProviderError, type AIProvider } from "./ai/provider";
import { hasCurrentConsent, type ConsentStore } from "./consent";
import { CONSENT_REQUIRED_MESSAGE } from "./consent-text";
import { dayKey, type DayClock } from "./day";
import { leftOut } from "./fragments";
import type { PlannedItem } from "./plan-merge";
import { InvalidProposalError, MAX_TODAY, validatePlan, validateProposal, type ProposalItem } from "./proposal";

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
  /** Plan dnia, który „Dzisiaj” teraz pokazuje; pusta lista, gdy go nie ma. */
  todayPlan(day: string): Promise<PlannedItem[]>;
  /** Zmienia plan i zapisuje zrzut (gdy jest) w jednej transakcji. Plan inny niż `seen` → StoreError `PLAN_CHANGED`. */
  changePlan(change: PlanChange): Promise<void>;
}

/** Kod bazy (change_plan): plan zmienił się między odczytem a zapisem. */
export const PLAN_CHANGED = "55000";

export interface PlanChange {
  day: string;
  /** Nowy zrzut ze sprawami; null przy samym przenoszeniu na „Dzisiaj”. */
  dump: { content: string; items: PlanItem[] } | null;
  /** Id spraw, z których składał się plan na ekranie użytkownika. */
  seen: string[];
  /** Zapisane sprawy planu docelowego i ich miejsca; czego tu nie ma, idzie do „Później”. */
  keep: { id: string; position: number }[];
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
  /** Ocena pominiętych kawałków (S-26); null = bez niej. */
  judge: ContextJudge | null;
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
  planChanged: "Plan na dziś zmienił się w międzyczasie. Sprawdź go i zatwierdź jeszcze raz.",
  stalePage: "Na dziś jest już zapisany plan. Odśwież stronę; Twój tekst na niej zostanie.",
  saveFailed: "Nie udało się zapisać planu. Spróbuj jeszcze raz.",
  failed: "Coś poszło nie tak. Twój tekst zostaje w polu — spróbuj jeszcze raz.",
  consentRequired: CONSENT_REQUIRED_MESSAGE,
} as const;

const dumpText = z.string().trim().min(1).max(5000);
const proposalRequest = z.object({ dumpText });
const planRequest = z.object({
  dumpText,
  items: z.array(z.unknown()).max(30),
  // Plan, który widział użytkownik (S-12). Brak pola = strona otwarta przed tą zmianą: zapis przejdzie tylko
  // bez planu na dziś, bo tamten ekran nie pokazywał, co z nim będzie.
  plan: z
    .object({
      seen: z.array(z.guid()).max(MAX_TODAY),
      /** Które z nich były na ekranie zrobione: odznaczona w międzyczasie nie może zejść z listy bez słowa. */
      done: z.array(z.guid()).max(MAX_TODAY),
      keep: z
        .array(
          z.object({
            id: z.guid(),
            position: z
              .number()
              .int()
              .min(0)
              .max(MAX_TODAY - 1),
          }),
        )
        .max(MAX_TODAY),
      /** Odłożone z planu mimo terminu na dziś, z potwierdzeniem użytkownika (reguła 7). */
      confirmed: z.array(z.guid()).max(MAX_TODAY),
    })
    .refine(
      ({ seen, keep }) =>
        new Set(keep.map((item) => item.id)).size === keep.length &&
        new Set(keep.map((item) => item.position)).size === keep.length &&
        keep.every((item) => seen.includes(item.id)),
    )
    .optional(),
});

const error = (status: number, message: string): ServiceResult => ({ status, body: { error: message } });

function logStoreError(label: string, err: unknown) {
  const code = err instanceof StoreError ? err.code : "unknown";
  // eslint-disable-next-line no-console -- celowy log samego kodu błędu do wrangler tail
  console.warn(label, { code });
}

/**
 * Kawałki, których nie użyła żadna sprawa, a które na pewno są nastrojem albo tłem (S-26). To dodatek do gotowej
 * propozycji: każdy błąd daje pustą listę, a ekran pokazuje te kawałki jako pominięte, z „Dodaj” (S-25).
 */
async function contextPieces(judge: ContextJudge | null, dump: string, items: ProposalItem[]): Promise<string[]> {
  // Bez żadnej sprawy ekran nie pokazuje listy pominiętych, więc nie ma czego oceniać.
  if (!judge || items.length === 0) return [];
  try {
    const sources = items.map((item) => item.source_text);
    const pieces = leftOut(dump, sources).slice(0, MAX_JUDGED);
    return pieces.length === 0 ? [] : readContext(await judge.judge(pieces), pieces);
  } catch (err) {
    // eslint-disable-next-line no-console -- celowy log samego rodzaju błędu do wrangler tail
    console.warn("plan.context.failed", { kind: err instanceof AIProviderError ? err.kind : "unknown" });
    return [];
  }
}

/** „Uporządkuj”: zgoda → limit → dostawca → walidacja → ocena pominiętych. Zapisuje tylko metadane w ai_runs, nigdy planu ani treści. */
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
  let answeredAt: number | null = null;
  let run: Pick<AiRun, "outcome" | "rejected_count">;
  try {
    const raw = await deps.provider.propose({ dumpText: parsed.data.dumpText, laterTitles });
    answeredAt = now().getTime();
    const proposal = validateProposal(raw, parsed.data.dumpText, today);
    const context = await contextPieces(deps.judge, parsed.data.dumpText, [...proposal.today, ...proposal.later]);
    result = { status: 200, body: { ...proposal, context } };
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
      // Czas samego modelu z kolumny `model`, bez drugiej oceny.
      latency_ms: Math.max(0, (answeredAt ?? now().getTime()) - started),
      ...run,
    });
  } catch (err) {
    // Propozycję i tak oddajemy; to jedno uporządkowanie poza licznikiem.
    logStoreError("plan.record_run.failed", err);
  }
  return result;
}

export const sameIds = (a: string[], b: string[]) => a.length === new Set(b).size && b.every((id) => a.includes(id));

/** Nowe sprawy na dziś zajmują wolne miejsca po kolei, obok tych, które zostają z planu. */
function withPositions(today: ProposalItem[], later: ProposalItem[], taken: number[]): PlanItem[] {
  const free = Array.from({ length: MAX_TODAY }, (_, place) => place).filter((place) => !taken.includes(place));
  return [
    ...today.map((item, index) => ({ ...item, position: free[index] })),
    ...later.map((item, position) => ({ ...item, position })),
  ];
}

/**
 * „Biorę to”: dane z przeglądarki są niezaufane, więc walidujemy je ponownie, z bieżącym dniem.
 * Podział ustalił użytkownik (S-02): serwer go nie poprawia, tylko odmawia, gdy łamie regułę 1 albo 7.
 * Nowe sprawy dołączają do planu dnia (S-12). Gdy plan jest inny niż ten, który widział użytkownik (np. zmienił go
 * na telefonie), serwer odmawia i oddaje bieżący plan; to samo sprawdza baza w chwili zapisu.
 * Odmowa z powodu terminu podaje `day`, bo przeglądarka mogła liczyć dzień ze starej godziny (B3).
 */
export async function runPlan(input: unknown, deps: PlanDeps): Promise<ServiceResult> {
  const parsed = planRequest.safeParse(input);
  if (!parsed.success) return error(400, MESSAGES.badDump);
  const {
    dumpText: content,
    items,
    plan: { seen, done, keep, confirmed } = { seen: [], done: [], keep: [], confirmed: [] },
  } = parsed.data;

  const changed = (plan: PlannedItem[]): ServiceResult =>
    parsed.data.plan
      ? { status: 409, body: { error: MESSAGES.planChanged, code: "plan_changed", plan } }
      : { status: 409, body: { error: MESSAGES.stalePage, code: "plan_changed" } };

  const today = dayKey((deps.now ?? (() => new Date()))(), deps.clock);
  try {
    const current = await deps.store.todayPlan(today);
    const idsOf = (items: PlannedItem[]) => items.map((item) => item.id);
    const doneNow = current.filter((item) => item.status === "done");
    if (!sameIds(idsOf(current), seen) || !sameIds(idsOf(doneNow), done)) return changed(current);

    const stays = new Set(keep.map((item) => item.id));
    const plan = validatePlan({ items }, content, today, {
      kept: current.filter((item) => stays.has(item.id)),
      // Zrobiona schodzi z listy bez pytania o termin, bo nie ma już czego pilnować.
      putOff: current
        .filter((item) => !stays.has(item.id) && item.status === "active")
        .map((item) => ({ ...item, later_confirmed: confirmed.includes(item.id) })),
    });
    if (!plan.ok) {
      return plan.reason === "limit"
        ? { status: 422, body: { error: MESSAGES.tooMany, code: "too_many_today" } }
        : { status: 409, body: { error: MESSAGES.deadline, code: "deadline_unconfirmed", day: today } };
    }
    if (plan.today.length + plan.later.length === 0) return error(422, MESSAGES.nothingToSave);

    await deps.store.changePlan({
      day: today,
      dump: {
        content,
        items: withPositions(
          plan.today,
          plan.later,
          keep.map((item) => item.position),
        ),
      },
      seen,
      keep,
    });
  } catch (err) {
    if (err instanceof StoreError && err.code === PLAN_CHANGED) {
      // Ktoś zapisał między naszym odczytem a zapisem: oddajemy to, co jest teraz.
      try {
        return changed(await deps.store.todayPlan(today));
      } catch (readErr) {
        logStoreError("plan.reread.failed", readErr);
        return error(500, MESSAGES.saveFailed);
      }
    }
    logStoreError("plan.create.failed", err);
    return error(500, MESSAGES.saveFailed);
  }
  return { status: 200, body: { redirect: "/dzisiaj" } };
}
