import { expect, test, type Page } from "@playwright/test";

import { SAMPLE_DUMP } from "../src/lib/ai/mock-provider";
import { LATER_NOTE } from "../src/lib/dump-view";
import { islandsReady, reload, signIn, sortDump, takePlan, TODAY_TITLES } from "./helpers";

// Układ na komputer (S-16, układ F): górny pasek, pole koloru po lewej, jedno miejsce działania po prawej.

const box = (page: Page) => page.getByRole("textbox", { name: "Co masz teraz w głowie?" });
const h1 = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });
const stage = (page: Page, name: string) => page.locator(`[data-stage="${name}"]`);
const DONE = "Na dziś zrobione. Reszta może poczekać.";

test("od pustego dnia do planu: pole koloru mówi, na jakim jesteś etapie", async ({ page }) => {
  await signIn(page);
  await expect(page).toHaveURL(/\/$/);
  const nav = page.getByRole("navigation", { name: "Główna nawigacja" });
  await expect(nav.getByRole("link")).toHaveText(["Wpisz", "Dzisiaj", "Historia"]);

  // Dzień bez planu: jeden nagłówek i jeden przycisk, bez powtórzeń z telefonu.
  await nav.getByRole("link", { name: "Dzisiaj" }).click();
  await expect(h1(page, "Na dziś nie masz jeszcze planu")).toBeVisible();
  await expect(page.getByText("Na dziś nie masz jeszcze planu.", { exact: true })).toBeHidden();
  await page.getByRole("link", { name: "Wpisz, co masz w głowie" }).click();
  await expect(page).toHaveURL(/\/$/);
  await islandsReady(page);

  await sortDump(page);
  await expect(stage(page, "proposal")).toBeVisible();
  await expect(h1(page, "Propozycja na dziś")).toBeVisible();
  await expect(page.locator("[data-stage-slot]").getByTestId("dump-collapsed")).toContainText("Kupić karmę dla Sadika");

  // „Popraw tekst” wraca do pisania; propozycja zostaje, dopóki tekst się nie zmieni.
  await page.getByRole("button", { name: "Popraw tekst" }).click();
  await expect(stage(page, "start")).toBeVisible();
  await expect(box(page)).toBeFocused();
  await expect(box(page)).toHaveValue(SAMPLE_DUMP);

  await takePlan(page);
  await expect(h1(page, "Twoje trzy na dziś")).toBeVisible();
  await expect(page.getByTestId("today-item")).toHaveCount(3);
});

test("zdanie na koniec dnia pojawia się dopiero, gdy wszystko jest zrobione", async ({ page }) => {
  await signIn(page);
  await sortDump(page);
  // Raport z terminem na dziś idzie poza plan: „wszystko zrobione” liczy też „Z terminem na dziś”.
  await page.getByRole("button", { name: `Na później: ${TODAY_TITLES[0]}` }).click();
  await page.getByRole("button", { name: "Odłóż", exact: true }).click();
  await takePlan(page);
  await expect(page.getByTestId("today-item")).toHaveCount(2);

  for (const title of [...TODAY_TITLES].reverse()) {
    await expect(page.getByText(DONE)).toBeHidden();
    const check = page.getByRole("checkbox", { name: title });
    await check.click();
    await expect(check).toBeEnabled();
  }
  await expect(page.getByText(DONE)).toBeVisible();
  await expect(stage(page, "done")).toBeVisible();
  await reload(page);
  await expect(page.getByText(DONE)).toBeVisible();

  await page.getByRole("checkbox", { name: TODAY_TITLES[1] }).click();
  await expect(page.getByText(DONE)).toBeHidden();
});

test("zwężenie okna w połowie pracy niczego nie gubi", async ({ page }) => {
  await signIn(page);
  await sortDump(page);
  await page.getByRole("button", { name: `Na później: ${TODAY_TITLES[0]}` }).click();
  const question = page.getByRole("dialog", { name: "Odłożyć mimo terminu?" });
  await expect(question).toBeVisible();

  await page.setViewportSize({ width: 820, height: 1180 });
  await expect(question).toBeVisible();
  await question.getByRole("button", { name: "Zostaw na dziś" }).click();
  await expect(question).toHaveCount(0);

  // Układ telefonu: ten sam nagłówek, a ramka z tekstem pod propozycją, tylko raz.
  await expect(h1(page, "Propozycja na dziś")).toBeVisible();
  await expect(page.getByTestId("dump-collapsed")).toHaveCount(1);
  await page.getByRole("button", { name: "Popraw tekst" }).click();
  await expect(box(page)).toHaveValue(SAMPLE_DUMP);
});

test("szkic przetrwa przejście do Historii i z powrotem", async ({ page }) => {
  await signIn(page);
  await box(page).fill("Zadzwonić do biblioteki");
  await page.getByRole("link", { name: "Historia" }).click();
  await expect(h1(page, "Historia")).toBeVisible();
  await page.getByRole("link", { name: "Wpisz", exact: true }).click();
  await islandsReady(page);
  await expect(box(page)).toHaveValue("Zadzwonić do biblioteki");
});

test("cały dzień da się obsłużyć klawiaturą, w kolejności widocznej na ekranie", async ({ page }) => {
  const focused = () =>
    page.evaluate(() => {
      const el = document.activeElement;
      const label = el?.getAttribute("aria-labelledby");
      const name = el?.getAttribute("aria-label") ?? (label ? document.getElementById(label)?.innerText : null);
      return (name ?? el?.textContent ?? "").trim();
    });
  const tab = async (times: number) => {
    const order: string[] = [];
    for (let i = 0; i < times; i++) {
      await page.keyboard.press("Tab");
      order.push(await focused());
    }
    return order;
  };
  const BAR = [
    "Przejdź do treści",
    "Trzy",
    "Wpisz",
    "Dzisiaj",
    "Historia",
    "Motyw jasny",
    "Motyw ciemny",
    "Ustawienia",
    "Wyloguj",
  ];

  await signIn(page);
  await reload(page);
  expect(await tab(BAR.length + 1)).toEqual([...BAR, "Co masz teraz w głowie?"]);
  // Pięć znanych spraw i jeden kawałek, którego AI nie użyło: jego „Dodaj” stoi w kolejności przed „Biorę to” (S-25).
  await page.keyboard.insertText([...SAMPLE_DUMP.split("\n").slice(0, 5), "umyć okna"].join("\n"));
  expect(await tab(2)).toEqual(["Uporządkuj", "Co wysyłamy do AI"]);
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Zgadzam się i porządkuj" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Dzisiaj" })).toBeFocused();

  // Fokus nie chowa się pod przyklejonym „Biorę to” (WCAG 2.4.11): w środku elementu jest on sam.
  await page.setViewportSize({ width: 1280, height: 560 });
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Tab");
    if (i === 4) await expect(page.getByRole("button", { name: "Dodaj: umyć okna" })).toBeFocused();
    const visible = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el) return false;
      const { x, y, width, height } = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    });
    expect(visible, `fokus zasłonięty: ${await focused()}`).toBe(true);
  }
  await expect(page.getByRole("button", { name: "Biorę to" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/dzisiaj$/);
  await islandsReady(page);

  // W każdej karcie: „Na później”, potem pole.
  const cards = TODAY_TITLES.flatMap((title) => ["Na później", title]);
  expect(await tab(BAR.length + cards.length + 1)).toEqual([...BAR, ...cards, `Później${LATER_NOTE}`]);
});
