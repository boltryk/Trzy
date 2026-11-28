import type { APIRoute } from "astro";

import { describeProvider, getProvider } from "@/lib/ai";
import { handleJson } from "@/lib/api-request";
import { runProposal } from "@/lib/plan-service";
import { supabaseStore } from "@/lib/plan-store";

// „Uporządkuj”: POST { dumpText } → { today, later, rejected }. Plan nie jest zapisywany (reguła 3).
export const POST: APIRoute = (context) =>
  handleJson(context, (body, db, userId) =>
    runProposal(body, { store: supabaseStore(db, userId), provider: getProvider(), ...describeProvider() }),
  );
