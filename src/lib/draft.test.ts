import { describe, expect, it, vi } from "vitest";

import { DEFAULT_CLOCK } from "./day";
import {
  clearAllDrafts,
  clearDraft,
  createDirtyFlag,
  DRAFT_PREFIX,
  type DraftStorage,
  loadDraft,
  saveDraft,
} from "./draft";
import type { DayProposal } from "./plan-merge";

/** Magazyn w pamięci o kształcie `Storage` (testy działają w node, bez przeglądarki). */
class MemoryStorage implements DraftStorage {
  private readonly map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
  key(index: number) {
    return [...this.map.keys()][index] ?? null;
  }
  keys() {
    return [...this.map.keys()];
  }
}

const USER = "user-a";
const OTHER = "user-b";
// Zima (UTC+1): 03:00Z to 4:00 w Warszawie (nowy dzień), 02:59Z to 3:59 (jeszcze poprzedni).
const MORNING = new Date("2026-11-28T09:00:00Z");
const BEFORE_FOUR = new Date("2026-11-29T02:59:00Z");
const AT_FOUR = new Date("2026-11-29T03:00:00Z");

const TEXT = "Zadzwonić do mamy, oddać książkę";
const PROPOSAL: DayProposal = {
  today: [
    {
      title: "Zadzwonić do mamy",
      next_action: "Wybierz numer",
      source_text: "Zadzwonić do mamy",
      bucket: "today",
      is_hard: false,
      due_date: null,
    },
  ],
  later: [
    {
      title: "Oddać książkę",
      next_action: "Włóż książkę do torby",
      source_text: "oddać książkę",
      bucket: "later",
      is_hard: true,
      due_date: "2026-12-02",
    },
  ],
};

