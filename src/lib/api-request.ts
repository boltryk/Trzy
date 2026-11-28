import type { APIContext } from "astro";
import type { SupabaseClient } from "@supabase/supabase-js";

import { MESSAGES, type ServiceResult } from "./plan-service";
import { createClient } from "./supabase";

// Wspólne bramki endpointów JSON: sesja → typ treści → klient Supabase → JSON; dalej logika z plan-service.

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export async function handleJson(
  context: APIContext,
  handler: (body: unknown, db: SupabaseClient, userId: string) => Promise<ServiceResult>,
): Promise<Response> {
  const user = context.locals.user;
  if (!user) return json(401, { error: "Zaloguj się, żeby uporządkować dzień." });

  // Tylko application/json: formularz z innej strony (text/plain) nie przejdzie bez zapytania CORS.
  if (!context.request.headers.get("Content-Type")?.startsWith("application/json")) {
    return json(415, { error: "Nieobsługiwany format żądania." });
  }

  const db = createClient(context.request.headers, context.cookies);
  if (!db) return json(503, { error: MESSAGES.unavailable });

  let body: unknown;
  try {
    body = await context.request.json();
  } catch {
    return json(400, { error: MESSAGES.badDump });
  }

  const result = await handler(body, db, user.id);
  return json(result.status, result.body);
}
