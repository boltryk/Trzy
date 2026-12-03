import type { APIRoute } from "astro";

import { handleJson } from "@/lib/api-request";
import { setItemStatus } from "@/lib/items";
import { supabaseItemStore } from "@/lib/items-store";

// Odhaczanie pozycji „Dzisiaj” przez JSON, z tymi samymi bramkami co /api/plan.
// Bez GET: otwarcie adresu niczego nie zmienia (lekcja „Nie zmieniaj stanu przy otwarciu linku”).

// Pole przy pozycji i „Cofnij”: PATCH { status: "active" | "done" } → { id, status }.
export const PATCH: APIRoute = (context) =>
  handleJson(
    context,
    {
      signIn: "Zaloguj się, żeby odhaczyć albo odznaczyć pozycję.",
      unavailable: "Odhaczanie jest chwilowo niedostępne. Spróbuj za chwilę.",
    },
    (body, db, userId) => setItemStatus(context.params.id ?? "", body, supabaseItemStore(db, userId)),
  );
