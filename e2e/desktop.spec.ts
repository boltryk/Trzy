import { expect, test, type Page } from "@playwright/test";

import { SAMPLE_DUMP } from "../src/lib/ai/mock-provider";
import { islandsReady, reload, signIn, sortDump, takePlan, TODAY_TITLES } from "./helpers";

// Układ na komputer (S-16): boczna nawigacja, plan i notatnik na jednej stronie.

const notebook = (page: Page) => page.getByTestId("notebook");
const box = (page: Page) => page.getByRole("textbox", { name: "Co masz teraz w głowie?" });
const NOTE = "Ten plan zastąpi obecny. Niezrobione sprawy poczekają w „Później”.";

test("po logowaniu plan i notatnik są obok siebie, a „Biorę to” zapisuje plan", async ({ page }) => {
  await signIn(page);
  await expect(page).toHaveURL(/\/dzisiaj$/);
  await expect(page.getByRole("heading", { name: "Twoje trzy na dziś" })).toBeVisible();
  await expect(page.getByText("Wpisz obok, co masz w głowie.")).toBeVisible();

  const nav = page.getByRole("navigation", { name: "Główna nawigacja" });
  await expect(nav.getByRole("link")).toHaveText(["Dzisiaj", "Historia"]);

  await sortDump(page);
  // Reguła 3: propozycja jest tylko w notatniku, a pierwszy plan niczego nie zastępuje.
  await expect(notebook(page).getByText(TODAY_TITLES[0], { exact: true })).toBeVisible();
  await expect(page.getByTestId("today-item")).toHaveCount(0);
  await expect(page.getByText(NOTE)).toHaveCount(0);

  await takePlan(page);
  await expect(page.getByTestId("today-item")).toHaveCount(3);
  await expect(box(page)).toHaveValue("");
});

test("drugi plan tego dnia mówi, że zastąpi obecny", async ({ page }) => {
  await signIn(page);
  await sortDump(page);
  await takePlan(page);

  await box(page).fill(SAMPLE_DUMP);
  await expect(page.getByText(NOTE)).toHaveCount(0);
  await page.getByRole("button", { name: "Uporządkuj", exact: true }).click();
  const take = page.getByRole("button", { name: "Biorę to" });
  await expect(page.getByText(NOTE)).toBeInViewport();
  await expect(take).toHaveAccessibleDescription(NOTE);
  await expect(page.getByTestId("today-item")).toHaveCount(3);

  // Tak samo bez AI: tekst, którego model nie rozumie, daje wybór fragmentów.
  await page.getByRole("button", { name: "Popraw tekst" }).click();
  await box(page).fill("Umyć okna, podlać kwiaty");
  await page.getByRole("button", { name: "Uporządkuj", exact: true }).click();
  await page.getByRole("button", { name: "Wybierz sam do 3 rzeczy" }).click();
  await expect(page.getByRole("button", { name: "Biorę te rzeczy" })).toHaveAccessibleDescription(NOTE);
  await expect(page.getByText(NOTE)).toBeInViewport();
});

test("plan z innego okna nie znika bez uprzedzenia", async ({ page, context }) => {
  await signIn(page);
  await sortDump(page);

  // Szkic zapisuje się z opóźnieniem: druga karta otwarta wcześniej nie miałaby propozycji (padło w CI, PR #68).
  const draftHasProposal = () =>
    page.evaluate(
      (title) =>
        Object.keys(window.localStorage).some(
          (key) => key.startsWith("trzy:draft:") && window.localStorage.getItem(key)?.includes(title),
        ),
      TODAY_TITLES[0],
    );
  await expect.poll(draftHasProposal).toBe(true);

  // Druga karta zapisuje plan ze wspólnego szkicu; pierwsza dalej pokazuje pusty dzień.
  const other = await context.newPage();
  await other.goto("/dzisiaj");
  await islandsReady(other);
  await takePlan(other);
  await other.getByRole("checkbox", { name: TODAY_TITLES[0] }).click();
  await expect(other.getByRole("status").filter({ hasText: "Zrobione" })).toBeVisible();

  await page.getByRole("button", { name: "Biorę to" }).click();
  await expect(page.getByText(NOTE)).toBeInViewport();
  await expect(page.getByText("Na dziś jest już plan zapisany w innym oknie.")).toBeVisible();
  await reload(other);
  await expect(other.getByRole("checkbox", { name: TODAY_TITLES[0] })).toBeChecked();

  // Drugie kliknięcie jest już świadome.
  await takePlan(page);
  await expect(page.getByTestId("today-item")).toHaveCount(3);
  await expect(page.getByRole("checkbox", { name: TODAY_TITLES[0] })).not.toBeChecked();
});

