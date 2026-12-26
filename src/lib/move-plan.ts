import { z } from "astro/zod";

import { isUrgent } from "./adjust-proposal";
import { dayKey } from "./day";
import type { PlannedItem } from "./plan-merge";
import { PLAN_CHANGED, type PlanDeps, sameIds, type ServiceResult, StoreError } from "./plan-service";
import { MAX_TODAY } from "./proposal";

// „Na później”, „Na dziś” i „Cofnij” na „Dzisiaj” (S-12, FR-021), bez HTTP i bez Supabase. Przeglądarka wysyła plan,
// który widziała, i plan docelowy; to jedno wywołanie obsługuje odłożenie, wzięcie, zamianę i cofnięcie.
// Limit 3, własność pozycji i zgodność planu sprawdza drugi raz baza (change_plan) w jednej transakcji.

export const MOVE_MESSAGES = {
  badRequest: "Nie udało się przenieść sprawy. Odśwież stronę.",
  planChanged: "Plan na dziś zmienił się w międzyczasie. Sprawdź go i spróbuj jeszcze raz.",
  deadline: "Ta sprawa ma termin na dziś. Potwierdź, że chcesz ją odłożyć.",
  notFound: "Tej sprawy już nie ma. Sprawdź plan i spróbuj jeszcze raz.",
  failed: "Nie udało się zapisać. Spróbuj jeszcze raz.",
} as const;

const ids = z.array(z.guid()).max(MAX_TODAY);
const isUnique = (values: unknown[]) => new Set(values).size === values.length;

const moveRequest = z.object({
  /** Plan na ekranie i które jego sprawy były tam zrobione. */
  seen: ids,
  done: ids,
  /** Plan docelowy w kolejności miejsc. Czego w nim nie ma, idzie do „Później”. */
  plan: ids.refine(isUnique),
  /** Odłożone mimo terminu na dziś, z potwierdzeniem użytkownika (reguła 7). */
  confirmed: ids,
});

const refuse = (status: number, message: string, code?: string): ServiceResult => ({
  status,
  body: { error: message, ...(code ? { code } : {}) },
});

export async function movePlan(
  input: unknown,
  deps: PlanDeps & { store: Pick<PlanDeps["store"], "todayPlan" | "changePlan"> },
): Promise<ServiceResult> {
  const parsed = moveRequest.safeParse(input);
  if (!parsed.success) return refuse(400, MOVE_MESSAGES.badRequest);
  const { seen, done, plan, confirmed } = parsed.data;
  const changed = refuse(409, MOVE_MESSAGES.planChanged, "plan_changed");

  const today = dayKey((deps.now ?? (() => new Date()))(), deps.clock);
  try {
    const current = await deps.store.todayPlan(today);
    const idsOf = (items: PlannedItem[]) => items.map((item) => item.id);
    const doneNow = current.filter((item) => item.status === "done");
    if (!sameIds(idsOf(current), seen) || !sameIds(idsOf(doneNow), done)) return changed;

    // Reguła 7: zrobiona schodzi bez pytania, a niezrobiony termin na dziś tylko z potwierdzeniem.
    const unconfirmed = current.some(
      (item) =>
        item.status === "active" && !plan.includes(item.id) && isUrgent(item, today) && !confirmed.includes(item.id),
    );
    if (unconfirmed) return refuse(409, MOVE_MESSAGES.deadline, "deadline_unconfirmed");

    await deps.store.changePlan({
      day: today,
      seen,
      keep: plan.map((id, position) => ({ id, position })),
      dump: null,
    });
    return { status: 200, body: { ok: true } };
  } catch (err) {
    const code = err instanceof StoreError ? err.code : "unknown";
    if (code === PLAN_CHANGED) return changed;
    if (code === "P0002") return refuse(404, MOVE_MESSAGES.notFound, "not_found");
    // eslint-disable-next-line no-console -- celowy log samego kodu błędu do wrangler tail (reguła 6)
    console.warn("items.move.failed", { code });
    return refuse(500, MOVE_MESSAGES.failed);
  }
}
