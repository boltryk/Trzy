import { expect, test } from "@playwright/test";

import { SAMPLE_DUMP } from "../src/lib/ai/mock-provider";
import { islandsReady, LATER_TITLES, reload, signIn, sortDump, takePlan, TODAY_TITLES } from "./helpers";

test("zrzut trafia do „Dzisiaj” dopiero po „Biorę to”", async ({ page }) => {
  await signIn(page);
  await sortDump(page);

  for (const title of TODAY_TITLES) await expect(page.getByText(title, { exact: true })).toBeVisible();

  await expect(page.getByText("Na dziś trzy, reszta poczeka w „Później”.")).toBeVisible();

  // Reguła 3: sama propozycja niczego nie zapisuje.
  await page.goto("/dzisiaj");
  await expect(page.getByText("Na dziś nie masz jeszcze planu.")).toBeVisible();

  // Szkic przetrwał wyjście ze strony, więc „Biorę to” dalej czeka.
  await page.goto("/");
  await islandsReady(page);
  await takePlan(page);
  await expect(page.getByTestId("today-item")).toHaveCount(3);
  for (const title of TODAY_TITLES) {
    await expect(page.getByTestId("today-item").filter({ hasText: title })).toHaveCount(1);
  }

  // Zapisany zrzut nie wraca jako szkic.
  await page.goto("/");
  await islandsReady(page);
  await expect(page.getByRole("textbox", { name: "Co masz teraz w głowie?" })).toHaveValue("");
});

test("odhaczenie i „Cofnij” zostają po odświeżeniu", async ({ page }) => {
  await signIn(page);
  await sortDump(page);
  await takePlan(page);
  const box = page.getByRole("checkbox", { name: TODAY_TITLES[1] });

  // Pole jest zablokowane do odpowiedzi serwera, więc „włączone” znaczy: zapis się skończył.
  await box.click();
  await expect(page.getByRole("status").filter({ hasText: "Zrobione" })).toBeVisible();
  await expect(box).toBeEnabled();
  await reload(page);
  await expect(box).toBeChecked();

  await box.click();
  await expect(page.getByRole("status").filter({ hasText: "Odznaczone" })).toBeVisible();
  await page.getByRole("button", { name: "Cofnij" }).click();
  await expect(page.getByRole("button", { name: "Cofnij" })).toHaveCount(0);
  await expect(box).toBeChecked();
  await reload(page);
  await expect(box).toBeChecked();
  await expect(page.getByTestId("today-item")).toHaveCount(3);
});

test("„Później” jest zwinięte, a odhaczona sprawa z niego znika", async ({ page }) => {
  await signIn(page);
  await sortDump(page);
  await takePlan(page);
  const later = page.getByTestId("later-section");
  const items = page.getByTestId("later-item");
  const [ticked, left] = LATER_TITLES;

  await expect(later).toBeVisible();
  await expect(items.first()).toBeHidden();
  await later.getByRole("heading", { name: "Później" }).click();
  await expect(items).toHaveCount(2);
  await expect(items.filter({ hasText: ticked })).toBeVisible();
  await expect(items.filter({ hasText: left })).toBeVisible();

  const box = page.getByRole("checkbox", { name: ticked });
  await box.click();
  await expect(box).toBeChecked();
  await expect(box).toBeEnabled();
  await reload(page);
  await expect(items.first()).toBeHidden();
  await later.getByRole("heading", { name: "Później" }).click();
  await expect(items).toHaveCount(1);
  await expect(items.filter({ hasText: left })).toBeVisible();
});

// Decyzja autora 25.12.2026 (S-16, wariant A): telefon też uprzedza, że nowy plan zastąpi obecny.
test("drugi plan tego dnia mówi, że zastąpi obecny, a pierwszy nie", async ({ page }) => {
  const note = page.getByText("Ten plan zastąpi obecny. Niezrobione sprawy poczekają w „Później”.");
  await signIn(page);
  await sortDump(page);
  await expect(note).toHaveCount(0);
  await takePlan(page);

  await page.goto("/");
  await islandsReady(page);
  await page.getByRole("textbox", { name: "Co masz teraz w głowie?" }).fill(SAMPLE_DUMP);
  await page.getByRole("button", { name: "Uporządkuj", exact: true }).click();
  await expect(note).toBeInViewport();
  await takePlan(page);
  await expect(page.getByTestId("today-item")).toHaveCount(3);
});
