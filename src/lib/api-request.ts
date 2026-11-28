import type { APIContext } from "astro";
import type { SupabaseClient } from "@supabase/supabase-js";

import { MESSAGES, type ServiceResult } from "./plan-service";
import { createClient } from "./supabase";

// Wspólne bramki endpointów JSON: sesja → typ treści → rozmiar → klient Supabase → JSON; dalej logika z plan-service.

/** Zrzut ma najwyżej 5000 znaków; 64 KB to zapas na JSON i pozycje, a nie miejsce na parsowanie megabajtów (F2). */
const MAX_BODY_BYTES = 64 * 1024;

/** Komunikaty bramek nazwane akcją, którą kliknął użytkownik (lekcja „Nazywaj element jego akcją”, F4). */
export interface GateMessages {
  signIn: string;
  unavailable: string;
}

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export async function handleJson(
  context: APIContext,
  messages: GateMessages,
  handler: (body: unknown, db: SupabaseClient, userId: string) => Promise<ServiceResult>,
): Promise<Response> {
  const user = context.locals.user;
  if (!user) return json(401, { error: messages.signIn });

  // Tylko application/json: formularz z innej strony (text/plain) nie przejdzie bez zapytania CORS.
  if (!context.request.headers.get("Content-Type")?.startsWith("application/json")) {
    return json(415, { error: "Nieobsługiwany format żądania." });
  }

  if (Number(context.request.headers.get("Content-Length") ?? 0) > MAX_BODY_BYTES) {
    return json(413, { error: MESSAGES.badDump });
  }

  const db = createClient(context.request.headers, context.cookies);
  if (!db) return json(503, { error: messages.unavailable });

  let body: unknown;
  try {
    body = await context.request.json();
  } catch {
    return json(400, { error: MESSAGES.badDump });
  }

  const result = await handler(body, db, user.id);
  return json(result.status, result.body);
}
