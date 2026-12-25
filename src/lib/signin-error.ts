// Komunikat po nieudanej wysyłce magic linku (G-2). Limit wysyłki to nie awaria: Supabase wysyła do jednej osoby
// najwyżej jeden link na minutę i ma limit maili na godzinę dla całej aplikacji; oba dają 429.

export const SIGNIN_MESSAGES = {
  tooMany: "Za dużo próśb o link w krótkim czasie. Sprawdź, czy mail już nie przyszedł, albo spróbuj za kilka minut.",
  failed: "Nie udało się wysłać linku. Spróbuj ponownie za chwilę.",
} as const;

const RATE_LIMIT_CODES = new Set(["over_email_send_rate_limit", "over_request_rate_limit"]);

export function signInErrorMessage(error: { code?: string; status?: number }): string {
  const limited = error.status === 429 || (error.code !== undefined && RATE_LIMIT_CODES.has(error.code));
  return limited ? SIGNIN_MESSAGES.tooMany : SIGNIN_MESSAGES.failed;
}
