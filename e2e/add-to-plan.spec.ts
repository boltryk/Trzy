import { expect, test, type Page } from "@playwright/test";

import {
  ARTICLE_LINE,
  CAR_LINE,
  CAT_FOOD_LINE,
  islandsReady,
  LATER_TITLES,
  reload,
  REPLY_LINE,
  REPORT_LINE,
  signIn,
  sortAnother,
  sortDump,
  takePlan,
  TODAY_TITLES,
} from "./helpers";

// Dokładanie do planu (S-12, FR-021): kolejny zrzut tego dnia dołącza do planu, zamiast go zastąpić.

const [REPORT, REPLY, CAT_FOOD] = TODAY_TITLES;
const [CAR] = LATER_TITLES;

const planTitles = (page: Page) => page.getByTestId("today-item").locator("p:first-child");
const CHANGED = "Plan na dziś zmienił się w międzyczasie. Sprawdź go i zatwierdź jeszcze raz.";
const save = (page: Page) => page.getByRole("button", { name: "Biorę to" });
const toLater = (page: Page, title: string) => page.getByRole("button", { name: `Na później: ${title}` });
const toToday = (page: Page, title: string) => page.getByRole("button", { name: `Na dziś: ${title}` });
const WAITS = `Na dziś są już trzy. W „Później” czeka: „${REPORT}”.`;
const ROOM = `Zrobione schodzi z listy i robi miejsce: „${REPLY}”.`;

test("nowa sprawa dołącza do planu, a zrobiona zostaje, dopóki jest miejsce", async ({ page }) => {
  await signIn(page);
  await sortDump(page, [REPLY_LINE, CAR_LINE].join("\n"));
  await expect(page.getByText("Już w planie")).toHaveCount(0);
  await takePlan(page);
  const reply = page.getByRole("checkbox", { name: REPLY });
  await reply.click();
  await expect(reply).toBeEnabled();

  await sortAnother(page, CAT_FOOD_LINE);
  await expect(page.getByTestId("plan-done")).toContainText(REPLY);
  await expect(toLater(page, CAT_FOOD)).toBeVisible();
  await takePlan(page);

  await expect(planTitles(page)).toHaveText([REPLY, CAT_FOOD]);
  await expect(reply).toBeChecked();
  // Sprawa z „Później” pierwszego zrzutu jest tam dalej.
  await page.getByTestId("later-section").getByRole("heading", { name: "Później" }).click();
  await expect(page.getByTestId("later-item")).toHaveText([new RegExp(CAR)]);
});

test("pełny plan: nowa czeka w otwartym „Później” i można ją zamienić", async ({ page }) => {
  await signIn(page);
  await sortDump(page, [REPLY_LINE, CAT_FOOD_LINE, CAR_LINE].join("\n"));
  await page.getByText("Później", { exact: true }).click();
  await toToday(page, CAR).click();
  await takePlan(page);
  await expect(planTitles(page)).toHaveText([REPLY, CAT_FOOD, CAR]);

  await sortAnother(page, REPORT_LINE);
  await expect(page.getByText("Już w planie")).toHaveCount(3);
  // Bez szukania: sekcja jest otwarta i mówi, co zrobić.
  await expect(page.getByText("Na dziś są już trzy. Wybierz „Na dziś”, żeby którąś zamienić.")).toBeVisible();
  await expect(toToday(page, REPORT)).toBeVisible();
  // To samo przy „Biorę to”: na telefonie „Później” bywa pod krawędzią ekranu.
  await expect(page.getByText(WAITS)).toBeInViewport();
  await expect(save(page)).toHaveAccessibleDescription(WAITS);

  await toToday(page, REPORT).click();
  await page.getByRole("dialog", { name: "Którą sprawę odłożyć?" }).getByRole("button", { name: CAT_FOOD }).click();
  await reload(page);
  // Zamiana ze sprawą z planu przetrwała odświeżenie razem ze szkicem.
  await expect(toLater(page, REPORT)).toBeVisible();
  await takePlan(page);
  await expect(planTitles(page)).toHaveText([REPLY, REPORT, CAR]);
  await page.getByTestId("later-section").getByRole("heading", { name: "Później" }).click();
  await expect(page.getByTestId("later-item").filter({ hasText: CAT_FOOD })).toBeVisible();
});