describe("saveDraft / loadDraft", () => {
  it("pamięta pominięte kawałki, także bez propozycji, ale tylko dla tego samego tekstu i dnia (S-25)", () => {
    const storage = new MemoryStorage();
    const leftOut = ["oddać książkę"];
    const context = ["oddać"];
    for (const proposal of [PROPOSAL, null]) {
      saveDraft(storage, USER, { text: TEXT, proposal, leftOut, context }, MORNING, DEFAULT_CLOCK);
      expect(loadDraft(storage, USER, MORNING, DEFAULT_CLOCK)).toEqual({ text: TEXT, proposal, leftOut, context });
      expect(loadDraft(storage, USER, AT_FOUR, DEFAULT_CLOCK)).toEqual({ text: TEXT, proposal: null });
    }
    saveDraft(storage, USER, { text: TEXT, proposal: null, context }, MORNING, DEFAULT_CLOCK);
    expect(loadDraft(storage, USER, MORNING, DEFAULT_CLOCK)).toEqual({ text: TEXT, proposal: null, context });
    const key = `${DRAFT_PREFIX}${USER}`;
    const stored = JSON.parse(storage.getItem(key) ?? "") as object;
    storage.setItem(key, JSON.stringify({ ...stored, text: `${TEXT}, spacer` }));
    expect(loadDraft(storage, USER, MORNING, DEFAULT_CLOCK)?.leftOut).toBeUndefined();
  });

  it("szkic sprzed S-25 i zepsuta lista nie gubią propozycji, a kawałek spoza tekstu odpada", () => {
    const storage = new MemoryStorage();
    const key = `${DRAFT_PREFIX}${USER}`;
    saveDraft(storage, USER, { text: TEXT, proposal: PROPOSAL }, MORNING, DEFAULT_CLOCK);
    const { leftOut: _none, ...old } = JSON.parse(storage.getItem(key) ?? "") as Record<string, unknown>;
    for (const leftOut of [undefined, "oddać książkę", [1, "", "kupić jacht"]]) {
      storage.setItem(key, JSON.stringify({ ...old, leftOut }));
      expect(loadDraft(storage, USER, MORNING, DEFAULT_CLOCK)).toEqual({ text: TEXT, proposal: PROPOSAL });
    }
  });

  it("pamięta, która sprawa jest z zapisanego planu, a zepsute id odrzuca (S-12)", () => {
    const storage = new MemoryStorage();
    const planned = { ...PROPOSAL.today[0], source_text: "", plan_id: "p1" };
    const proposal = { ...PROPOSAL, today: [planned, ...PROPOSAL.today] };
    saveDraft(storage, USER, { text: TEXT, proposal }, MORNING, DEFAULT_CLOCK);
    expect(loadDraft(storage, USER, MORNING, DEFAULT_CLOCK)?.proposal).toEqual(proposal);

    const raw = storage.getItem(`${DRAFT_PREFIX}${USER}`) ?? "";
    storage.setItem(`${DRAFT_PREFIX}${USER}`, raw.replace('"plan_id":"p1"', '"plan_id":1'));
    expect(loadDraft(storage, USER, MORNING, DEFAULT_CLOCK)).toBeNull();
  });

  it("zapisuje i odczytuje tekst z propozycją pod kluczem użytkownika", () => {
    const storage = new MemoryStorage();
    saveDraft(storage, USER, { text: TEXT, proposal: PROPOSAL }, MORNING, DEFAULT_CLOCK);

    expect(storage.keys()).toEqual([`${DRAFT_PREFIX}${USER}`]);
    expect(loadDraft(storage, USER, MORNING, DEFAULT_CLOCK)).toEqual({ text: TEXT, proposal: PROPOSAL });
  });

  it("zapisuje sam tekst, gdy nie ma propozycji", () => {
    const storage = new MemoryStorage();
    saveDraft(storage, USER, { text: TEXT, proposal: null }, MORNING, DEFAULT_CLOCK);

    expect(loadDraft(storage, USER, MORNING, DEFAULT_CLOCK)).toEqual({ text: TEXT, proposal: null });
  });

  it("inny użytkownik nie widzi cudzego szkicu", () => {
    const storage = new MemoryStorage();
    saveDraft(storage, USER, { text: TEXT, proposal: PROPOSAL }, MORNING, DEFAULT_CLOCK);

    // Strażnik: szkic istnieje i jest czytelny dla właściciela.
    expect(loadDraft(storage, USER, MORNING, DEFAULT_CLOCK)?.text).toBe(TEXT);
    expect(loadDraft(storage, OTHER, MORNING, DEFAULT_CLOCK)).toBeNull();
  });

  it("propozycja wraca tylko dla dokładnie tego tekstu, z którego powstała", () => {
    const storage = new MemoryStorage();
    saveDraft(storage, USER, { text: TEXT, proposal: PROPOSAL }, MORNING, DEFAULT_CLOCK);
    expect(loadDraft(storage, USER, MORNING, DEFAULT_CLOCK)?.proposal).toEqual(PROPOSAL);

    // Wpis z propozycją do innego tekstu (np. ręcznie zmieniony): wraca tylko tekst.
    const key = `${DRAFT_PREFIX}${USER}`;
    const stored = JSON.parse(storage.getItem(key) ?? "") as Record<string, unknown>;
    storage.setItem(key, JSON.stringify({ ...stored, text: `${TEXT} i kupić chleb` }));

    expect(loadDraft(storage, USER, MORNING, DEFAULT_CLOCK)).toEqual({ text: `${TEXT} i kupić chleb`, proposal: null });
  });

  it("propozycja z 3:59 jest ważna jeszcze o 3:59, ale nie po 4:00 (nowy dzień Trzy)", () => {
    const storage = new MemoryStorage();
    saveDraft(storage, USER, { text: TEXT, proposal: PROPOSAL }, BEFORE_FOUR, DEFAULT_CLOCK);

    expect(loadDraft(storage, USER, BEFORE_FOUR, DEFAULT_CLOCK)).toEqual({ text: TEXT, proposal: PROPOSAL });
    expect(loadDraft(storage, USER, AT_FOUR, DEFAULT_CLOCK)).toEqual({ text: TEXT, proposal: null });
  });

  it("początek dnia o 6:00: propozycja z 3:59 jest ważna także po 4:00", () => {
    const six = { dayStart: 6, notBefore: null };
    const storage = new MemoryStorage();
    saveDraft(storage, USER, { text: TEXT, proposal: PROPOSAL }, BEFORE_FOUR, six);
    expect(loadDraft(storage, USER, AT_FOUR, six)).toEqual({ text: TEXT, proposal: PROPOSAL });
  });

  it("pusty tekst nie tworzy szkicu, a zapis pustego usuwa istniejący", () => {
    const storage = new MemoryStorage();
    saveDraft(storage, USER, { text: "   \n", proposal: null }, MORNING, DEFAULT_CLOCK);
    expect(storage.length).toBe(0);

    saveDraft(storage, USER, { text: TEXT, proposal: null }, MORNING, DEFAULT_CLOCK);
    expect(storage.length).toBe(1);
    saveDraft(storage, USER, { text: "", proposal: null }, MORNING, DEFAULT_CLOCK);
    expect(storage.length).toBe(0);
    expect(loadDraft(storage, USER, MORNING, DEFAULT_CLOCK)).toBeNull();
  });

  it.each([
    ["uszkodzony JSON", "{nie json"],
    ["zły kształt", JSON.stringify({ text: 42, proposal: null, proposalText: null, dayKey: "2026-11-28" })],
    ["tablica zamiast obiektu", JSON.stringify([TEXT])],
    [
      "propozycja z wadliwą pozycją",
      JSON.stringify({
        text: TEXT,
        proposal: { today: [{ title: "x" }], later: [] },
        proposalText: TEXT,
        dayKey: "2026-11-28",
      }),
    ],
  ])("%s → brak szkicu i wpis usunięty", (_label, raw) => {
    const storage = new MemoryStorage();
    const key = `${DRAFT_PREFIX}${USER}`;
    storage.setItem(key, raw);
    expect(storage.getItem(key)).toBe(raw);

    expect(loadDraft(storage, USER, MORNING, DEFAULT_CLOCK)).toBeNull();
    expect(storage.getItem(key)).toBeNull();
  });

  it("clearDraft usuwa tylko szkic tego użytkownika", () => {
    const storage = new MemoryStorage();
    saveDraft(storage, USER, { text: TEXT, proposal: null }, MORNING, DEFAULT_CLOCK);
    saveDraft(storage, OTHER, { text: "inny", proposal: null }, MORNING, DEFAULT_CLOCK);
    expect(storage.length).toBe(2);

    clearDraft(storage, USER);

    expect(loadDraft(storage, USER, MORNING, DEFAULT_CLOCK)).toBeNull();
    expect(loadDraft(storage, OTHER, MORNING, DEFAULT_CLOCK)?.text).toBe("inny");
  });
});

