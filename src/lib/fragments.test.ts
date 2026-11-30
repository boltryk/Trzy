import { describe, expect, it } from "vitest";

import { SAMPLE_DUMP } from "./ai/mock-provider";
import { MANUAL_NEXT_ACTION, manualItem, MAX_FRAGMENTS, MAX_MANUAL, splitFragments } from "./fragments";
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
    const fragments = splitFragments(text);
    // Strażnik: kontrakt sprawdzamy na niepustej liście.
    expect(fragments.length).toBeGreaterThan(0);
    for (const fragment of fragments) {
      const result = validateProposal({ items: [manualItem(fragment)] }, text, TODAY);
      expect(result.rejected).toBe(0);
      expect(result.today).toHaveLength(1);
      expect(result.today[0]?.source_text).toBe(fragment);
    }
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
