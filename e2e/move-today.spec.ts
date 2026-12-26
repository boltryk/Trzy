import { expect, type Page, test } from "@playwright/test";

import {
  CAR_LINE,
  CAT_FOOD_LINE,
  islandsReady,
  LATER_TITLES,
  reload,
  REPLY_LINE,
  signIn,
  sortAnother,
  sortDump,
  takePlan,
  TODAY_TITLES,
} from "./helpers";

// Przyciski na „Dzisiaj” (S-12, FR-021): „Na później”, „Na dziś” i „Cofnij”, z zapisem od razu po kliknięciu.

const [REPORT, REPLY, CAT_FOOD] = TODAY_TITLES;
const [CAR, ARTICLE] = LATER_TITLES;

const planTitles = (page: Page) => page.getByTestId("today-item").locator("p:first-child");
const later = (page: Page) => page.getByTestId("later-section");
const laterItem = (page: Page, title: string) => page.getByTestId("later-item").filter({ hasText: title });
const toLater = (page: Page, title: string) => page.getByRole("button", { name: `Na później ${title}` });
const toToday = (page: Page, title: string) => page.getByRole("button", { name: `Na dziś ${title}` });
const undo = (page: Page) => page.getByRole("button", { name: "Cofnij" });
const bar = (page: Page, text: string) => page.getByRole("status").filter({ hasText: text });
const openLater = (page: Page) => later(page).getByRole("heading", { name: "Później" }).click();

async function tick(page: Page, title: string) {
  const box = page.getByRole("checkbox", { name: title });
  await box.click();
  await expect(box).toBeEnabled();
}

