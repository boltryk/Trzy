import { describe, expect, it } from "vitest";

import { MockProvider, SAMPLE_DUMP, type MockScenario } from "./ai/mock-provider";
import { InvalidProposalError, normalize, validateProposal } from "./proposal";

// Dzień podany jawnie (F1 z przeglądu F-01): REPORT w MockProvider ma termin 2026-11-29, czyli „jutro”.
const TODAY = "2026-11-28";
const input = { dumpText: SAMPLE_DUMP, laterTitles: [] };

async function validated(scenario: MockScenario) {
  const raw = await new MockProvider(scenario).propose(input);
  return validateProposal(raw, SAMPLE_DUMP, TODAY);
}

const item = (over: Partial<Record<string, unknown>> = {}) => ({
  title: "Pozycja",
  next_action: "Pierwszy krok",
  source_text: "Kupić karmę dla Sadika.",
  bucket: "today",
  is_hard: false,
  due_date: null,
  ...over,
});

describe("validateProposal na scenariuszach MockProvider", () => {
  it("valid: 3 na dziś (twardy termin na jutro pierwszy), 2 na później, nic odrzuconego", async () => {
    const result = await validated("valid");
    expect(result.today).toHaveLength(3);
    expect(result.later).toHaveLength(2);
    expect(result.rejected).toBe(0);
    expect(result.today[0]).toMatchObject({ is_hard: true, due_date: "2026-11-29" });
  });

  it("empty: puste listy", async () => {
    expect(await validated("empty")).toEqual({ today: [], later: [], rejected: 0 });
  });

  it("single-item: 1 na dziś", async () => {
    const result = await validated("single-item");
    expect(result.today).toHaveLength(1);
    expect(result.later).toHaveLength(0);
  });

  it("many-items: najwyżej 3 na dziś, reszta na później, nic nie ginie", async () => {
    const result = await validated("many-items");
    expect(result.today).toHaveLength(3);
    expect(result.later).toHaveLength(17);
    expect(result.rejected).toBe(0);
  });

  it("too-many-today: 4 na dziś → 3, czwarta na początek „Później” z bucket later", async () => {
    const result = await validated("too-many-today");
    expect(result.today).toHaveLength(3);
    expect(result.later[0]).toMatchObject({ title: "Umówić przegląd auta", bucket: "later" });
  });

  it("ungrounded-item: pozycja bez pokrycia odrzucona i policzona", async () => {
    const result = await validated("ungrounded-item");
    expect(result.rejected).toBe(1);
    expect([...result.today, ...result.later].map((i) => i.title)).not.toContain("Zadzwonić do mamy");
  });

  it("malformed: InvalidProposalError", async () => {
    await expect(validated("malformed")).rejects.toBeInstanceOf(InvalidProposalError);
  });
});

describe("validateProposal: schemat", () => {
  it.each([
    ["null", null],
    ["brak items", {}],
    ["items to nie tablica", { items: "raport" }],
    ["ponad 30 pozycji", { items: Array.from({ length: 31 }, () => item()) }],
  ])("zła koperta (%s) → InvalidProposalError", (_name, raw) => {
    expect(() => validateProposal(raw, SAMPLE_DUMP, TODAY)).toThrow(InvalidProposalError);
  });

  it.each([
    ["pusty tytuł", item({ title: "  " })],
    ["zły bucket", item({ bucket: "someday" })],
    ["data spoza kalendarza", item({ due_date: "2026-02-31" })],
    ["data słowem", item({ due_date: "jutro" })],
    ["nie obiekt", "raport"],
  ])("wadliwa pozycja (%s) jest odrzucona, poprawna zostaje (F1)", (_name, bad) => {
    const result = validateProposal({ items: [item({ title: "Dobra" }), bad] }, SAMPLE_DUMP, TODAY);
    expect(result.today.map((i) => i.title)).toEqual(["Dobra"]);
    expect(result.rejected).toBe(1);
  });

  it("odpowiedź jako tekst JSON jest parsowana", () => {
    const result = validateProposal(JSON.stringify({ items: [item()] }), SAMPLE_DUMP, TODAY);
    expect(result.today).toHaveLength(1);
  });

  it("nieznane pola z odpowiedzi nie przechodzą dalej", () => {
    const result = validateProposal({ items: [item({ user_id: "cudzy" })] }, SAMPLE_DUMP, TODAY);
    expect(result.today[0]).not.toHaveProperty("user_id");
  });
});

describe("validateProposal: pokrycie w zrzucie", () => {
  it("podwójna spacja i wielka litera przechodzą (ujednolicenie)", () => {
    const raw = { items: [item({ source_text: "KUPIĆ  karmę   dla Sadika." })] };
    expect(validateProposal(raw, SAMPLE_DUMP, TODAY).rejected).toBe(0);
  });

  it("brak ogonków nie przechodzi: to nie jest cytat ze zrzutu", () => {
    const raw = { items: [item({ source_text: "Kupic karme dla Sadika." })] };
    expect(validateProposal(raw, SAMPLE_DUMP, TODAY)).toMatchObject({ today: [], rejected: 1 });
  });

  it.each([".", "do", " ? ! "])("source_text bez treści (%j) nie udaje cytatu (F2)", (source) => {
    const raw = { items: [item({ source_text: source })] };
    expect(validateProposal(raw, "Kupić karmę do domu. Zadzwonić?", TODAY)).toMatchObject({ today: [], rejected: 1 });
  });

  it("krótki, ale prawdziwy cytat (3 litery) przechodzi", () => {
    const raw = { items: [item({ source_text: "ZUS" })] };
    expect(validateProposal(raw, "Zapłacić ZUS", TODAY).rejected).toBe(0);
  });

  it("normalize: małe litery, jedna spacja, ogonki zostają", () => {
    expect(normalize("  Żółć\n\t ĄĘ  ")).toBe("żółć ąę");
  });
});

