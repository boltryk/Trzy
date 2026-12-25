import { describe, expect, it } from "vitest";

import { SIGNIN_MESSAGES, signInErrorMessage } from "./signin-error";

describe("signInErrorMessage", () => {
  it.each([
    ["limit maili", { code: "over_email_send_rate_limit", status: 429 }],
    ["limit żądań", { code: "over_request_rate_limit", status: 429 }],
    ["429 bez kodu", { status: 429 }],
    ["kod bez statusu", { code: "over_email_send_rate_limit" }],
  ])("%s → prośba o chwilę przerwy", (_name, error) => {
    expect(signInErrorMessage(error)).toBe(SIGNIN_MESSAGES.tooMany);
  });

  it.each([
    ["zły adres Supabase", { status: 404 }],
    ["awaria", { code: "unexpected_failure", status: 500 }],
    ["brak szczegółów", {}],
  ])("%s → zwykły błąd wysyłki", (_name, error) => {
    expect(signInErrorMessage(error)).toBe(SIGNIN_MESSAGES.failed);
  });
});