test("pytanie z notatnika zostaje na ekranie po zwężeniu okna", async ({ page }) => {
  await signIn(page);
  await sortDump(page);
  await page.getByRole("button", { name: `Na później: ${TODAY_TITLES[0]}` }).click();
  const question = page.getByRole("dialog", { name: "Odłożyć mimo terminu?" });
  await expect(question).toBeVisible();

  await page.setViewportSize({ width: 820, height: 1180 });
  await expect(notebook(page)).toBeHidden();
  await expect(question).toBeVisible();
  await question.getByRole("button", { name: "Zostaw na dziś" }).click();
  await expect(question).toHaveCount(0);
  await page.getByRole("link", { name: "Wpisz", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("szkic z notatnika przetrwa przejście do Historii i z powrotem", async ({ page }) => {
  await signIn(page);
  await box(page).fill("Zadzwonić do biblioteki");
  await page.getByRole("link", { name: "Historia" }).click();
  await expect(page.getByRole("heading", { name: "Historia", level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "Dzisiaj", exact: true }).click();
  await islandsReady(page);
  await expect(box(page)).toHaveValue("Zadzwonić do biblioteki");

  // Zwężone okno to układ telefonu: „Wpisz” wraca i ma ten sam szkic.
  await page.setViewportSize({ width: 800, height: 800 });
  await expect(notebook(page)).toBeHidden();
  await page.getByRole("link", { name: "Wpisz", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await islandsReady(page);
  await expect(box(page)).toHaveValue("Zadzwonić do biblioteki");
});

test("cały dzień da się obsłużyć klawiaturą, w kolejności widocznej na ekranie", async ({ page }) => {
  await signIn(page);
  await sortDump(page);
  await takePlan(page);
  await reload(page);

  const focused = () =>
    page.evaluate(() => {
      const el = document.activeElement;
      const label = el?.getAttribute("aria-labelledby");
      const name = el?.getAttribute("aria-label") ?? (label ? document.getElementById(label)?.textContent : null);
      return (name ?? el?.textContent ?? "").trim();
    });
  const order: string[] = [];
  for (let i = 0; i < 13; i++) {
    await page.keyboard.press("Tab");
    order.push(await focused());
  }
  expect(order).toEqual([
    "Przejdź do treści",
    "Trzy",
    "Dzisiaj",
    "Historia",
    "Motyw jasny",
    "Motyw ciemny",
    "Ustawienia",
    "Wyloguj",
    ...TODAY_TITLES,
    "Później",
    "Co masz teraz w głowie?",
  ]);

  await page.keyboard.insertText(SAMPLE_DUMP);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(notebook(page).getByRole("heading", { name: "Dzisiaj" })).toBeFocused();

  // Fokus nie chowa się pod przyklejonym „Biorę to” (WCAG 2.4.11): w środku elementu jest on sam.
  await page.setViewportSize({ width: 1280, height: 560 });
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press("Tab");
    const visible = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el) return false;
      const { x, y, width, height } = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    });
    expect(visible, `fokus zasłonięty: ${await focused()}`).toBe(true);
  }
  await expect(page.getByRole("button", { name: "Biorę to" })).toBeFocused();
  // Tab w notatniku nie przewija planu obok.
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