describe("clearAllDrafts", () => {
  it("usuwa wszystkie szkice z prefiksem i zostawia obce klucze", () => {
    const storage = new MemoryStorage();
    storage.setItem("theme", "dark");
    saveDraft(storage, USER, { text: TEXT, proposal: null }, MORNING, DEFAULT_CLOCK);
    storage.setItem("trzy:inne", "x");
    saveDraft(storage, OTHER, { text: "inny", proposal: null }, MORNING, DEFAULT_CLOCK);
    expect(storage.length).toBe(4);

    clearAllDrafts(storage);

    expect(storage.keys().sort()).toEqual(["theme", "trzy:inne"]);
  });
});

describe("odporność na wyjątki magazynu", () => {
  const throwing: DraftStorage = {
    get length(): number {
      throw new Error("SecurityError");
    },
    getItem() {
      throw new Error("SecurityError");
    },
    setItem() {
      throw new Error("QuotaExceededError");
    },
    removeItem() {
      throw new Error("SecurityError");
    },
    key() {
      throw new Error("SecurityError");
    },
  };

  it("żadna operacja nie rzuca wyjątku", () => {
    expect(() => {
      saveDraft(throwing, USER, { text: TEXT, proposal: PROPOSAL }, MORNING, DEFAULT_CLOCK);
    }).not.toThrow();
    expect(() => {
      saveDraft(throwing, USER, { text: "", proposal: null }, MORNING, DEFAULT_CLOCK);
    }).not.toThrow();
    expect(loadDraft(throwing, USER, MORNING, DEFAULT_CLOCK)).toBeNull();
    expect(() => {
      clearDraft(throwing, USER);
    }).not.toThrow();
    expect(() => {
      clearAllDrafts(throwing);
    }).not.toThrow();
  });

  it("pełny magazyn przy zapisie nie psuje wcześniejszego szkicu", () => {
    const storage = new MemoryStorage();
    saveDraft(storage, USER, { text: TEXT, proposal: null }, MORNING, DEFAULT_CLOCK);
    storage.setItem = () => {
      throw new Error("QuotaExceededError");
    };

    expect(() => {
      saveDraft(storage, USER, { text: `${TEXT} i więcej`, proposal: null }, MORNING, DEFAULT_CLOCK);
    }).not.toThrow();
    expect(loadDraft(storage, USER, MORNING, DEFAULT_CLOCK)?.text).toBe(TEXT);
  });
});

describe("createDirtyFlag", () => {
  it("zapisuje po zmianie (pozytywny strażnik), a bez zmian nie zapisuje", () => {
    const flag = createDirtyFlag();
    const save = vi.fn();
    flag.markChanged();
    flag.flushIfChanged(save);
    expect(save).toHaveBeenCalledTimes(1);
    // Ta sama karta bez nowych zmian (np. zamknięta po wcześniejszym zapisie) nie nadpisuje szkicu.
    flag.flushIfChanged(save);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("nieruszana karta nie zapisuje przy pagehide", () => {
    const flag = createDirtyFlag();
    const save = vi.fn();
    flag.flushIfChanged(save);
    expect(save).not.toHaveBeenCalled();
  });
});
