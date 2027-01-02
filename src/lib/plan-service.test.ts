import { afterEach, describe, expect, it, vi } from "vitest";

import { MockJudge, MockProvider, SAMPLE_DUMP, type MockScenario } from "./ai/mock-provider";
import { CONSENT_VERSION, type ConsentStore } from "./consent";
import { DEFAULT_CLOCK } from "./day";
import { manualItem, splitFragments } from "./fragments";
import type { PlannedItem } from "./plan-merge";
import {
  DAILY_LIMIT,
  MESSAGES,
  runPlan,
  runProposal,
  StoreError,
  type AiRun,
  PLAN_CHANGED,
  type PlanChange,
  type PlanStore,
} from "./plan-service";

// 10:00 w Warszawie, 28.11.2026: REPORT z MockProvider (termin 29.11) jest „na jutro”.
const NOW = () => new Date("2026-11-28T09:00:00Z");
const TODAY = "2026-11-28";

class FakeStore implements PlanStore {
  runs: AiRun[] = [];
  /** Zapisy ze zrzutem; „Biorę to” zawsze go ma. */
  plans: (PlanChange & NonNullable<PlanChange["dump"]>)[] = [];
  runsBefore = 0;
  failCount = false;
  failRecord = false;
  failCreate = false;
  titles: string[] = [];
  titlesDay = "";

  countRunsOn(day: string) {
    if (this.failCount) return Promise.reject(new StoreError("PGRST301"));
    return Promise.resolve(this.runsBefore + this.runs.filter((r) => r.day_key === day).length);
  }
  laterTitles(day: string) {
    this.titlesDay = day;
    return Promise.resolve(this.titles);
  }
  recordRun(run: AiRun) {
    if (this.failRecord) return Promise.reject(new StoreError("42501"));
    this.runs.push(run);
    return Promise.resolve();
  }
  current: PlannedItem[] = [];
  failPlan = false;
  /** Plan, który ktoś zapisał między odczytem a zapisem (odmawia dopiero baza). */
  changedMeanwhile: PlannedItem[] | null = null;
  todayPlan(_day: string) {
    if (this.failPlan) return Promise.reject(new StoreError("PGRST301"));
    return Promise.resolve(this.current);
  }
  changePlan(change: PlanChange) {
    if (this.failCreate) return Promise.reject(new StoreError("22023"));
    if (this.changedMeanwhile) {
      this.current = this.changedMeanwhile;
      return Promise.reject(new StoreError(PLAN_CHANGED));
    }
    if (!change.dump) return Promise.reject(new Error("„Biorę to” bez zrzutu"));
    this.plans.push({ ...change, ...change.dump });
    return Promise.resolve();
  }
}

/** Zgoda na AI (S-09). Domyślnie jest w bieżącej wersji, żeby dotychczasowe testy sprawdzały ścieżkę ze zgodą. */
class FakeConsent implements ConsentStore {
  version: number | null = CONSENT_VERSION;
  reads = 0;
  failRead = false;

  currentVersion() {
    this.reads++;
    if (this.failRead) return Promise.reject(new StoreError("PGRST301"));
    return Promise.resolve(this.version);
  }
  accept(version: number) {
    this.version = version;
    return Promise.resolve();
  }
  withdraw() {
    this.version = null;
    return Promise.resolve();
  }
}

