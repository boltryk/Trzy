import { describe, expect, it } from "vitest";

import { SAMPLE_DUMP } from "./ai/mock-provider";
import {
  leftOut,
  MANUAL_NEXT_ACTION,
  manualItem,
  manualOptions,
  MAX_FRAGMENTS,
  MAX_MANUAL,
  splitFragments,
  splitParts,
  togglePick,
} from "./fragments";
import { MAX_TODAY, validateProposal } from "./proposal";

const TODAY = "2026-11-30";

const LONG_SENTENCE = `Przygotować ${"bardzo długą listę rzeczy do sprawdzenia przed wyjazdem, ".repeat(5)}i nie zapomnieć o ładowarce`;

const DUMPS: Record<string, string> = {
  sample: SAMPLE_DUMP,
  "daty, godziny i ogonki": [
    "Zapłacić czynsz do 5.12!",
    "Spotkanie z Łucją o 12.30; zabrać umowę.",
    "Źródło problemu: żółta lampka w aucie...",
    "- kupić mleko",
    "* zadzwonić do mamy?",
    "1. Odebrać paczkę z paczkomatu",
  ].join("\n"),
  duplikaty: "Kupić chleb.\nkupić   CHLEB!\nKupić chleb",
  "bardzo długie zdanie": `${LONG_SENTENCE}.\nKrótko: odpisać Ani.`,
  "lista po przecinkach": "- mleko, karma dla psa , telefon do mamy,spacer.\nKupić (chleb, masło), znaczki za 3,50 zł",
  "CRLF i puste linie": "Wynieść śmieci\r\n\r\n\r\nPodlać kwiaty;;  ok\r\n",
};

describe("splitFragments", () => {
  it("dzieli na linie i zdania, w kolejności z tekstu, bez końcowej interpunkcji i znaczników list", () => {
    expect(splitFragments(DUMPS["daty, godziny i ogonki"])).toEqual([
      "Zapłacić czynsz do 5.12",
      "Spotkanie z Łucją o 12.30",
      "zabrać umowę",
      "Źródło problemu: żółta lampka w aucie",
      "kupić mleko",
      "zadzwonić do mamy",
      "Odebrać paczkę z paczkomatu",
    ]);
  });

  it("pomija duplikaty po ujednoliceniu (zostaje pierwsze wystąpienie)", () => {
    expect(splitFragments(DUMPS.duplikaty)).toEqual(["Kupić chleb"]);
  });

  it("pomija fragmenty z mniej niż 3 literami lub cyframi", () => {
    // Strażnik: ten sam mechanizm zwraca fragment, który ma dość treści.
    expect(splitFragments("Abc. ok. 12. .. ?!")).toEqual(["Abc"]);
  });

  it(`zwraca najwyżej ${String(MAX_FRAGMENTS)} fragmentów`, () => {
    const text = Array.from({ length: 40 }, (_, i) => `Sprawa numer ${String(i + 1)}`).join("\n");
    const fragments = splitFragments(text);
    expect(fragments).toHaveLength(MAX_FRAGMENTS);
    expect(fragments[0]).toBe("Sprawa numer 1");
    expect(fragments.at(-1)).toBe(`Sprawa numer ${String(MAX_FRAGMENTS)}`);
  });

  it("pusty tekst → brak fragmentów", () => {
    expect(splitFragments("   \n  ")).toEqual([]);
  });
});

