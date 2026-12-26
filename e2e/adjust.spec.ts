import { expect, test, type Page } from "@playwright/test";

import { LATER_TITLES, reload, signIn, sortDump, takePlan, TODAY_TITLES } from "./helpers";

const [REPORT, REPLY, CAT_FOOD] = TODAY_TITLES;
const [CAR, ARTICLE] = LATER_TITLES;

const toLater = (page: Page, title: string) => page.getByRole("button", { name: `Na później: ${title}` });
const toToday = (page: Page, title: string) => page.getByRole("button", { name: `Na dziś: ${title}` });
const openLater = (page: Page) => page.getByText("Później", { exact: true }).click();

/** Podział na ekranie propozycji: „Na później” ma tylko sprawa na dziś, „Na dziś” tylko odłożona. */
async function expectToday(page: Page, titles: string[]) {
  await expect(page.getByRole("button", { name: /^Na później: / })).toHaveCount(titles.length);
  for (const title of titles) await expect(toLater(page, title)).toBeVisible();
}

test("sprawy przeniesione w obie strony trafiają tam po „Biorę to”", async ({ page }) => {
  await signIn(page);
  await sortDump(page);

  await toLater(page, REPLY).click();
  await expect(page.getByRole("status").filter({ hasText: `Przeniesione do „Później”: ${REPLY}` })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Dzisiaj" })).toBeFocused();
  await expectToday(page, [REPORT, CAT_FOOD]);

  await openLater(page);
  await toToday(page, CAR).click();
  await expectToday(page, [REPORT, CAT_FOOD, CAR]);
  await expect(page.getByRole("status").filter({ hasText: `Przeniesione na dziś: ${CAR}` })).toBeVisible();

  // Zmiany są w szkicu: przetrwają odświeżenie (zapis także przy wyjściu ze strony, więc bez czekania).
  await reload(page);
  await expectToday(page, [REPORT, CAT_FOOD, CAR]);

  await takePlan(page);
  await expect(page.getByTestId("today-item").locator("p:first-child")).toHaveText([REPORT, CAT_FOOD, CAR]);
  await page.getByTestId("later-section").getByRole("heading", { name: "Później" }).click();
  await expect(page.getByTestId("later-item").filter({ hasText: REPLY })).toBeVisible();
  await expect(page.getByTestId("later-item")).toHaveCount(2);
});

test("pełny plan pyta o zamianę, a termin na dziś o potwierdzenie", async ({ page }) => {
  await signIn(page);
  await sortDump(page);
  const swap = page.getByRole("dialog", { name: "Którą sprawę odłożyć?" });
  const deadline = page.getByRole("dialog", { name: "Odłożyć mimo terminu?" });

  // Rezygnacja w każdym oknie niczego nie zmienia.
  await toLater(page, REPORT).click();
  await deadline.getByRole("button", { name: "Zostaw na dziś" }).click();
  await expect(deadline).toHaveCount(0);
  await openLater(page);
  await toToday(page, ARTICLE).click();
  await expect(swap).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(swap).toHaveCount(0);
  await expectToday(page, TODAY_TITLES);

  // Zamiana sprawy z terminem: najpierw wybór, potem potwierdzenie.
  await toToday(page, ARTICLE).click();
  await swap.getByRole("button", { name: REPORT }).click();
  await deadline.getByRole("button", { name: "Odłóż" }).click();
  await expectToday(page, [ARTICLE, REPLY, CAT_FOOD]);

  await takePlan(page);
  await expect(page.getByTestId("today-item").locator("p:first-child")).toHaveText([ARTICLE, REPLY, CAT_FOOD]);
  // Reguła 7: odłożony termin jest dalej widoczny, pod planem.
  await expect(page.getByTestId("due-item").filter({ hasText: REPORT })).toBeVisible();
});
