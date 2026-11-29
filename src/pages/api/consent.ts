import type { APIRoute } from "astro";

import { handleJson } from "@/lib/api-request";
import { acceptConsent, withdrawConsent } from "@/lib/consent";
import { supabaseConsentStore } from "@/lib/consent-store";

// Zgoda na wysyłanie tekstu do AI (S-09): zapis i wycofanie przez JSON, z tymi samymi bramkami co /api/plan.
// Bez GET: otwarcie adresu niczego nie zmienia (lekcja „Nie zmieniaj stanu przy otwarciu linku”).

// „Zgadzam się”: POST { version } → { version }; inna wersja niż bieżąca → 409.
export const POST: APIRoute = (context) =>
  handleJson(
    context,
    {
      signIn: "Zaloguj się, żeby wyrazić zgodę.",
      unavailable: "Zapisywanie zgody jest chwilowo niedostępne. Spróbuj za chwilę.",
    },
    (body, db, userId) => acceptConsent(body, supabaseConsentStore(db, userId)),
  );

// „Wycofaj zgodę”: DELETE z ciałem {} (handleJson wymaga application/json) → { withdrawn: true }.
export const DELETE: APIRoute = (context) =>
  handleJson(
    context,
    {
      signIn: "Zaloguj się, żeby wycofać zgodę.",
      unavailable: "Wycofywanie zgody jest chwilowo niedostępne. Spróbuj za chwilę.",
    },
    (_body, db, userId) => withdrawConsent(supabaseConsentStore(db, userId)),
  );
