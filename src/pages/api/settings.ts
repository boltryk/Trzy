import type { APIRoute } from "astro";

import { handleJson } from "@/lib/api-request";
import { setDayStart } from "@/lib/settings";
import { supabaseSettingsStore } from "@/lib/settings-store";

// Ustawienia (B3): POST { dayStart } → { dayStart, newDay }. Bez GET: stronę /ustawienia renderuje serwer.
export const POST: APIRoute = (context) =>
  handleJson(
    context,
    {
      signIn: "Zaloguj się, żeby zmienić ustawienia.",
      unavailable: "Zapisywanie ustawień jest chwilowo niedostępne. Spróbuj za chwilę.",
    },
    (body, db, userId) => setDayStart(body, { store: supabaseSettingsStore(db, userId) }),
  );
