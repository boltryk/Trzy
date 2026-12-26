import { expect, type Locator, test } from "@playwright/test";

import { SAMPLE_DUMP } from "../src/lib/ai/mock-provider";
import { islandsReady, LATER_TITLES, reload, signIn, sortDump, takePlan, TODAY_TITLES } from "./helpers";

test("zrzut trafia do „Dzisiaj” dopiero po „Biorę to”", async ({ page }) => {
  await signIn(page);
  await sortDump(page);

  for (const title of TODAY_TITLES) await expect(page.getByText(title, { exact: true })).toBeVisible();

  await expect(page.getByText("Na dziś trzy. Reszta może poczekać.")).toBeVisible();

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
  // Zwinięte „Później” samo mówi, że nie należy do planu (raport z 26.12).
  await expect(later.getByText("To nie na dziś. Może poczekać.")).toBeVisible();
  // Nazwa z drzewa dostępności przeglądarki: Playwright liczy ją po swojemu i nie widział, że Chrome jej nie ma.
  const browser = await page.context().newCDPSession(page);
  const { nodes } = await browser.send("Accessibility.getFullAXTree");
  expect(nodes.map((node) => node.name?.value as unknown)).toContain("Później To nie na dziś. Może poczekać.");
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

// Raport z 26.12 (S-24): najpierw wynik, potem własny tekst; nagłówek nie obiecuje trzech spraw, gdy jest ich mniej.
test("propozycja stoi nad wpisanym tekstem, a krótszy plan ma własny nagłówek", async ({ page }) => {
  await signIn(page);
  await sortDump(page);
  const text = page.getByTestId("dump-collapsed");
  const top = async (locator: Locator) => (await locator.boundingBox())?.y ?? Number.NaN;

  expect(await top(page.getByRole("heading", { name: "Dzisiaj" }))).toBeLessThan(await top(text));
  // Pytanie nad gotową odpowiedzią myliłoby; wraca razem z polem po „Popraw tekst”.
  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).toHaveText("Propozycja na dziś", { useInnerText: true });
  // W kolejności strony, nie na ekranie: „Biorę to” jest przyklejone, więc jego położenie nic nie mówi.
  const saveAndText = page.getByRole("button", { name: "Biorę to" }).or(text);
  expect(await saveAndText.evaluateAll((all) => all.map((el) => el.tagName))).toEqual(["BUTTON", "DIV"]);
  // Każda linia zrzutu w swoim wierszu, bez sklejania w jedno zdanie.
  expect((await text.locator("p").innerText()).split("\n").length).toBeGreaterThan(3);

  await page.getByRole("button", { name: "Popraw tekst" }).click();
  await expect(h1).toHaveText("Co masz teraz w głowie?", { useInnerText: true });

  await page.getByRole("button", { name: `Na później: ${TODAY_TITLES[1]}` }).click();
  await takePlan(page);
  await expect(page.getByTestId("today-item")).toHaveCount(2);
  await expect(page.getByRole("heading", { level: 1, name: "Twój plan na dziś" })).toBeVisible();
});
