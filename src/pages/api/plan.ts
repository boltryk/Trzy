import type { APIRoute } from "astro";

import { handleJson } from "@/lib/api-request";
import { runPlan } from "@/lib/plan-service";
import { supabaseStore } from "@/lib/plan-store";
import { withDayClock } from "@/lib/settings";
import { supabaseSettingsStore } from "@/lib/settings-store";

const MESSAGES = {
  signIn: "Zaloguj się, żeby zapisać plan.",
  unavailable: "Zapisywanie planu jest chwilowo niedostępne. Spróbuj za chwilę.",
};

// „Biorę to”: POST { dumpText, items, plan } → ponowna walidacja → change_plan → { redirect: "/dzisiaj" }.
export const POST: APIRoute = (context) =>
  handleJson(context, MESSAGES, (body, db, userId) =>
    withDayClock(supabaseSettingsStore(db, userId), MESSAGES.unavailable, (clock) =>
      runPlan(body, { store: supabaseStore(db, userId), clock }),
    ),
  );
