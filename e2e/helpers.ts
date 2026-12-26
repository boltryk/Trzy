import { randomUUID } from "node:crypto";

import { expect, type Page } from "@playwright/test";

import { SAMPLE_DUMP } from "../src/lib/ai/mock-provider";

const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

// Scenariusz „valid” z MockProvider: te tytuły wracają dla SAMPLE_DUMP.
export const TODAY_TITLES = ["Wysłać raport kwartalny do Marty", "Odpisać Michałowi", "Kupić karmę dla Sadika"];
export const LATER_TITLES = ["Umówić przegląd auta", "Przeczytać artykuł o śnie"];

/**
 * Astro zdejmuje atrybut `ssr`, gdy wyspa React działa. Wcześniej kliknięcie trafia w sam HTML z serwera.
 */
export async function islandsReady(page: Page) {
  // Strona przychodzi w częściach: bez tego „zero czekających wysp” bywa prawdą, zanim wyspa jest w HTML.
  await page.waitForFunction(() => document.readyState === "complete");
  await expect(page.locator("astro-island[ssr]")).toHaveCount(0);
}

/** Jednorazowy kod z najnowszego maila; pusty, dopóki mail nie przyszedł. */
async function tokenFromMail(email: string): Promise<string> {
  const query = encodeURIComponent(`to:"${email}"`);
  const list = (await (await fetch(`${MAILPIT_URL}/api/v1/search?query=${query}`)).json()) as {
    messages?: { ID: string }[];
  };
  const id = list.messages?.[0]?.ID;
  if (!id) return "";
  const mail = (await (await fetch(`${MAILPIT_URL}/api/v1/message/${id}`)).json()) as { HTML?: string };
  return /token_hash=([^&"\s]+)/.exec(mail.HTML ?? "")?.[1] ?? "";
}

/** Logowanie jak u człowieka: formularz, mail, przycisk. Każdy test ma własnego użytkownika, więc nie dzielą danych. */
export async function signIn(page: Page) {
  const email = `e2e-${randomUUID()}@example.com`;
  await page.goto("/auth/signin");
  await islandsReady(page);
  await page.getByLabel("E-mail").fill(email);
  await page.getByRole("button", { name: "Wyślij mi link" }).click();
  await expect(page).toHaveURL(/\/auth\/check-email$/);

  let token = "";
  await expect
    .poll(async () => (token = await tokenFromMail(email)), { message: "mail z linkiem", timeout: 10_000 })
    .not.toBe("");
  await page.goto(`/auth/confirm?token_hash=${token}&type=email`);
  await page.getByRole("button", { name: "Tak, wchodzę" }).click();
  await expect(page.getByRole("heading", { name: "Co masz teraz w głowie?" })).toBeVisible();
  await islandsReady(page);
}

const SAMPLE_LINES = SAMPLE_DUMP.split("\n");
/** Linie SAMPLE_DUMP, z których MockProvider robi kolejne sprawy: trzy na dziś i dwie na później. */
export const [REPORT_LINE, REPLY_LINE, CAT_FOOD_LINE, CAR_LINE, ARTICLE_LINE] = SAMPLE_LINES;

/** Zrzut → zgoda na AI → propozycja. Zostawia ekran przed „Biorę to”. */
export async function sortDump(page: Page, text = SAMPLE_DUMP) {
  await page.getByRole("textbox", { name: "Co masz teraz w głowie?" }).fill(text);
  await page.getByRole("button", { name: "Uporządkuj", exact: true }).click();
  await page.getByRole("button", { name: "Zgadzam się i porządkuj" }).click();
  await expect(page.getByRole("button", { name: "Biorę to" })).toBeVisible();
}

/** Kolejny zrzut tego samego dnia (zgoda już jest). MockProvider daje sprawy tylko z linii, które są w tekście. */
export async function sortAnother(page: Page, ...lines: string[]) {
  await page.goto("/");
  await islandsReady(page);
  await page.getByRole("textbox", { name: "Co masz teraz w głowie?" }).fill(lines.join("\n"));
  await page.getByRole("button", { name: "Uporządkuj", exact: true }).click();
}

export async function takePlan(page: Page) {
  await page.getByRole("button", { name: "Biorę to" }).click();
  await expect(page).toHaveURL(/\/dzisiaj$/);
  await islandsReady(page);
}

export async function reload(page: Page) {
  await page.reload();
  await islandsReady(page);
}
