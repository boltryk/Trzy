import { defineConfig, devices } from "@playwright/test";

// Testy klikania (F-02) na działającym serwerze z lokalnym Supabase i AI_PROVIDER=mock, jak `npm run smoke`.
// Celowo bez `trace`, `video` i `screenshot`: repo jest publiczne, a zapis sesji zawierałby ciasteczko logowania.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  // Zostawione przez pomyłkę `test.only` ominęłoby resztę testów, a CI i tak byłoby zielone.
  forbidOnly: Boolean(process.env.CI),
  // Bez powtórek: test, który przechodzi za drugim razem, ma być widoczny, a nie ukryty.
  retries: 0,
  reporter: "list",
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:4321",
    locale: "pl-PL",
    timezoneId: "Europe/Warsaw",
    trace: "off",
  },
  projects: [
    {
      name: "telefon",
      testIgnore: "**/desktop.spec.ts",
      // Wymiary, dotyk i skala telefonu, ale silnik Chromium. Safari sprawdzamy ręcznie na iPhonie.
      use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } },
    },
    {
      // Układ od 1024 px (S-16): boczna nawigacja i notatnik obok planu.
      name: "komputer",
      testMatch: "**/desktop.spec.ts",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
    },
  ],
});
