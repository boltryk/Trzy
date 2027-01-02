import type { APIRoute } from "astro";

import { describeProvider, getJudge, getProvider } from "@/lib/ai";
import { handleJson } from "@/lib/api-request";
import { supabaseConsentStore } from "@/lib/consent-store";
import { MESSAGES, runProposal } from "@/lib/plan-service";
import { supabaseStore } from "@/lib/plan-store";
import { withDayClock } from "@/lib/settings";
import { supabaseSettingsStore } from "@/lib/settings-store";

// „Uporządkuj”: POST { dumpText } → { today, later, rejected, context }. Plan nie jest zapisywany (reguła 3).
// Bez zgody w bieżącej wersji → 403 { code: "consent_required" }, model nie jest wołany (S-09).
export const POST: APIRoute = (context) =>
  handleJson(
    context,
    { signIn: "Zaloguj się, żeby uporządkować dzień.", unavailable: MESSAGES.unavailable },
    (body, db, userId) =>
      withDayClock(supabaseSettingsStore(db, userId), MESSAGES.unavailable, (clock) =>
        runProposal(body, {
          store: supabaseStore(db, userId),
          consent: supabaseConsentStore(db, userId),
          provider: getProvider(clock),
          judge: getJudge(),
          clock,
          ...describeProvider(),
        }),
      ),
  );
