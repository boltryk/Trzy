import { describe, expect, it } from "vitest";

import {
  contextNote,
  dumpView,
  LATER_NOTE,
  laterNote,
  leftOutNote,
  makesRoomNote,
  type DumpViewState,
  waitingNote,
} from "./dump-view";

const base: DumpViewState = { askConsent: false, hasProposal: false, hasFragments: false, editing: false };

/** Wszystkie 16 kombinacji stanu ekranu. */
const allStates: DumpViewState[] = [false, true].flatMap((askConsent) =>
  [false, true].flatMap((hasProposal) =>
    [false, true].flatMap((hasFragments) =>
      [false, true].map((editing) => ({ askConsent, hasProposal, hasFragments, editing })),
    ),
  ),
);

describe("dumpView", () => {
  it("bez wyniku: pełne pole i fioletowy „Uporządkuj”", () => {
    expect(dumpView(base)).toEqual({ primary: "sort", sortButton: "primary", textCollapsed: false });
  });

  it("karta zgody: „Uporządkuj” ukryty, główna akcja to zgoda (uwaga 1)", () => {
    expect(dumpView({ ...base, askConsent: true })).toEqual({
      primary: "consent",
      sortButton: "hidden",
      textCollapsed: false,
    });
  });

  it("gotowa propozycja: pole zwinięte, główna akcja to „Biorę to” (uwaga 2)", () => {
    expect(dumpView({ ...base, hasProposal: true })).toEqual({
      primary: "accept",
      sortButton: "hidden",
      textCollapsed: true,
    });
  });

  it("propozycja po „Popraw tekst”: pole wraca, „Uporządkuj ponownie” jako obrys", () => {
    expect(dumpView({ ...base, hasProposal: true, editing: true })).toEqual({
      primary: "accept",
      sortButton: "secondary",
      textCollapsed: false,
    });
  });

  it("lista fragmentów działa tak samo jak propozycja", () => {
    expect(dumpView({ ...base, hasFragments: true })).toEqual({
      primary: "manual-save",
      sortButton: "hidden",
      textCollapsed: true,
    });
    expect(dumpView({ ...base, hasFragments: true, editing: true }).sortButton).toBe("secondary");
  });

  it("w każdym stanie dokładnie jedna główna akcja i tekst da się poprawić", () => {
    // Strażnik: sprawdzamy naprawdę 16 różnych stanów, a nie pustą listę (lekcja nr 7).
    expect(allStates).toHaveLength(16);
    for (const state of allStates) {
      const view = dumpView(state);
      // Fioletowy „Uporządkuj” tylko wtedy, gdy to on jest główną akcją: nigdy dwa fioletowe naraz.
      expect(view.sortButton === "primary").toBe(view.primary === "sort");
      // Zwinięte pole zawsze ma „Popraw tekst”, więc tekst jest osiągalny; przy karcie zgody pole jest pełne.
      if (state.askConsent) expect(view.textCollapsed).toBe(false);
      if (view.textCollapsed) expect(state.editing).toBe(false);
    }
  });
});

describe("laterNote (uwaga Karoliny, 5.12)", () => {
  it("pełny plan: limit 3 jest celowy", () => {
    expect(laterNote(3, 2)).toBe("Na dziś trzy. Reszta może poczekać.");
  });

  it("mniej niż trzy na dziś: nie mówi „trzy”", () => {
    expect(laterNote(1, 1)).toBe(LATER_NOTE);
    expect(laterNote(2, 1)).toBe(LATER_NOTE);
  });

  it("nic do odłożenia albo pusty plan: bez zdania", () => {
    expect(laterNote(3, 0)).toBe("");
    expect(laterNote(0, 2)).toBe("");
  });

  it("nie podaje liczby odłożonych spraw (reguła 2)", () => {
    expect(laterNote(3, 17)).not.toMatch(/\d/);
  });
});

describe("zdania przy „Biorę to” (S-12)", () => {
  it("bez spraw nie ma zdania, a krótkie tytuły są całe", () => {
    expect(makesRoomNote([])).toBe("");
    expect(waitingNote([])).toBe("");
    expect(waitingNote(["Kawa"])).toBe("Na dziś są już trzy. W „Później” czeka: „Kawa”.");
  });

  it("pominięte kawałki: nazwy przy jednym lub dwóch, przy większej liczbie samo zdanie bez liczby (S-25)", () => {
    expect(leftOutNote([])).toBe("");
    expect(leftOutNote(["oddać książki"])).toBe("Nie ma tu: „oddać książki”.");
    expect(leftOutNote(["oddać książki", "spacer"])).toBe("Nie ma tu: „oddać książki”, „spacer”.");
    expect(leftOutNote(["a", "b", "c"])).toBe("Nie wszystko z Twojego tekstu tu jest.");
  });

  it("nastrój i tło: cytat w całości, także długi (S-26)", () => {
    expect(contextNote([])).toBe("");
    expect(contextNote(["jestem dziś padnięty"])).toBe("Przeczytane, to nie sprawa: „jestem dziś padnięty”.");
    const long = "bardzo się dziś stresuję tą całą rozmową w pracy";
    expect(contextNote([long, "pada"])).toBe(`Przeczytane, to nie sprawy: „${long}”, „pada”.`);
  });

  it("z długich tytułów widać początek każdego, a nie tylko pierwszego", () => {
    const long = ["Raport", "Prezent", "Przegląd"].map((title) => `${title} ${"bardzo długi opis ".repeat(5)}`);
    const note = makesRoomNote(long);
    for (const start of ["„Raport ", "„Prezent ", "„Przegląd "]) expect(note).toContain(start);
    expect(note.length).toBeLessThan(160);
  });
});
