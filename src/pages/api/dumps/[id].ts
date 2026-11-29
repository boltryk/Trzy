import type { APIRoute } from "astro";

import { handleJson } from "@/lib/api-request";
import { deleteDump, updateDump } from "@/lib/dumps";
import { supabaseDumpStore } from "@/lib/dumps-store";

// Historia zrzutów: edycja i usunięcie przez JSON, z tymi samymi bramkami co /api/plan.
// Bez GET: otwarcie adresu niczego nie zmienia (lekcja „Nie zmieniaj stanu przy otwarciu linku”).

// „Zapisz zmiany”: PATCH { content } → { id, updated_at }.
export const PATCH: APIRoute = (context) =>
  handleJson(
    context,
    {
      signIn: "Zaloguj się, żeby zmienić zrzut.",
      unavailable: "Zmiana zrzutu jest chwilowo niedostępna. Spróbuj za chwilę.",
    },
    (body, db, userId) => updateDump(context.params.id ?? "", body, supabaseDumpStore(db, userId)),
  );

// „Usuń zrzut”: DELETE z ciałem {} (handleJson wymaga application/json) → { deleted: true }.
export const DELETE: APIRoute = (context) =>
  handleJson(
    context,
    {
      signIn: "Zaloguj się, żeby usunąć zrzut.",
      unavailable: "Usuwanie zrzutu jest chwilowo niedostępne. Spróbuj za chwilę.",
    },
    (_body, db, userId) => deleteDump(context.params.id ?? "", supabaseDumpStore(db, userId)),
  );
