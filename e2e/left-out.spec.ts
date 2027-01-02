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
  await expect(panel(page).getByRole("listitem")).toHaveText([/^umyć rower/]);
  // Fokus nie ginie z przyciskiem: Tab prowadzi do następnego „Dodaj”.
  await page.keyboard.press("Tab");
  await expect(add(page, "umyć rower")).toBeFocused();

  // Szkic pamięta i dodaną sprawę, i to, co dalej jest pominięte.
  await reload(page);
  await expect(panel(page).getByRole("listitem")).toHaveText([/^umyć rower/]);

  await page.locator("summary", { hasText: "Później" }).click();
  await page.getByRole("button", { name: "Na dziś: oddać książki" }).click();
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
  await add(page, "umyć okna").click();
  await expect(page.getByRole("button", { name: "Na dziś: umyć okna" })).toBeVisible();
  await takePlan(page);
  await expect(planTitles(page)).toHaveText(["Odpisać Michałowi"]);
  await page.getByTestId("later-section").locator("summary").click();
  await expect(page.getByTestId("later-item")).toHaveText([/umyć okna/]);
  await islandsReady(page);
});