// Szkic czeka na „Wpisz”, a miejsce zwalnia się na „Dzisiaj”: czwarta sprawa wchodzi bez ponownego porządkowania.
test("czekająca sprawa wchodzi na dziś, gdy po powrocie jest już miejsce", async ({ page }) => {
  await signIn(page);
  await sortDump(page, [REPLY_LINE, CAT_FOOD_LINE, CAR_LINE].join("\n"));
  await page.getByText("Później", { exact: true }).click();
  await toToday(page, CAR).click();
  await takePlan(page);
  await sortAnother(page, REPORT_LINE);
  await expect(page.getByText(WAITS)).toBeVisible();

  await page.goto("/dzisiaj");
  await islandsReady(page);
  const reply = page.getByRole("checkbox", { name: REPLY });
  await reply.click();
  await expect(reply).toBeEnabled();
  await page.goto("/");
  await islandsReady(page);
  await expect(toLater(page, REPORT)).toBeVisible();
  await expect(page.getByText(ROOM)).toBeVisible();

  // Odznaczona w innej karcie: ekran nie odkłada jej po cichu, tylko pokazuje bieżący plan.
  const other = await page.context().newPage();
  await other.goto("/dzisiaj");
  await islandsReady(other);
  const again = other.getByRole("checkbox", { name: REPLY });
  await again.click();
  await expect(again).toBeEnabled();
  await save(page).click();
  await expect(page.getByText(CHANGED)).toBeInViewport();
  await expect(toLater(page, REPLY)).toBeVisible();
  await expect(toToday(page, REPORT)).toBeVisible();
});

// Decyzja autora 26.12.2026: zrobiona sprawa schodzi z listy i robi miejsce, a ekran mówi o tym przed zapisem.
test("zrobiona robi miejsce nowej sprawie, z uprzedzeniem przy „Biorę to”", async ({ page }) => {
  await signIn(page);
  await sortDump(page, [REPLY_LINE, CAT_FOOD_LINE, CAR_LINE].join("\n"));
  await page.getByText("Później", { exact: true }).click();
  await toToday(page, CAR).click();
  await takePlan(page);
  const reply = page.getByRole("checkbox", { name: REPLY });
  await reply.click();
  await expect(reply).toBeEnabled();

  await sortAnother(page, REPORT_LINE);
  await expect(page.getByText(ROOM)).toBeInViewport();
  await expect(save(page)).toHaveAccessibleDescription(ROOM);
  await expect(page.getByTestId("plan-done")).toHaveCount(0);

  // Odłożenie sprawy oddaje miejsce zrobionej.
  await toLater(page, CAR).click();
  await expect(page.getByText(ROOM)).toHaveCount(0);
  await expect(page.getByTestId("plan-done")).toContainText(REPLY);
  await page.getByText("Później", { exact: true }).click();
  await toToday(page, CAR).click();

  await takePlan(page);
  await expect(planTitles(page)).toHaveText([CAT_FOOD, REPORT, CAR]);
  await expect(page.getByText(REPLY)).toHaveCount(0);
});

test("ta sama sprawa wpisana drugi raz nie dubluje planu, a wybór bez AI dołącza do niego", async ({ page }) => {
  await signIn(page);
  await sortDump(page, REPLY_LINE);
  await takePlan(page);

  await sortAnother(page, REPLY_LINE);
  await expect(page.getByText("Nie widzę tu nowych spraw. Plan na dziś zostaje bez zmian.")).toBeVisible();
  await expect(save(page)).toHaveCount(0);

  // Tekst, którego model nie rozumie: wybór fragmentów też najpierw pokazuje cały dzień.
  await sortAnother(page, "Umyć okna");
  await page.getByRole("button", { name: "Wybierz sam do 3 rzeczy" }).click();
  await page.getByRole("checkbox", { name: "Umyć okna" }).check();
  await page.getByRole("button", { name: "Pokaż z planem" }).click();
  await expect(page.getByText("Już w planie")).toHaveCount(1);
  // Własny wybór to nie propozycja AI: bez jej nagłówka i koloru.
  await expect(page.locator('[data-stage="start"]')).toBeVisible();
  await expect(page.getByText("Propozycja na dziś")).toBeHidden();
  await takePlan(page);
  await expect(planTitles(page)).toHaveText([REPLY, "Umyć okna"]);
});

test("plan zmieniony w innym oknie: nic nie znika, a ekran pokazuje bieżący", async ({ page, context }) => {
  await signIn(page);
  await sortDump(page, [REPLY_LINE, ARTICLE_LINE].join("\n"));
  await takePlan(page);
  // Druga karta otwarta, zanim pierwsza ma szkic: szkic jest wspólny i zapisuje się z opóźnieniem.
  const other = await context.newPage();
  await other.goto("/");
  await islandsReady(other);
  await sortAnother(page, CAT_FOOD_LINE);
  await expect(toLater(page, CAT_FOOD)).toBeVisible();

  // Druga karta dokłada raport, a pierwsza o tym nie wie.
  await other.getByRole("textbox", { name: "Co masz teraz w głowie?" }).fill(REPORT_LINE);
  await other.getByRole("button", { name: "Uporządkuj", exact: true }).click();
  await takePlan(other);
  await expect(planTitles(other)).toHaveText([REPLY, REPORT]);

  await save(page).click();
  await expect(page.getByText(CHANGED)).toBeInViewport();
  await expect(toLater(page, REPORT)).toBeVisible();
  await reload(other);
  await expect(planTitles(other)).toHaveText([REPLY, REPORT]);

  // Drugie „Biorę to” zatwierdza to, co widać.
  await takePlan(page);
  await expect(planTitles(page)).toHaveText([REPLY, REPORT, CAT_FOOD]);
});