const deps = (store: PlanStore, scenario: MockScenario = "valid", consent: ConsentStore = new FakeConsent()) => ({
  store,
  consent,
  provider: new MockProvider(scenario),
  judge: new MockJudge(),
  providerName: "mock",
  model: null,
  clock: DEFAULT_CLOCK,
  now: NOW,
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("runProposal", () => {
  it("200: propozycja z walidatora, jeden wiersz ai_runs bez treści", async () => {
    const store = new FakeStore();
    const result = await runProposal({ dumpText: SAMPLE_DUMP }, deps(store));

    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ rejected: 0 });
    expect(result.body.today).toHaveLength(3);
    expect(store.runs).toEqual([
      {
        day_key: TODAY,
        provider: "mock",
        model: null,
        latency_ms: expect.any(Number) as number,
        outcome: "ok",
        rejected_count: 0,
      },
    ]);
    expect(JSON.stringify(store.runs)).not.toContain("Sadika");
    expect(store.plans).toHaveLength(0); // nic nie zapisane przed „Biorę to” (reguła 3)
  });

  it.each([
    ["pusty", { dumpText: "   " }],
    ["za długi", { dumpText: "a".repeat(5001) }],
    ["brak pola", {}],
  ])("400 przy złym zrzucie (%s), bez wołania modelu", async (_name, body) => {
    const store = new FakeStore();
    expect(await runProposal(body, deps(store))).toEqual({ status: 400, body: { error: MESSAGES.badDump } });
    expect(store.runs).toHaveLength(0);
  });

  it(`429 po ${String(DAILY_LIMIT)} uporządkowaniach dziś, bez wołania modelu`, async () => {
    const store = new FakeStore();
    store.runsBefore = DAILY_LIMIT;
    const propose = vi.spyOn(MockProvider.prototype, "propose");
    expect(await runProposal({ dumpText: SAMPLE_DUMP }, deps(store))).toEqual({
      status: 429,
      body: { error: MESSAGES.limit },
    });
    expect(propose).not.toHaveBeenCalled();
  });

  it("dwudzieste uporządkowanie jeszcze przechodzi", async () => {
    const store = new FakeStore();
    store.runsBefore = DAILY_LIMIT - 1;
    expect((await runProposal({ dumpText: SAMPLE_DUMP }, deps(store))).status).toBe(200);
  });

  it.each([
    ["timeout", 503, "error"],
    ["unavailable", 503, "error"],
    ["malformed", 502, "rejected"],
  ] as const)("%s → %i, ai_runs outcome %s", async (scenario, status, outcome) => {
    const store = new FakeStore();
    const result = await runProposal({ dumpText: SAMPLE_DUMP }, deps(store, scenario));
    expect(result.status).toBe(status);
    expect(store.runs[0]?.outcome).toBe(outcome);
  });

  it("pozycja bez pokrycia: 200 i rejected_count w ai_runs", async () => {
    const store = new FakeStore();
    const result = await runProposal({ dumpText: SAMPLE_DUMP }, deps(store, "ungrounded-item"));
    expect(result.body).toMatchObject({ rejected: 1 });
    expect(store.runs[0]).toMatchObject({ outcome: "ok", rejected_count: 1 });
  });

  it("licznik niedostępny → 503 (fail closed), log samego kodu", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const store = new FakeStore();
    store.failCount = true;
    expect((await runProposal({ dumpText: SAMPLE_DUMP }, deps(store))).status).toBe(503);
    expect(warn).toHaveBeenCalledWith("plan.count_runs.failed", { code: "PGRST301" });
  });

  it("nieoczekiwany błąd → 500, wiersz ai_runs z outcome error, w logu sama nazwa błędu (F3)", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(MockProvider.prototype, "propose").mockRejectedValue(new TypeError(`zepsute: ${SAMPLE_DUMP}`));
    const store = new FakeStore();

    expect(await runProposal({ dumpText: SAMPLE_DUMP }, deps(store))).toEqual({
      status: 500,
      body: { error: MESSAGES.failed },
    });
    expect(store.runs[0]?.outcome).toBe("error");
    expect(warn).toHaveBeenCalledWith("plan.proposal.failed", { name: "TypeError" });
    expect(JSON.stringify(warn.mock.calls)).not.toContain("Sadika");
  });

  it("nieudany zapis ai_runs nie zabiera użytkownikowi propozycji", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const store = new FakeStore();
    store.failRecord = true;
    expect((await runProposal({ dumpText: SAMPLE_DUMP }, deps(store))).status).toBe(200);
  });

  it("tytuły z „Później” trafiają do dostawcy", async () => {
    const store = new FakeStore();
    store.titles = ["Umówić dentystę"];
    const propose = vi.spyOn(MockProvider.prototype, "propose");
    await runProposal({ dumpText: SAMPLE_DUMP }, deps(store));
    expect(propose).toHaveBeenCalledWith({ dumpText: SAMPLE_DUMP, laterTitles: ["Umówić dentystę"] });
    // Magazyn dostaje bieżący dzień, bo pomija sprawy ukryte po 14 dniach (S-06).
    expect(store.titlesDay).toBe(store.runs[0]?.day_key);
  });
});

