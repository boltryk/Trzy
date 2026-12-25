import type { APIRoute } from "astro";

import { dayKey } from "@/lib/day";
import { handleJson } from "@/lib/api-request";
import { takeForToday } from "@/lib/items";
import { supabaseItemStore } from "@/lib/items-store";
import { withDayClock } from "@/lib/settings";
import { supabaseSettingsStore } from "@/lib/settings-store";

const MESSAGES = {
  signIn: "Zaloguj się, żeby wziąć pozycje na dziś.",
  unavailable: "Branie pozycji na dziś jest chwilowo niedostępne. Spróbuj za chwilę.",
};

// „Weź na dziś” (S-05): POST { itemIds } → { redirect }. Dzień liczy serwer, z początkiem dnia użytkownika.
// Bez GET: otwarcie adresu niczego nie zmienia (lekcja nr 1).
export const POST: APIRoute = (context) =>
  handleJson(context, MESSAGES, (body, db, userId) =>
    withDayClock(supabaseSettingsStore(db, userId), MESSAGES.unavailable, (clock) =>
      takeForToday(body, supabaseItemStore(db, userId), dayKey(new Date(), clock)),
    ),
  );