describe("splitParts (S-14)", () => {
  it.each([
    ["mleko, karma, telefon do mamy, spacer", ["mleko", "karma", "telefon do mamy", "spacer"]],
    ["mleko,karma,2 bułki", ["mleko", "karma", "2 bułki"]],
    ["kupić 5 jajek, 2 mleka", ["kupić 5 jajek", "2 mleka"]],
  ])("tnie po przecinkach, także bez spacji: %s", (fragment, parts) => {
    expect(splitParts(fragment)).toEqual(parts);
  });

  it.each([
    ["liczby z przecinkiem", "zapłacić 3,50 zł, odebrać paczkę", ["zapłacić 3,50 zł", "odebrać paczkę"]],
    [
      "dalszego ciągu zdania",
      "zadzwonić do mamy, bo ma urodziny, spacer",
      ["zadzwonić do mamy, bo ma urodziny", "spacer"],
    ],
    ["„który”", "oddać książkę, którą mam od Ani, spacer", ["oddać książkę, którą mam od Ani", "spacer"]],
    [
      "„który” z przyimkiem",
      "znaleźć pudło, w którym są lampki, spacer",
      ["znaleźć pudło, w którym są lampki", "spacer"],
    ],
    [
      "zdania z rzeczownikiem i „który”",
      "mleko, płyn który się skończył, chleb",
      ["mleko", "płyn który się skończył", "chleb"],
    ],
    [
      "„dzięki któremu”",
      "znaleźć lekarza, dzięki któremu schudnę, spacer",
      ["znaleźć lekarza, dzięki któremu schudnę", "spacer"],
    ],
    ["„żebym”", "nastawić budzik, żebym nie zaspał, spacer", ["nastawić budzik, żebym nie zaspał", "spacer"]],
    [
      "„aż” i „chociaż”",
      "czekać, aż zadzwonią, chociaż pada, spacer",
      ["czekać, aż zadzwonią, chociaż pada", "spacer"],
    ],
    [
      "bez ogonków",
      "zadzwonic do pani, ktora dzwonila, zeby spytac, spacer",
      ["zadzwonic do pani, ktora dzwonila, zeby spytac", "spacer"],
    ],
    ["wielką literą", "dentysta, Bo ząb, spacer", ["dentysta, Bo ząb", "spacer"]],
    [
      "„i” oraz „oraz” po przecinku",
      "zadzwonić do Ani, i Tomka, oraz Oli, spacer",
      ["zadzwonić do Ani, i Tomka, oraz Oli", "spacer"],
    ],
    ["nawiasu", "kupić (chleb, masło), odebrać paczkę", ["kupić (chleb, masło)", "odebrać paczkę"]],
  ])("nie tnie w środku: %s", (_name, fragment, parts) => {
    expect(splitParts(fragment)).toEqual(parts);
  });

  it.each([
    ["mleko, karma, spacer :)", ["mleko", "karma", "spacer :)"]],
    ["1) mleko, karma, 2) spacer", ["mleko", "karma", "spacer"]],
    ["kupić (chleb), mleko", ["kupić (chleb)", "mleko"]],
  ])("sam „)” to nie nawias: %s", (fragment, parts) => {
    expect(splitParts(fragment)).toEqual(parts);
  });

  it("spójnik to całe słowo, a nie początek innego", () => {
    expect(splitParts("mleko, bombki, cola, zęby, tort, iść na spacer")).toEqual([
      "mleko",
      "bombki",
      "cola",
      "zęby",
      "tort",
      "iść na spacer",
    ]);
  });

  it("nie tnie po „i”: zostaje „kino i spacer”", () => {
    expect(splitParts("teatr, kino i spacer")).toEqual(["teatr", "kino i spacer"]);
  });

  it("jedna część z treścią to nie podział", () => {
    // Strażnik: z drugą częścią z treścią ten sam początek się dzieli.
    expect(splitParts("Zadzwonić do Ani, spacer")).toHaveLength(2);
    expect(splitParts("Zadzwonić do Ani, ok")).toEqual([]);
    expect(splitParts("Zadzwonić do Ani")).toEqual([]);
  });
});

describe("manualOptions (S-14)", () => {
  it("całe zdanie zostaje do wyboru, a części stoją zaraz po nim", () => {
    expect(manualOptions("Odebrać paczkę.\nmleko, karma, spacer\nUmyć okna")).toEqual([
      { text: "Odebrać paczkę", partOf: null },
      { text: "mleko, karma, spacer", partOf: null },
      { text: "mleko", partOf: 1 },
      { text: "karma", partOf: 1 },
      { text: "spacer", partOf: 1 },
      { text: "Umyć okna", partOf: null },
    ]);
  });

  it("ta sama treść jest do wyboru raz: linia wygrywa z częścią, a wcześniejsza część z późniejszą", () => {
    expect(manualOptions("mleko, karma, spacer\nKarma\nspacer, okna").map((option) => option.text)).toEqual([
      "mleko, karma, spacer",
      "mleko",
      "spacer",
      "Karma",
      "spacer, okna",
      "okna",
    ]);
  });

  it(`części jest najwyżej ${String(MAX_FRAGMENTS)}, a całość zostaje`, () => {
    const text = Array.from({ length: 40 }, (_, i) => `sprawa ${String(i + 1)}`).join(", ");
    const options = manualOptions(text);
    expect(options).toHaveLength(MAX_FRAGMENTS + 1);
    expect(options[0]?.text).toBe(text);
  });
});

