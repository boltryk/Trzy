import type { APIRoute } from "astro";

import { deleteAllData } from "@/lib/account";
import { supabaseAccountStore } from "@/lib/account-store";
import { handleJson } from "@/lib/api-request";

// „Usuń wszystkie dane” (S-08): usunięcie konta z kaskadą i wylogowanie, z tymi samymi bramkami co /api/consent.
// Bez GET: otwarcie adresu niczego nie zmienia (lekcja „Nie zmieniaj stanu przy otwarciu linku”).

// „Tak, usuń wszystko”: DELETE z ciałem {} (handleJson wymaga application/json) → { deleted: true }.
export const DELETE: APIRoute = (context) =>
  handleJson(
    context,
    {
      signIn: "Zaloguj się, żeby usunąć swoje dane.",
      unavailable: "Usuwanie danych jest chwilowo niedostępne. Spróbuj za chwilę.",
    },
    (_body, db) => deleteAllData(supabaseAccountStore(db)),
  );