describe("runProposal: nastrój i tło (S-26)", () => {
  const dump = ["Odpisać Michałowi w sprawie weekendu.", "Jestem dziś padnięty. Umyć rower"].join("\n");

  it("do oceny idą tylko pominięte kawałki, a wraca sam nastrój", async () => {
    const judge = vi.spyOn(MockJudge.prototype, "judge");
    const result = await runProposal({ dumpText: dump }, deps(new FakeStore()));
    expect(judge).toHaveBeenCalledExactlyOnceWith(["Jestem dziś padnięty", "Umyć rower"]);
    expect(result.body.context).toEqual(["Jestem dziś padnięty"]);
  });

  it("kawałek sprawy z „Później” nie jest pominięty, więc nie idzie do oceny", async () => {
    const judge = vi.spyOn(MockJudge.prototype, "judge");
    await runProposal({ dumpText: "Umówić przegląd auta. Umyć rower" }, deps(new FakeStore()));
    expect(judge).toHaveBeenCalledExactlyOnceWith(["Umyć rower"]);
  });

  it("czas w ai_runs to czas Claude, bez oceny", async () => {
    let clock = NOW().getTime();
    vi.spyOn(MockJudge.prototype, "judge").mockImplementation(() => {
      clock += 1_500;
      return Promise.resolve({});
    });
    const store = new FakeStore();
    await runProposal({ dumpText: dump }, { ...deps(store), now: () => new Date(clock) });
    expect(store.runs[0]?.latency_ms).toBe(0);
  });

  it("nic nie pominięto, brak spraw albo brak konfiguracji: bez oceny", async () => {
    const judge = vi.spyOn(MockJudge.prototype, "judge");
    const used = { dumpText: "Odpisać Michałowi w sprawie weekendu." };
    expect((await runProposal(used, deps(new FakeStore()))).body.context).toEqual([]);
    expect((await runProposal({ dumpText: dump }, deps(new FakeStore(), "empty"))).body.context).toEqual([]);
    expect(judge).not.toHaveBeenCalled();
    const without = { ...deps(new FakeStore()), judge: null };
    expect((await runProposal({ dumpText: dump }, without)).body.context).toEqual([]);
  });

  it("błąd oceny nie zabiera propozycji, a w logu jest tylko jego rodzaj", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(MockJudge.prototype, "judge").mockRejectedValue(new TypeError(`zepsute: ${dump}`));
    const store = new FakeStore();
    const result = await runProposal({ dumpText: dump }, deps(store));
    expect(result).toMatchObject({ status: 200, body: { context: [] } });
    expect(result.body.today).toHaveLength(1);
    expect(store.runs[0]?.outcome).toBe("ok");
    expect(warn.mock.calls).toEqual([["plan.context.failed", { kind: "unknown" }]]);
  });

  it("ponad 30 kawałków: reszta nie idzie do oceny", async () => {
    const judge = vi.spyOn(MockJudge.prototype, "judge");
    const many = Array.from({ length: 40 }, (_, i) => `Rzecz numer ${String(i + 1)}`).join("\n");
    await runProposal({ dumpText: `Odpisać Michałowi w sprawie weekendu.\n${many}` }, deps(new FakeStore()));
    expect(judge.mock.calls[0]?.[0]).toHaveLength(30);
  });
});