describe("validateProposal: twarde terminy (reguły 1 i 7)", () => {
  const dump = "A do jutra. B do dziś. C do jutra. D do dziś. E zwykła. F do dziś. G do dziś.";
  const hard = (letter: string, due: string, bucket = "later") =>
    item({
      title: letter,
      source_text: `${letter} do ${due === TODAY ? "dziś" : "jutra"}.`,
      is_hard: true,
      due_date: due,
      bucket,
    });

  it("4 twarde na dziś → 3 pierwsze (remis: kolejność w zrzucie), czwarta w „Później”; termin na jutro zostaje u modelu", () => {
    const raw = {
      items: [
        item({ title: "E", source_text: "E zwykła." }),
        hard("A", "2026-11-29"),
        hard("B", TODAY),
        hard("D", TODAY),
        hard("F", TODAY),
        hard("G", TODAY),
      ],
    };
    const result = validateProposal(raw, dump, TODAY);
    // Wybór: B, D, F (dziś, kolejność w zrzucie); G i zwykła E wypchnięte; A (jutro) tam, gdzie dał go model
    expect(result.today.map((i) => i.title)).toEqual(["B", "D", "F"]);
    expect(result.later.map((i) => i.title)).toEqual(["G", "E", "A"]);
    expect(result.later[2]).toMatchObject({ is_hard: true, due_date: "2026-11-29", bucket: "later" });
  });

  it("twardy termin na jutro w „Później” nie wypiera zwykłych (zdarzenie jutro, decyzja 29.11)", () => {
    const raw = {
      items: [
        item({ title: "E1", source_text: "E zwykła." }),
        item({ title: "E2", source_text: "E zwykła." }),
        item({ title: "E3", source_text: "E zwykła." }),
        hard("A", "2026-11-29", "later"),
      ],
    };
    const result = validateProposal(raw, dump, TODAY);
    expect(result.today.map((i) => i.title)).toEqual(["E1", "E2", "E3"]);
    expect(result.later.map((i) => i.title)).toEqual(["A"]);
  });

  it("twardy termin na dziś z bucket later wypiera ostatnią zwykłą i stoi na końcu „Dzisiaj”", () => {
    const raw = {
      items: [
        item({ title: "E1", source_text: "E zwykła." }),
        item({ title: "E2", source_text: "E zwykła." }),
        item({ title: "E3", source_text: "E zwykła." }),
        hard("B", TODAY, "later"),
      ],
    };
    const result = validateProposal(raw, dump, TODAY);
    expect(result.today.map((i) => i.title)).toEqual(["E1", "E2", "B"]);
    expect(result.later.map((i) => i.title)).toEqual(["E3"]);
  });

  it("pilny termin w środku odpowiedzi jest wybrany dzięki pierwszeństwu i wyświetlony na swoim miejscu (D3)", () => {
    const raw = {
      items: [
        item({ title: "A", source_text: "E zwykła." }),
        item({ title: "B", source_text: "B do dziś.", is_hard: true, due_date: TODAY }),
        item({ title: "C", source_text: "E zwykła." }),
        item({ title: "D", source_text: "E zwykła." }),
      ],
    };
    const result = validateProposal(raw, dump, TODAY);
    expect(result.today.map((i) => i.title)).toEqual(["A", "B", "C"]);
    expect(result.later.map((i) => i.title)).toEqual(["D"]);
  });

  it("termin, który minął, też ma pierwszeństwo (decyzja autora)", () => {
    const raw = {
      items: [
        item({ title: "E1", source_text: "E zwykła." }),
        item({ title: "E2", source_text: "E zwykła." }),
        item({ title: "E3", source_text: "E zwykła." }),
        item({ title: "Stary", source_text: "B do dziś.", is_hard: true, due_date: "2026-11-20", bucket: "later" }),
      ],
    };
    // Wchodzi do „Dzisiaj” (wypiera E3), a stoi na końcu, bo tak ułożył go model (D3)
    expect(validateProposal(raw, dump, TODAY).today.map((i) => i.title)).toEqual(["E1", "E2", "Stary"]);
  });

  it("twardy termin pojutrze nie ma pierwszeństwa i zostaje tam, gdzie wskazał model", () => {
    const raw = {
      items: [item({ source_text: "A do jutra.", is_hard: true, due_date: "2026-11-30", bucket: "later" })],
    };
    expect(validateProposal(raw, dump, TODAY)).toMatchObject({ today: [], later: [{ due_date: "2026-11-30" }] });
  });

  it("pozycja bez pokrycia nie zajmuje miejsca w limicie", () => {
    const raw = {
      items: [
        item({ title: "Wymysł", source_text: "Tego nie ma w zrzucie." }),
        item({ title: "E1", source_text: "E zwykła." }),
        item({ title: "E2", source_text: "E zwykła." }),
        item({ title: "E3", source_text: "E zwykła." }),
      ],
    };
    const result = validateProposal(raw, dump, TODAY);
    expect(result.today.map((i) => i.title)).toEqual(["E1", "E2", "E3"]);
    expect(result.rejected).toBe(1);
  });
});