test("odłożona sprawa schodzi z planu, a „Cofnij” oddaje ją na to samo miejsce", async ({ page }) => {
  await signIn(page);
  await sortDump(page);
  await takePlan(page);

  await toLater(page, REPLY).click();
  await expect(bar(page, "Przeniesione do „Później”")).toBeInViewport();
  await expect(planTitles(page)).toHaveText([REPORT, CAT_FOOD]);
  await expect(page.getByRole("heading", { level: 1, name: "Twój plan na dziś" })).toBeVisible();
  // Klawiatura i czytnik wracają na pasek, a następny krok to „Cofnij”.
  await expect(bar(page, "Przeniesione do „Później”")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(undo(page)).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(bar(page, "Cofnięte")).toBeVisible();
  await expect(planTitles(page)).toHaveText([REPORT, REPLY, CAT_FOOD]);
  await expect(undo(page)).toHaveCount(0);

  // Pasek jest po ruchu, a nie na stałe.
  await reload(page);
  await expect(bar(page, "Cofnięte")).toHaveCount(0);
  await expect(planTitles(page)).toHaveText([REPORT, REPLY, CAT_FOOD]);
});

test("sprawa z „Później” wchodzi na wolne miejsce, a zrobiona wtedy zostaje", async ({ page }) => {
  await signIn(page);
  await sortDump(page, [REPLY_LINE, CAR_LINE].join("\n"));
  await takePlan(page);
  await tick(page, REPLY);
  // Zrobionej nie ma po co odkładać.
  await expect(toLater(page, REPLY)).toHaveCount(0);

  await openLater(page);
  await toToday(page, CAR).click();
  await expect(bar(page, "Przeniesione na dziś")).toBeInViewport();
  await expect(planTitles(page)).toHaveText([REPLY, CAR]);
  await expect(page.getByRole("checkbox", { name: REPLY })).toBeChecked();
  await expect(later(page)).toHaveCount(0);

  await undo(page).click();
  await expect(planTitles(page)).toHaveText([REPLY]);
  await expect(laterItem(page, CAR)).toHaveCount(1);
});

test("w pełnym planie „Na dziś” pyta o zamianę, a „Później” zostaje otwarte", async ({ page }) => {
  await signIn(page);
  await sortDump(page);
  await takePlan(page);
  await openLater(page);

  await toToday(page, CAR).click();
  const question = page.getByRole("dialog", { name: "Którą sprawę odłożyć?" });
  await expect(question).toContainText(CAR);
  await question.getByRole("button", { name: "Wróć" }).click();
  await expect(question).toHaveCount(0);
  // Klawiatura wraca do przycisku, z którego otworzyło się okno.
  await expect(toToday(page, CAR)).toBeFocused();
  await expect(planTitles(page)).toHaveText([REPORT, REPLY, CAT_FOOD]);

  await toToday(page, CAR).click();
  await question.getByRole("button", { name: REPLY }).click();
  await expect(bar(page, "Przeniesione na dziś")).toBeVisible();
  await expect(planTitles(page)).toHaveText([REPORT, CAR, CAT_FOOD]);
  await expect(laterItem(page, REPLY)).toBeVisible();
  await expect(laterItem(page, ARTICLE)).toBeVisible();

  await undo(page).click();
  await expect(planTitles(page)).toHaveText([REPORT, REPLY, CAT_FOOD]);
  await expect(laterItem(page, CAR)).toBeVisible();
});

// Decyzja autora 26.12.2026: zrobiona sprawa schodzi z listy i robi miejsce; „Cofnij” przywraca ją jako zrobioną.
test("w pełnym planie miejsce robi zrobiona sprawa i mówi o tym pasek", async ({ page }) => {
  await signIn(page);
  await sortDump(page);
  await takePlan(page);
  await tick(page, REPLY);
  await openLater(page);

  await toToday(page, CAR).click();
  await expect(bar(page, "Przeniesione na dziś. Zrobione robi miejsce.")).toBeVisible();
  await expect(planTitles(page)).toHaveText([REPORT, CAT_FOOD, CAR]);

  await undo(page).click();
  await expect(planTitles(page)).toHaveText([REPORT, REPLY, CAT_FOOD]);
  await expect(page.getByRole("checkbox", { name: REPLY })).toBeChecked();
});

// Reguła 7. Raport z MockProvider ma termin 29.11.2026, więc dla dzisiejszego dnia jest miniony.
test("termin na dziś schodzi z planu dopiero po potwierdzeniu i zostaje na widoku", async ({ page }) => {
  await signIn(page);
  await sortDump(page);
  await takePlan(page);
  const due = page.getByTestId("due-item");
  const question = page.getByRole("dialog", { name: "Odłożyć mimo terminu?" });

  await toLater(page, REPORT).click();
  await question.getByRole("button", { name: "Zostaw na dziś" }).click();
  await expect(planTitles(page)).toHaveText([REPORT, REPLY, CAT_FOOD]);

  await toLater(page, REPORT).click();
  await question.getByRole("button", { name: "Odłóż", exact: true }).click();
  await expect(bar(page, "Odłożone do „Z terminem na dziś”")).toBeVisible();
  await expect(planTitles(page)).toHaveText([REPLY, CAT_FOOD]);
  await expect(due).toContainText([REPORT]);

  // Z sekcji terminów wraca bez pytania, bo jest miejsce; „Cofnij” też nie pyta drugi raz.
  await toToday(page, REPORT).click();
  await expect(planTitles(page)).toHaveText([REPLY, CAT_FOOD, REPORT]);
  await undo(page).click();
  await expect(planTitles(page)).toHaveText([REPLY, CAT_FOOD]);
  await expect(due).toContainText([REPORT]);
  await toToday(page, REPORT).click();
  await expect(planTitles(page)).toHaveText([REPLY, CAT_FOOD, REPORT]);
  await expect(due).toHaveCount(0);

  // Zamiana z terminem też pyta.
  await openLater(page);
  await toToday(page, CAR).click();
  await page.getByRole("dialog", { name: "Którą sprawę odłożyć?" }).getByRole("button", { name: REPORT }).click();
  await question.getByRole("button", { name: "Odłóż", exact: true }).click();
  await expect(planTitles(page)).toHaveText([REPLY, CAT_FOOD, CAR]);
  await expect(due).toContainText([REPORT]);
});

test("ostatnia odłożona sprawa zostawia pusty dzień, z którego można się cofnąć", async ({ page }) => {
  await signIn(page);
  await sortDump(page, REPLY_LINE);
  await takePlan(page);
  await toLater(page, REPLY).click();
  await expect(page.getByTestId("today-item")).toHaveCount(0);
  await expect(page.getByText("Na dziś nie masz jeszcze planu.")).toBeVisible();
  await undo(page).click();
  await expect(planTitles(page)).toHaveText([REPLY]);
});

test("plan zmieniony w drugiej karcie: ruch nie nadpisuje go, tylko pokazuje aktualny", async ({ page, context }) => {
  await signIn(page);
  await sortDump(page, [REPLY_LINE, CAT_FOOD_LINE, CAR_LINE].join("\n"));
  await takePlan(page);
  const other = await context.newPage();
  await other.goto("/dzisiaj");
  await islandsReady(other);
  await toLater(other, REPLY).click();
  await expect(planTitles(other)).toHaveText([CAT_FOOD]);

  await toLater(page, CAT_FOOD).click();
  const changed = bar(page, "Plan zmienił się w międzyczasie. Oto aktualny.");
  await expect(changed).toBeVisible();
  // Nic się nie zapisało, więc bez ikony sukcesu.
  await expect(changed.locator("svg.lucide-circle-alert")).toBeVisible();
  await expect(planTitles(page)).toHaveText([CAT_FOOD]);
  await expect(undo(page)).toHaveCount(0);

  // Druga karta usunęła zrzut z całym planem: komunikat jest także na pustej stronie.
  await other.goto("/historia");
  await islandsReady(other);
  await other.getByRole("button", { name: "Usuń zrzut" }).click();
  const deleted = other.waitForResponse((response) => response.request().method() === "DELETE");
  await other.getByRole("button", { name: "Tak, usuń" }).click();
  expect((await deleted).ok()).toBe(true);
  await toLater(page, CAT_FOOD).click();
  await expect(page.getByTestId("today-item")).toHaveCount(0);
  await expect(changed).toBeVisible();
});

test("nieudany zapis niczego nie zmienia i daje spróbować jeszcze raz", async ({ page }) => {
  await signIn(page);
  await sortDump(page);
  await takePlan(page);
  await page.route("**/api/items/move", (route) => route.abort());
  await toLater(page, REPLY).click();
  await expect(bar(page, "Nie udało się zapisać")).toBeInViewport();
  await expect(planTitles(page)).toHaveText([REPORT, REPLY, CAT_FOOD]);

  await expect(bar(page, "Nie udało się zapisać")).toBeFocused();

  // „Cofnij” z wcześniejszego odhaczenia nie stoi pod błędem ruchu: cofnęłoby co innego.
  await tick(page, CAT_FOOD);
  await expect(undo(page)).toBeVisible();
  await toLater(page, REPLY).click();
  await expect(bar(page, "Nie udało się zapisać")).toBeVisible();
  await expect(undo(page)).toHaveCount(0);

  await page.unroute("**/api/items/move");
  await toLater(page, REPLY).click();
  await expect(planTitles(page)).toHaveText([REPORT, CAT_FOOD]);

  // Nieudane „Cofnij” zostaje, żeby spróbować jeszcze raz.
  await page.route("**/api/items/move", (route) => route.abort());
  await undo(page).click();
  await expect(bar(page, "Nie udało się zapisać")).toBeVisible();
  await page.unroute("**/api/items/move");
  await undo(page).click();
  await expect(planTitles(page)).toHaveText([REPORT, REPLY, CAT_FOOD]);
});

test("w trakcie przenoszenia nie da się odhaczyć sprawy, bo odhaczenie by przepadło", async ({ page }) => {
  await signIn(page);
  await sortDump(page);
  await takePlan(page);
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/items/move", async (route) => {
    await held;
    await route.continue();
  });
  await toLater(page, REPLY).click();
  await expect(page.getByRole("checkbox", { name: CAT_FOOD })).toBeDisabled();
  await expect(toLater(page, CAT_FOOD)).toBeDisabled();
  release();
  await expect(planTitles(page)).toHaveText([REPORT, CAT_FOOD]);
  await expect(page.getByRole("checkbox", { name: CAT_FOOD })).toBeEnabled();
});

// Błąd z przeglądu PR: zrobiona kopia w planie zasłaniała nową, więc odłożona sprawa znikała ze strony.
test("sprawa wpisana jeszcze raz po odhaczeniu i odłożona jest w „Później”", async ({ page }) => {
  await signIn(page);
  await sortDump(page, REPLY_LINE);
  await takePlan(page);
  await tick(page, REPLY);
  await sortAnother(page, REPLY_LINE);
  await takePlan(page);
  await expect(planTitles(page)).toHaveText([REPLY, REPLY]);

  await toLater(page, REPLY).click();
  await expect(planTitles(page)).toHaveText([REPLY]);
  await openLater(page);
  await expect(laterItem(page, REPLY)).toBeVisible();
});