describe("runProposal: zgoda na AI (S-09)", () => {
  function spies(store: FakeStore) {
    return {
      propose: vi.spyOn(MockProvider.prototype, "propose"),
      count: vi.spyOn(store, "countRunsOn"),
      record: vi.spyOn(store, "recordRun"),
    };
  }

  it("strażnik: ze zgodą ten sam układ woła licznik, model i zapis ai_runs", async () => {
    const store = new FakeStore();
    const consent = new FakeConsent();
    const { propose, count, record } = spies(store);

    expect((await runProposal({ dumpText: SAMPLE_DUMP }, deps(store, "valid", consent))).status).toBe(200);
    expect(consent.reads).toBe(1);
    expect(count).toHaveBeenCalledTimes(1);
    expect(propose).toHaveBeenCalledTimes(1);
    expect(record).toHaveBeenCalledTimes(1);
    expect(store.runs).toHaveLength(1);
  });

  it.each([
    ["brak zgody", null],
    ["zgoda na starą wersję", CONSENT_VERSION - 1],
  ])("403 consent_required (%s): bez licznika, modelu i ai_runs", async (_name, version) => {
    const store = new FakeStore();
    const consent = new FakeConsent();
    consent.version = version;
    const { propose, count, record } = spies(store);

    expect(await runProposal({ dumpText: SAMPLE_DUMP }, deps(store, "valid", consent))).toEqual({
      status: 403,
      body: { error: MESSAGES.consentRequired, code: "consent_required" },
    });
    expect(consent.reads).toBe(1); // zgoda faktycznie sprawdzona
    expect(count).not.toHaveBeenCalled();
    expect(propose).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
    expect(store.runs).toHaveLength(0);
  });

  it("błąd odczytu zgody → 503 (fail closed), log samego kodu, bez modelu", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const store = new FakeStore();
    const consent = new FakeConsent();
    consent.failRead = true;
    const { propose, count, record } = spies(store);

    expect(await runProposal({ dumpText: SAMPLE_DUMP }, deps(store, "valid", consent))).toEqual({
      status: 503,
      body: { error: MESSAGES.unavailable },
    });
    expect(warn).toHaveBeenCalledWith("plan.consent.failed", { code: "PGRST301" });
    expect(JSON.stringify(warn.mock.calls)).not.toContain("Sadika");
    expect(count).not.toHaveBeenCalled();
    expect(propose).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });

  it("zły zrzut → 400 przed odczytem zgody", async () => {
    const consent = new FakeConsent();
    consent.version = null;
    expect(await runProposal({ dumpText: "   " }, deps(new FakeStore(), "valid", consent))).toEqual({
      status: 400,
      body: { error: MESSAGES.badDump },
    });
    expect(consent.reads).toBe(0);
  });
});

describe("runProposal: początek dnia użytkownika (B3)", () => {
  it("limit, „Później” i ai_runs liczą ten sam dzień: o 5:00 przy starcie o 6:00 jeszcze wczorajszy", async () => {
    const store = new FakeStore();
    const result = await runProposal(
      { dumpText: SAMPLE_DUMP },
      { ...deps(store), clock: { dayStart: 6, notBefore: null }, now: () => new Date("2026-11-29T04:00:00Z") },
    );
    expect(result.status).toBe(200);
    expect(store.titlesDay).toBe("2026-11-28");
    expect(store.runs.map((run) => run.day_key)).toEqual(["2026-11-28"]);

    // Te same 20 uporządkowań: przy starcie o 6:00 wyczerpują limit, przy 4:00 to już wczorajsze.
    const [run] = store.runs;
    store.runs = Array.from({ length: DAILY_LIMIT }, () => run);
    const five = { ...deps(store), now: () => new Date("2026-11-29T04:00:00Z") };
    const six = { ...five, clock: { dayStart: 6, notBefore: null } };
    expect((await runProposal({ dumpText: SAMPLE_DUMP }, six)).status).toBe(429);
    expect((await runProposal({ dumpText: SAMPLE_DUMP }, five)).status).toBe(200);
  });
});

