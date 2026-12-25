import { expect, test } from "@playwright/test";

import { islandsReady, reload, signIn, sortDump, takePlan } from "./helpers";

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

  // O każdej porze: dzień, który już trwa, się nie cofa.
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
