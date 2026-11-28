import type { APIRoute } from "astro";

import { handleJson } from "@/lib/api-request";
import { runPlan } from "@/lib/plan-service";
import { supabaseStore } from "@/lib/plan-store";

// „Biorę to”: POST { dumpText, items } → ponowna walidacja → create_plan → { redirect: "/dzisiaj" }.
export const POST: APIRoute = (context) =>
  handleJson(context, (body, db, userId) => runPlan(body, { store: supabaseStore(db, userId) }));
