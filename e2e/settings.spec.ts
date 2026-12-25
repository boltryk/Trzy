import { expect, test } from "@playwright/test";

import { islandsReady, LATER_TITLES, reload, signIn, sortDump, takePlan, TODAY_TITLES } from "./helpers";

test("początek dnia zapisuje się dopiero przyciskiem i nie chowa dzisiejszego planu", async ({ page }) => {
  await signIn(page);
  await sortDump(page);
  await takePlan(page);

  await page.getByRole("link", { name: "Ustawienia" }).click();
  await expect(page).toHaveURL(/\/ustawienia$/);
  await islandsReady(page);
  const hour = page.getByRole("combobox", { name: "O której zaczyna się Twój dzień?" });
  await expect(hour).toHaveValue("4");
  await expect(hour.getByRole("option")).toHaveCount(9);

  // Sam wybór niczego nie zapisuje.
  await hour.selectOption("6:00");
  await reload(page);
  await expect(hour).toHaveValue("4");

  await hour.selectOption("6:00");
  await page.getByRole("button", { name: "Zapisz godzinę" }).click();
  await expect(page.getByRole("status")).toHaveText("Zapisano. Twój dzień zaczyna się o 6:00.");
  await reload(page);
  await expect(hour).toHaveValue("6");

  // Plan zostaje. Zmianę między 4:00 a 6:00, gdy dzień mógłby się cofnąć, sprawdzają testy jednostkowe.
  await page.goto("/dzisiaj");
  await expect(page.getByTestId("today-item")).toHaveCount(3);
});

test("błąd zapisu godziny jest widoczny, a wybór zostaje", async ({ page }) => {
  await signIn(page);
  await page.goto("/ustawienia");
  await islandsReady(page);
  const hour = page.getByRole("combobox", { name: "O której zaczyna się Twój dzień?" });
  await page.route("**/api/settings", (route) => route.abort());

  await hour.selectOption("0:00");
  await page.getByRole("button", { name: "Zapisz godzinę" }).click();
  await expect(page.getByRole("status")).toHaveText("Coś poszło nie tak. Spróbuj jeszcze raz.");
  await expect(hour).toHaveValue("0");
});

test("gdy serwer liczy już nowy dzień, „Biorę to” pyta o termin zamiast utknąć", async ({ page }) => {
  // Zegar przeglądarki stoi dzień przed terminem raportu, jak karta otwarta przed zmianą godziny początku dnia.
  await page.clock.setFixedTime(new Date("2026-11-28T09:00:00Z"));
  await signIn(page);
  await sortDump(page);
  const [report] = TODAY_TITLES;
  const deadline = page.getByRole("dialog", { name: "Odłożyć mimo terminu?" });

  // Dla tej karty termin jest jutro, więc odłożenie nie pyta.
  await page.getByRole("button", { name: `Na później: ${report}` }).click();
  await expect(deadline).toHaveCount(0);
  await page.getByRole("button", { name: "Biorę to" }).click();

  await expect(deadline).toBeVisible();
  await deadline.getByRole("button", { name: "Odłóż" }).click();
  await expect(page).toHaveURL(/\/dzisiaj$/);
  await expect(page.getByTestId("today-item")).toHaveCount(2);
  await expect(page.getByTestId("later-item")).toHaveCount(LATER_TITLES.length);
});
