import { expect, test, type Page } from "@playwright/test";

import { reload, signIn } from "./helpers";

const DRAFT = "Zadzwonić do biblioteki";
const dumpBox = (page: Page) => page.getByRole("textbox", { name: "Co masz teraz w głowie?" });
const savedDrafts = (page: Page) =>
  page.evaluate(() => Object.keys(window.localStorage).filter((key) => key.startsWith("trzy:draft:")).length);

test("„Zostaję” i Esc zostawiają użytkownika i jego tekst", async ({ page }) => {
  await signIn(page);
  await dumpBox(page).fill(DRAFT);
  await expect.poll(() => savedDrafts(page)).toBe(1);

  const open = page.getByRole("button", { name: "Wyloguj" });
  const dialog = page.getByRole("dialog", { name: "Wylogować?" });
  await open.click();
  await expect(dialog.getByText("Niedokończony tekst zniknie z tej przeglądarki.")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Zostaję" })).toBeFocused();
  await dialog.getByRole("button", { name: "Zostaję" }).click();
  await expect(dialog).toBeHidden();

  await open.click();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();

  await reload(page);
  await expect(dumpBox(page)).toHaveValue(DRAFT);
});

test("„Wyloguj” w oknie wylogowuje i czyści szkic", async ({ page }) => {
  await signIn(page);
  await dumpBox(page).fill(DRAFT);
  // Strażnik: szkic naprawdę był zapisany, inaczej „0 szkiców” na końcu niczego by nie dowodziło (lekcja nr 7).
  await expect.poll(() => savedDrafts(page)).toBe(1);

  await page.getByRole("button", { name: "Wyloguj" }).click();
  await page.getByRole("dialog", { name: "Wylogować?" }).getByRole("button", { name: "Wyloguj" }).click();
  await expect(page).toHaveURL(/\/auth\/signin$/);
  await expect(page.getByText("Wpisz e-mail — wyślemy link do logowania.")).toBeVisible();
  expect(await savedDrafts(page)).toBe(0);

  await page.goto("/dzisiaj");
  await expect(page).toHaveURL(/\/auth\/signin$/);
});