describe("leftOut (S-25)", () => {
  it("pokazuje część po przecinku, której nie użyła żadna sprawa", () => {
    const text = "Odpisać Michałowi, kupić karmę, oddać książki";
    expect(leftOut(text, ["Odpisać Michałowi", "kupić karmę"])).toEqual(["oddać książki"]);
    expect(leftOut(text, ["Odpisać Michałowi", "kupić karmę", "oddać książki"])).toEqual([]);
  });

  it("bez żadnej sprawy zostaje wszystko, w kolejności z tekstu", () => {
    expect(leftOut("Umyć okna.\nmleko, karma", [])).toEqual(["Umyć okna", "mleko", "karma"]);
  });

  it("krótki cytat zajmuje cały swój kawałek, a długi wszystkie, na które zachodzi", () => {
    expect(leftOut("Jutro do 12 wysłać raport do Marty. Umyć okna", ["wysłać raport"])).toEqual(["Umyć okna"]);
    expect(leftOut("mleko, karma, spacer\nUmyć okna", ["mleko, karma, spacer"])).toEqual(["Umyć okna"]);
  });

  it("wielkość liter, odstępy i interpunkcja cytatu nie mają znaczenia", () => {
    expect(leftOut("Kupić  chleb!\nUmyć okna", ["kupić chleb!"])).toEqual(["Umyć okna"]);
  });

  it("powtórzona sprawa nie wraca jako pominięta, a pominięta jest na liście raz", () => {
    expect(leftOut("Kupić chleb.\nkupić CHLEB!\nUmyć okna", ["kupić CHLEB!"])).toEqual(["Umyć okna"]);
    expect(leftOut("Umyć okna\numyć okna", [])).toEqual(["Umyć okna"]);
  });

  it("cytat, który jest w kilku miejscach, zajmuje tylko jedno: najpierw cały kawałek", () => {
    expect(leftOut("odebrać mleko dla Ani, mleko", ["mleko"])).toEqual(["odebrać mleko dla Ani"]);
    expect(leftOut("zadzwonić do Ani, napisać do Ani", ["do Ani"])).toEqual(["napisać do Ani"]);
    expect(leftOut("zadzwonić do Ani, napisać do Ani", ["do Ani", "do Ani"])).toEqual([]);
  });

  it("cytat stykający się z sąsiadem go nie zajmuje, a interpunkcja cytatu nie zmienia wyboru miejsca", () => {
    expect(leftOut("mleko,karma", ["mleko,"])).toEqual(["karma"]);
    expect(leftOut("mleko, karma", [", karma"])).toEqual(["mleko"]);
    expect(leftOut("odebrać mleko. mleko.", ["mleko."])).toEqual(["odebrać mleko"]);
  });

  it("cytat ze środka innego słowa to nie ten cytat", () => {
    const text = "Muszę się w końcu wyspać\nDziś iść wcześniej spać";
    expect(leftOut(text, ["spać"])).toEqual(["Muszę się w końcu wyspać"]);
    expect(leftOut("pójść spać\nzapisać się do spa", ["spa"])).toEqual(["pójść spać"]);
    expect(leftOut("zadzwonić do Ani\numyć okna", ["zadzwoni"])).toEqual(["umyć okna"]);
    expect(leftOut("Kupić 12 jajek\nZnaleźć gate 2", ["2"])).toEqual(["Kupić 12 jajek"]);
  });

  it("cytat spoza tekstu (sprawa odrzucona) niczego nie zajmuje", () => {
    expect(leftOut("Kupić karmę", ["Kupić masło", ""])).toEqual(["Kupić karmę"]);
  });

  it("nie ma limitu: 40. sprawa też nie znika", () => {
    const text = Array.from({ length: 40 }, (_, i) => `Sprawa numer ${String(i + 1)}`).join("\n");
    expect(leftOut(text, [])).toHaveLength(40);
  });

  it.each(Object.entries(DUMPS))("%s: każdy pominięty kawałek można dodać (reguła 4)", (_name, text) => {
    const pieces = leftOut(text, []);
    expect(pieces.length).toBeGreaterThan(0);
    for (const piece of pieces) {
      expect(text).toContain(piece);
      expect(validateProposal({ items: [manualItem(piece)] }, text, TODAY).rejected).toBe(0);
    }
  });
});

