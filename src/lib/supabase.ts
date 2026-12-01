import { createServerClient, parseCookieHeader } from "@supabase/ssr";
import type { AstroCookies } from "astro";
import { SUPABASE_URL, SUPABASE_KEY } from "astro:env/server";

export function createClient(requestHeaders: Headers, cookies: AstroCookies) {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return null;
  }
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll() {
        return parseCookieHeader(requestHeaders.get("Cookie") ?? "");
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          cookies.set(name, value, options);
        });
      },
    },
    // Domyślnie @supabase/ssr ustawia httpOnly: false, więc wstrzyknięty skrypt (XSS) mógłby odczytać sesję
    // (przegląd PR S-03). Sesji nie czytamy w przeglądarce. Secure tylko w buildzie produkcyjnym:
    // `npm run dev` działa na http. Reszta opcji (sameSite: lax, path, maxAge) zostaje domyślna.
    cookieOptions: { httpOnly: true, secure: import.meta.env.PROD },
  });
}