describe("runPlan", () => {
  async function proposalItems() {
    const result = await runProposal({ dumpText: SAMPLE_DUMP }, deps(new FakeStore()));
    const body = result.body as { today: unknown[]; later: unknown[] };
    return [...body.today, ...body.later];
  }

  it("200: zapis zrzutu i pozycji z position w każdej liście, przekierowanie do /dzisiaj", async () => {
    const store = new FakeStore();
    const result = await runPlan(
      { dumpText: SAMPLE_DUMP, items: await proposalItems() },
      { store, clock: DEFAULT_CLOCK, now: NOW },
    );

    expect(result).toEqual({ status: 200, body: { redirect: "/dzisiaj" } });
    expect(store.plans).toHaveLength(1);
    const plan = store.plans[0];
    expect(plan.day).toBe(TODAY);
    expect(plan.items.filter((i) => i.bucket === "today").map((i) => i.position)).toEqual([0, 1, 2]);
    expect(plan.items.filter((i) => i.bucket === "later").map((i) => i.position)).toEqual([0, 1]);
  });

  it("podmienione dane z przeglądarki: 5 pozycji na dziś → 422 i nic nie zapisane (reguła 1)", async () => {
    const store = new FakeStore();
    const forged = (await proposalItems()).map((i) => ({ ...(i as object), bucket: "today" }));
    const result = await runPlan({ dumpText: SAMPLE_DUMP, items: forged }, { store, clock: DEFAULT_CLOCK, now: NOW });
    expect(result).toEqual({ status: 422, body: { error: MESSAGES.tooMany, code: "too_many_today" } });
    expect(store.plans).toHaveLength(0);
  });

  // S-12: nowe sprawy dołączają do planu, a serwer pilnuje, żeby to był ten plan, który widział użytkownik.
  describe("dokładanie do planu (S-12)", () => {
    const id = (n: number) => `00000000-0000-4000-8000-00000000000${String(n)}`;
    const planned = (n: number, over: Partial<PlannedItem> = {}): PlannedItem => ({
      id: id(n),
      title: `Z planu ${String(n)}`,
      next_action: "krok",
      is_hard: false,
      due_date: null,
      status: "active",
      ...over,
    });
    const karma = manualItem("Kupić karmę dla Sadika");
    const mama = manualItem("Zadzwonić do mamy");
    // `done` domyślnie zgodne z bazą: ekran pokazuje to, co w niej jest.
    const save = (store: FakeStore, plan: object | undefined, items: object[] = [karma]) =>
      runPlan(
        {
          dumpText: `${SAMPLE_DUMP} Zadzwonić do mamy.`,
          items,
          ...(plan
            ? { plan: { done: store.current.filter((i) => i.status === "done").map((i) => i.id), ...plan } }
            : {}),
        },
        { store, clock: DEFAULT_CLOCK, now: NOW },
      );
    const withPlan = (...current: PlannedItem[]) => {
      const store = new FakeStore();
      store.current = current;
      return store;
    };

    it("plan zostaje na swoich miejscach, a nowe sprawy zajmują wolne", async () => {
      const store = withPlan(planned(1), planned(2));
      const keep = [
        { id: id(1), position: 0 },
        { id: id(2), position: 2 },
      ];
      const later = { ...mama, bucket: "later" };
      expect((await save(store, { seen: [id(1), id(2)], keep, confirmed: [] }, [karma, later])).status).toBe(200);
      expect(store.plans).toHaveLength(1);
      expect(store.plans[0]).toMatchObject({ day: TODAY, seen: [id(1), id(2)], keep });
      expect(store.plans[0]?.items.map((i) => [i.title, i.bucket, i.position])).toEqual([
        [karma.title, "today", 1],
        [mama.title, "later", 0],
      ]);
    });

    it("limit 3 liczy plan razem z nowymi, także zrobione (reguła 1)", async () => {
      const store = withPlan(planned(1), planned(2, { status: "done" }));
      const all = [
        { id: id(1), position: 0 },
        { id: id(2), position: 1 },
      ];
      const seen = [id(1), id(2)];
      expect(await save(store, { seen, keep: all, confirmed: [] }, [karma, mama])).toEqual({
        status: 422,
        body: { error: MESSAGES.tooMany, code: "too_many_today" },
      });
      expect(store.plans).toHaveLength(0);
      // Zrobiona robi miejsce (decyzja autora 26.12).
      expect((await save(store, { seen, keep: all.slice(0, 1), confirmed: [] }, [karma, mama])).status).toBe(200);
      expect(store.plans[0]?.items.map((i) => i.position)).toEqual([1, 2]);
    });

    it("inny plan niż na ekranie → 409 z bieżącym planem i nic nie zapisane", async () => {
      const store = withPlan(planned(1), planned(2));
      const seen = [id(1)];
      expect(await save(store, { seen, keep: [{ id: id(1), position: 0 }], confirmed: [] })).toEqual({
        status: 409,
        body: { error: MESSAGES.planChanged, code: "plan_changed", plan: store.current },
      });
      expect(store.plans).toHaveLength(0);
    });

    // Ekran mówi „zrobiona schodzi z listy”, a na telefonie ktoś ją właśnie odznaczył: bez tego poszłaby do „Później”.
    it.each([
      ["odznaczona", "active", [id(1)]],
      ["odhaczona", "done", []],
    ] as const)("%s gdzie indziej → 409 z bieżącym planem i nic nie zapisane", async (_name, status, done) => {
      const store = withPlan(planned(1, { status }));
      expect(await save(store, { seen: [id(1)], done, keep: [], confirmed: [] })).toEqual({
        status: 409,
        body: { error: MESSAGES.planChanged, code: "plan_changed", plan: store.current },
      });
      expect(store.plans).toHaveLength(0);
    });

    it("plan zmieniony między odczytem a zapisem: odmawia baza, a odpowiedź ma nowy plan", async () => {
      const store = withPlan(planned(1));
      store.changedMeanwhile = [planned(1), planned(3)];
      const result = await save(store, { seen: [id(1)], keep: [{ id: id(1), position: 0 }], confirmed: [] });
      expect(result.status).toBe(409);
      expect(result.body).toMatchObject({ code: "plan_changed", plan: [{ id: id(1) }, { id: id(3) }] });
    });

    it("strona otwarta przed S-12: bez planu na dziś zapisuje, z planem prosi o odświeżenie", async () => {
      expect((await save(withPlan(), undefined)).status).toBe(200);
      const store = withPlan(planned(1));
      expect(await save(store, undefined)).toEqual({
        status: 409,
        body: { error: MESSAGES.stalePage, code: "plan_changed" },
      });
      expect(store.plans).toHaveLength(0);
    });

    it("termin na dziś odłożony z planu wymaga potwierdzenia, a zrobiony schodzi bez pytania (reguła 7)", async () => {
      const urgent = { is_hard: true, due_date: TODAY };
      const store = withPlan(planned(1, urgent));
      const put = (confirmed: string[]) => save(store, { seen: [id(1)], keep: [], confirmed });
      expect(await put([])).toEqual({
        status: 409,
        body: { error: MESSAGES.deadline, code: "deadline_unconfirmed", day: TODAY },
      });
      expect((await put([id(1)])).status).toBe(200);
      store.current = [planned(1, { ...urgent, status: "done" })];
      expect((await put([])).status).toBe(200);
      expect(store.plans).toHaveLength(2);
    });

    it.each([
      ["zostaje sprawa, której nie było na ekranie", { seen: [], keep: [{ id: id(1), position: 0 }], confirmed: [] }],
      [
        "dwie sprawy na jednym miejscu",
        {
          seen: [id(1), id(2)],
          keep: [
            { id: id(1), position: 0 },
            { id: id(2), position: 0 },
          ],
          confirmed: [],
        },
      ],
      ["miejsce poza trzema", { seen: [id(1)], keep: [{ id: id(1), position: 3 }], confirmed: [] }],
    ])("400: %s", async (_name, plan) => {
      const store = withPlan(planned(1), planned(2));
      expect((await save(store, plan)).status).toBe(400);
      expect(store.plans).toHaveLength(0);
    });

    it("błąd odczytu planu to odmowa, a w logu sam kod", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const store = withPlan();
      store.failPlan = true;
      expect((await save(store, { seen: [], keep: [], confirmed: [] })).status).toBe(500);
      expect(store.plans).toHaveLength(0);
      expect(warn).toHaveBeenCalledWith("plan.create.failed", { code: "PGRST301" });
    });
  });

  // S-02: 29.11 termin raportu z MockProvider jest „na dziś”.
  describe("podział ustalony przez użytkownika (S-02)", () => {
    const DEADLINE_DAY = () => new Date("2026-11-29T09:00:00Z");
    const report = async (over: object) =>
      (await proposalItems()).map((item) =>
        (item as { is_hard: boolean }).is_hard ? { ...(item as object), bucket: "later", ...over } : item,
      );

    it("odłożony termin na dziś bez potwierdzenia → 409 i nic nie zapisane (reguła 7)", async () => {
      const store = new FakeStore();
      const items = await report({});
      const result = await runPlan(
        { dumpText: SAMPLE_DUMP, items },
        { store, clock: DEFAULT_CLOCK, now: DEADLINE_DAY },
      );
      expect(result).toEqual({
        status: 409,
        body: { error: MESSAGES.deadline, code: "deadline_unconfirmed", day: "2026-11-29" },
      });
      expect(store.plans).toHaveLength(0);
    });

    it("z potwierdzeniem zostaje w „Później”, a flaga nie trafia do bazy", async () => {
      const store = new FakeStore();
      const items = await report({ later_confirmed: true });
      const result = await runPlan(
        { dumpText: SAMPLE_DUMP, items },
        { store, clock: DEFAULT_CLOCK, now: DEADLINE_DAY },
      );
      expect(result.status).toBe(200);
      const saved = store.plans[0]?.items ?? [];
      expect(saved.filter((i) => i.is_hard).map((i) => i.bucket)).toEqual(["later"]);
      expect(saved.filter((i) => i.bucket === "today")).toHaveLength(2);
      expect(saved.some((i) => "later_confirmed" in i)).toBe(false);
    });
  });

  it("dzień planu i termin „na dziś” zależą od początku dnia użytkownika (B3)", async () => {
    // 5:00 w Warszawie 29.11. Przy 4:00 to już 29.11 (termin raportu jest na dziś), przy 6:00 jeszcze 28.11.
    const FIVE = () => new Date("2026-11-29T04:00:00Z");
    const six = { dayStart: 6, notBefore: null };
    const items = (await proposalItems()).map((item) =>
      (item as { is_hard: boolean }).is_hard ? { ...(item as object), bucket: "later" } : item,
    );
    const store = new FakeStore();

    const four = await runPlan({ dumpText: SAMPLE_DUMP, items }, { store, clock: DEFAULT_CLOCK, now: FIVE });
    expect(four.status).toBe(409);
    expect((await runPlan({ dumpText: SAMPLE_DUMP, items }, { store, clock: six, now: FIVE })).status).toBe(200);
    expect(store.plans.map((plan) => plan.day)).toEqual(["2026-11-28"]);
  });

  it("pozycja spoza zrzutu dopisana w przeglądarce nie trafia do bazy", async () => {
    const store = new FakeStore();
    const forged = [
      ...(await proposalItems()),
      {
        title: "Wymysł",
        next_action: "x",
        source_text: "Tego nie było.",
        bucket: "today",
        is_hard: false,
        due_date: null,
      },
    ];
    await runPlan({ dumpText: SAMPLE_DUMP, items: forged }, { store, clock: DEFAULT_CLOCK, now: NOW });
    expect(store.plans[0]?.items.map((i) => i.title)).not.toContain("Wymysł");
  });

  it("422, gdy po walidacji nic nie zostaje", async () => {
    const store = new FakeStore();
    const result = await runPlan(
      { dumpText: "Coś innego.", items: await proposalItems() },
      { store, clock: DEFAULT_CLOCK, now: NOW },
    );
    expect(result).toEqual({ status: 422, body: { error: MESSAGES.nothingToSave } });
    expect(store.plans).toHaveLength(0);
  });

  it("tryb bez AI: pozycje z manualItem → 200 i zapis dokładnie tych pozycji na dziś", async () => {
    const store = new FakeStore();
    const fragments = splitFragments(SAMPLE_DUMP).slice(1, 4);
    const items = fragments.map(manualItem);
    expect(items).toHaveLength(3);

    const result = await runPlan({ dumpText: SAMPLE_DUMP, items }, { store, clock: DEFAULT_CLOCK, now: NOW });

    expect(result).toEqual({ status: 200, body: { redirect: "/dzisiaj" } });
    expect(store.plans).toHaveLength(1);
    expect(store.plans[0]?.content).toBe(SAMPLE_DUMP);
    expect(store.plans[0]?.items).toEqual(items.map((item, position) => ({ ...item, position })));
  });

  it("tryb bez AI: pozycja ręczna spoza zrzutu → 422 nothingToSave", async () => {
    // Strażnik: ten sam zrzut z pozycją ręczną z jego tekstu zapisuje się.
    const guard = new FakeStore();
    const grounded = manualItem("Kupić karmę dla Sadika");
    expect(
      (await runPlan({ dumpText: SAMPLE_DUMP, items: [grounded] }, { store: guard, clock: DEFAULT_CLOCK, now: NOW }))
        .status,
    ).toBe(200);
    expect(guard.plans[0]?.items).toHaveLength(1);

    const store = new FakeStore();
    const result = await runPlan(
      { dumpText: SAMPLE_DUMP, items: [manualItem("Kupić karmę dla kota")] },
      { store, clock: DEFAULT_CLOCK, now: NOW },
    );
    expect(result).toEqual({ status: 422, body: { error: MESSAGES.nothingToSave } });
    expect(store.plans).toHaveLength(0);
  });

  it("400 przy złym kształcie żądania", async () => {
    expect(
      (await runPlan({ dumpText: SAMPLE_DUMP, items: "x" }, { store: new FakeStore(), clock: DEFAULT_CLOCK, now: NOW }))
        .status,
    ).toBe(400);
  });

  it("błąd bazy → 500, log samego kodu", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const store = new FakeStore();
    store.failCreate = true;
    const result = await runPlan(
      { dumpText: SAMPLE_DUMP, items: await proposalItems() },
      { store, clock: DEFAULT_CLOCK, now: NOW },
    );
    expect(result.status).toBe(500);
    expect(warn).toHaveBeenCalledWith("plan.create.failed", { code: "22023" });
  });
});