describe("togglePick (S-14)", () => {
  // 0: całość, 1–3: jej części, 4 i 5: osobne linie
  const options = manualOptions("mleko, karma, spacer\nUmyć okna\nOdebrać paczkę");

  it("zaznacza w kolejności z tekstu i odznacza", () => {
    expect(togglePick(options, [4], 1)).toEqual([1, 4]);
    expect(togglePick(options, [1, 4], 1)).toEqual([4]);
  });

  it("całość zastępuje swoje części, a część całość; inne pola zostają", () => {
    expect(togglePick(options, [1, 2, 4], 0)).toEqual([0, 4]);
    expect(togglePick(options, [0, 4], 3)).toEqual([3, 4]);
  });

  it("czwarta rzecz nie wchodzi, ale całość może zastąpić trzy swoje części", () => {
    expect(togglePick(options, [1, 2, 3], 4)).toBeNull();
    expect(togglePick(options, [1, 4, 5], 2)).toBeNull();
    expect(togglePick(options, [1, 2, 3], 0)).toEqual([0]);
    expect(togglePick(options, [0, 4, 5], 1)).toEqual([1, 4, 5]);
  });
});

describe("manualItem", () => {
  it("fragment jako tytuł i source_text, stały pierwszy krok, na dziś, bez terminu", () => {
    expect(manualItem("Kupić chleb")).toEqual({
      title: "Kupić chleb",
      next_action: MANUAL_NEXT_ACTION,
      source_text: "Kupić chleb",
      bucket: "today",
      is_hard: false,
      due_date: null,
    });
    expect(MANUAL_NEXT_ACTION).toBe("Zacznij od najmniejszego kroku.");
  });

  it("tytuł przycięty do 200 znaków, source_text pełny", () => {
    const item = manualItem(LONG_SENTENCE);
    expect(LONG_SENTENCE.length).toBeGreaterThan(200);
    expect(item.title.length).toBeLessThanOrEqual(200);
    expect(LONG_SENTENCE.startsWith(item.title)).toBe(true);
    expect(item.source_text).toBe(LONG_SENTENCE);
  });

  it("nie rozcina emoji na granicy 200 znaków", () => {
    const item = manualItem(`${"a".repeat(199)}😀 i dalej`);
    expect(item.title).toBe("a".repeat(199));
  });
});

describe("kontrakt z walidatorem (reguła 4)", () => {
  it.each(Object.entries(DUMPS))("%s: każda pozycja ręczna przechodzi validateProposal bez odrzuceń", (_name, text) => {
    const fragments = manualOptions(text).map((option) => option.text);
    // Strażnik: kontrakt sprawdzamy na niepustej liście.
    expect(fragments.length).toBeGreaterThan(0);
    for (const fragment of fragments) {
      const result = validateProposal({ items: [manualItem(fragment)] }, text, TODAY);
      expect(result.rejected).toBe(0);
      expect(result.today).toHaveLength(1);
      expect(result.today[0]?.source_text).toBe(fragment);
    }
  });

  it("kontrakt obejmuje też części po przecinkach", () => {
    const parts = manualOptions(DUMPS["lista po przecinkach"]).filter((option) => option.partOf !== null);
    expect(parts.map((option) => option.text)).toEqual([
      "mleko",
      "karma dla psa",
      "telefon do mamy",
      "spacer",
      "Kupić (chleb, masło)",
      "znaczki za 3,50 zł",
    ]);
  });

  it("limit wyboru ręcznego to limit „Dzisiaj”", () => {
    expect(MAX_MANUAL).toBe(MAX_TODAY);
  });

  it("trzy wybrane fragmenty naraz: wszystkie trzy w „Dzisiaj”", () => {
    const text = DUMPS["daty, godziny i ogonki"];
    const items = splitFragments(text).slice(0, 3).map(manualItem);
    const result = validateProposal({ items }, text, TODAY);
    expect(result.rejected).toBe(0);
    expect(result.today.map((i) => i.source_text)).toEqual(items.map((i) => i.source_text));
    expect(result.later).toHaveLength(0);
  });

  it("strażnik negatywny: fragment spoza tekstu jest odrzucany przez ten sam walidator", () => {
    const text = DUMPS.duplikaty;
    expect(validateProposal({ items: [manualItem("Kupić chleb")] }, text, TODAY).rejected).toBe(0);
    expect(validateProposal({ items: [manualItem("Kupić masło")] }, text, TODAY).rejected).toBe(1);
  });
});
