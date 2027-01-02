import { expect, test, type Page } from "@playwright/test";

import {
  CAR_LINE,
  CAT_FOOD_LINE,
  islandsReady,
  reload,
  REPLY_LINE,
  signIn,
  sortAnother,
  sortDump,
  takePlan,
} from "./helpers";

// Nic nie znika bez słowa (S-25, FR-022). MockProvider robi sprawy tylko ze znanych linii,
// więc dopisana własna linia zawsze jest kawałkiem, który „AI” pominęło.

const planTitles = (page: Page) => page.getByTestId("today-item").locator("p:first-child");
const panel = (page: Page) => page.getByTestId("left-out");
const add = (page: Page, piece: string) => page.getByRole("button", { name: `Dodaj: ${piece}`, exact: true });

test("pominięty kawałek widać od razu, a „Dodaj” kieruje go do „Później”", async ({ page }) => {
  await signIn(page);
  await sortDump(page, [REPLY_LINE, CAT_FOOD_LINE, "oddać książki, umyć rower"].join("\n"));
  await expect(panel(page).getByRole("listitem")).toHaveText([/^oddać książki/, /^umyć rower/]);
  await expect(page.getByText("Nie ma tu: „oddać książki”, „umyć rower”.")).toBeInViewport();

  await add(page, "oddać książki").click();
  await expect(panel(page).getByRole("status")).toHaveText("Dodane do „Później”: oddać książki");
  await expect(panel(page).getByRole("listitem")).toHaveText([/^oddać książki.*Dodane do „Później”$/, /^umyć rower/]);
  await expect(page.getByText("Nie ma tu: „umyć rower”.")).toBeVisible();
  // Fokus nie ginie z przyciskiem: Tab prowadzi do następnego „Dodaj”.
  await page.keyboard.press("Tab");
  await expect(add(page, "umyć rower")).toBeFocused();

  // Szkic pamięta i dodaną sprawę, i to, co dalej jest pominięte.
  await reload(page);
  await expect(panel(page).getByRole("listitem")).toHaveText([/^oddać książki.*Dodane do „Później”$/, /^umyć rower/]);

  await page.locator("summary", { hasText: "Później" }).click();
  await page.getByRole("button", { name: "Na dziś: oddać książki" }).click();
  await expect(panel(page).getByRole("listitem").first()).toHaveText(/Dodane na dziś$/);
  await takePlan(page);
  await expect(planTitles(page)).toHaveText(["Odpisać Michałowi", "Kupić karmę dla Sadika", "oddać książki"]);
});

test("gdy wszystko trafiło do propozycji, listy nie ma", async ({ page }) => {
  await signIn(page);
  await sortDump(page, [REPLY_LINE, CAR_LINE].join("\n"));
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByText("Nie ma tu:")).toHaveCount(0);
});

test("AI nie widzi nic nowego, ale reszta tekstu dalej jest do dodania", async ({ page }) => {
  await signIn(page);
  await sortDump(page, REPLY_LINE);
  await takePlan(page);

  await sortAnother(page, REPLY_LINE, "umyć okna");
  await expect(page.getByText("Nie widzę tu nowych spraw.")).toBeVisible();
  await expect(panel(page).getByRole("heading", { name: "Tego nie ma w planie" })).toBeVisible();
  // Sprawa, którą plan już ma, nie jest „pominięta”.
  await expect(panel(page).getByRole("listitem")).toHaveText([/^umyć okna/]);
  await add(page, "umyć okna").click();
  await expect(page.getByRole("button", { name: "Na dziś: umyć okna" })).toBeVisible();
  await takePlan(page);
  await expect(planTitles(page)).toHaveText(["Odpisać Michałowi"]);
  await page.getByTestId("later-section").locator("summary").click();
  await expect(page.getByTestId("later-item")).toHaveText([/umyć okna/]);
  await islandsReady(page);
});

test("zdanie o nastroju jest przeczytane, a nie pominięte: bez „Dodaj” i po odświeżeniu też", async ({ page }) => {
  await signIn(page);
  await sortDump(page, [REPLY_LINE, "jestem dziś padnięty, umyć okna"].join("\n"));
  const note = page.getByText("Przeczytane, to nie sprawa: „jestem dziś padnięty”.");
  await expect(note).toBeInViewport();
  await expect(panel(page).getByRole("listitem")).toHaveText([/^umyć okna/]);
  await expect(page.getByText("Nie ma tu: „umyć okna”.")).toBeVisible();

  await reload(page);
  await expect(note).toBeVisible();
  await expect(panel(page).getByRole("listitem")).toHaveText([/^umyć okna/]);

  // Zmiana tekstu chowa wynik razem ze zdaniem.
  await page.getByRole("button", { name: "Popraw tekst" }).click();
  await page.getByRole("textbox").fill(REPLY_LINE);
  await expect(note).toHaveCount(0);
});

test("po „Dodaj” widać dopisek w tym samym wierszu, także na długiej liście", async ({ page }) => {
  const own = ["oddać książki", "umyć rower", "umyć okna", "podlać kwiaty", "wynieść karton"];
  await signIn(page);
  await sortDump(page, [REPLY_LINE, ...own].join("\n"));
  for (const piece of ["oddać książki", "podlać kwiaty"]) {
    await add(page, piece).click();
    const note = panel(page).getByRole("listitem").filter({ hasText: piece }).getByText("Dodane do „Później”");
    await expect(note).toBeVisible();
    // Nic go nie zasłania, zwłaszcza przyklejone „Biorę to”.
    const onTop = await note.evaluate((element) => {
      const box = element.getBoundingClientRect();
      return element.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    });
    expect(onTop).toBe(true);
  }
  // Tab po „podlać kwiaty” idzie dalej, a nie na początek listy.
  await page.keyboard.press("Tab");
  await expect(add(page, "wynieść karton")).toBeFocused();
});

test("zmiana tekstu chowa listę, a w trakcie porządkowania tekstu nie da się zmienić", async ({ page }) => {
  await signIn(page);
  await sortDump(page, [REPLY_LINE, "umyć okna"].join("\n"));
  await expect(panel(page)).toBeVisible();
  await page.getByRole("button", { name: "Popraw tekst" }).click();
  await page.getByRole("textbox").fill([REPLY_LINE, "umyć okna", "oddać książki"].join("\n"));
  await expect(panel(page)).toHaveCount(0);

  const held = Promise.withResolvers<undefined>();
  await page.route("**/api/proposal", async (route) => {
    await held.promise;
    await route.continue();
  });
  await page.getByRole("button", { name: "Uporządkuj" }).click();
  await expect(page.getByRole("button", { name: "Porządkuję…" })).toBeVisible();
  await expect(page.getByRole("textbox")).not.toBeEditable();
  held.resolve(undefined);
  await expect(panel(page).getByRole("listitem")).toHaveText([/^umyć okna/, /^oddać książki/]);
});

test("przy 30 nowych sprawach „Dodaj” czeka na zapis", async ({ page }) => {
  const own = Array.from({ length: 30 }, (_, i) => `sprawa numer ${String(i + 1)}`);
  await signIn(page);
  await sortDump(page, [REPLY_LINE, ...own].join("\n"));
  for (const piece of own.slice(0, 29)) await add(page, piece).click();
  await expect(add(page, "sprawa numer 30")).toBeDisabled();
  await expect(panel(page).getByText("Zapisz najpierw to, co jest wyżej.")).toBeVisible();
  await takePlan(page);
  await expect(planTitles(page)).toHaveText(["Odpisać Michałowi"]);
});
