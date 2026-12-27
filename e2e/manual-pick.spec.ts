import { expect, test, type Page } from "@playwright/test";

import { islandsReady, signIn } from "./helpers";

// Wybór bez AI (FR-009) z części po przecinkach (S-14). Bez zgody na AI model nie jest wołany,
// więc „Nie teraz” prowadzi prosto do „Wybierz sam do 3 rzeczy”.

const LIST = "mleko, karma, telefon do mamy, spacer";

async function pickFrom(page: Page, text: string) {
  await page.getByRole("textbox", { name: "Co masz teraz w głowie?" }).fill(text);
  await page.getByRole("button", { name: "Uporządkuj", exact: true }).click();
  await page.getByRole("button", { name: "Nie teraz" }).click();
  await page.getByRole("button", { name: "Wybierz sam do 3 rzeczy" }).click();
}

const planTitles = (page: Page) => page.getByTestId("today-item").locator("p:first-child");
const box = (page: Page, name: string) => page.getByRole("checkbox", { name, exact: true });

test("części po przecinkach wchodzą do planu osobno, w kolejności z tekstu", async ({ page }) => {
  await signIn(page);
  await pickFrom(page, `${LIST}\nUmyć okna`);
  await box(page, "Umyć okna").check();
  await box(page, "telefon do mamy").check();
  await box(page, "karma").check();
  // Trzy rzeczy na dziś: czwarta jest zablokowana.
  await expect(box(page, "mleko")).toBeDisabled();
  await page.getByRole("button", { name: "Biorę te rzeczy" }).click();
  await expect(page).toHaveURL(/\/dzisiaj$/);
  await islandsReady(page);
  await expect(planTitles(page)).toHaveText(["karma", "telefon do mamy", "Umyć okna"]);
});

test("całe zdanie i jego części się wykluczają, więc lista może zostać jedną sprawą", async ({ page }) => {
  await signIn(page);
  await pickFrom(page, LIST);
  await box(page, "mleko").check();
  await box(page, "karma").check();
  await box(page, "spacer").check();
  await expect(box(page, "telefon do mamy")).toBeDisabled();

  await box(page, LIST).check();
  for (const part of ["mleko", "karma", "spacer"]) await expect(box(page, part)).not.toBeChecked();

  await box(page, "mleko").check();
  await expect(box(page, LIST)).not.toBeChecked();

  await box(page, LIST).check();
  await page.getByRole("button", { name: "Biorę te rzeczy" }).click();
  await expect(page).toHaveURL(/\/dzisiaj$/);
  await islandsReady(page);
  await expect(planTitles(page)).toHaveText([LIST]);
});
