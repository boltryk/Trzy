import type { APIRoute } from "astro";

import { handleJson } from "@/lib/api-request";
import { movePlan } from "@/lib/move-plan";
import { supabaseStore } from "@/lib/plan-store";
import { withDayClock } from "@/lib/settings";
import { supabaseSettingsStore } from "@/lib/settings-store";

const MESSAGES = {
  signIn: "Zaloguj się, żeby zmienić plan.",
  unavailable: "Zmiana planu jest chwilowo niedostępna. Spróbuj za chwilę.",
};

// „Na później”, „Na dziś” i „Cofnij” na „Dzisiaj” (S-12): POST { seen, done, plan, confirmed } → { ok }.
// Bez GET: otwarcie adresu niczego nie zmienia (lekcja nr 1).
export const POST: APIRoute = (context) =>
  handleJson(context, MESSAGES, (body, db, userId) =>
    withDayClock(supabaseSettingsStore(db, userId), MESSAGES.unavailable, (clock) =>
      movePlan(body, { store: supabaseStore(db, userId), clock }),
    ),
  );
