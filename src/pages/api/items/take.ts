import type { APIRoute } from "astro";

import { dayKey } from "@/lib/day";
import { handleJson } from "@/lib/api-request";
import { takeForToday } from "@/lib/items";
import { supabaseItemStore } from "@/lib/items-store";

// „Weź na dziś” (S-05): POST { itemIds } → { redirect }. Dzień liczy serwer (granica 4:00 Europe/Warsaw).
// Bez GET: otwarcie adresu niczego nie zmienia (lekcja nr 1).
export const POST: APIRoute = (context) =>
  handleJson(
    context,
    {
      signIn: "Zaloguj się, żeby wziąć pozycje na dziś.",
      unavailable: "Branie pozycji na dziś jest chwilowo niedostępne. Spróbuj za chwilę.",
    },
    (body, db, userId) => takeForToday(body, supabaseItemStore(db, userId), dayKey(new Date())),
  );
