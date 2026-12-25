import { afterEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_CLOCK, type DayClock } from "./day";
import { StoreError } from "./plan-service";
import { setDayStart, SETTINGS_MESSAGES, withDayClock, type SettingsStore } from "./settings";

class FakeSettings implements SettingsStore {
  saved: DayClock[] = [];
  failRead = false;
  failSave = false;

  constructor(public clock: DayClock = DEFAULT_CLOCK) {}

  readClock() {
    return this.failRead ? Promise.reject(new StoreError("PGRST205")) : Promise.resolve(this.clock);
  }
  saveClock(clock: { dayStart: number; notBefore: string }) {
    if (this.failSave) return Promise.reject(new StoreError("23514"));
    this.saved.push(clock);
    this.clock = clock;
    return Promise.resolve();
  }
}

const at = (iso: string) => () => new Date(iso);

afterEach(() => {
  vi.restoreAllMocks();
});

describe("setDayStart", () => {
  it("w środku dnia: zapisuje godzinę i trwający dzień, nowy dzień się nie zaczyna", async () => {
    const store = new FakeSettings();
    // 5:00 w Warszawie 26.12: przy 4:00 dzień 26.12 już trwa.
    const result = await setDayStart({ dayStart: 6 }, { store, now: at("2026-12-26T04:00:00Z") });
    expect(result).toEqual({ status: 200, body: { dayStart: 6, newDay: false } });
    expect(store.saved).toEqual([{ dayStart: 6, notBefore: "2026-12-26" }]);
  });

  it("o 1:00 przesunięcie na 0:00 zaczyna nowy dzień od razu i mówi o tym", async () => {
    const store = new FakeSettings();
    const result = await setDayStart({ dayStart: 0 }, { store, now: at("2026-12-26T00:00:00Z") });
    expect(result).toEqual({ status: 200, body: { dayStart: 0, newDay: true } });
    expect(store.saved).toEqual([{ dayStart: 0, notBefore: "2026-12-25" }]);
  });

  it("powrót do 4:00 po takiej zmianie nie cofa już dnia", async () => {
    const store = new FakeSettings();
    await setDayStart({ dayStart: 0 }, { store, now: at("2026-12-26T00:00:00Z") });
    const back = await setDayStart({ dayStart: 4 }, { store, now: at("2026-12-26T00:05:00Z") });
    expect(back.body).toEqual({ dayStart: 4, newDay: false });
    expect(store.clock).toEqual({ dayStart: 4, notBefore: "2026-12-26" });
  });

  it.each([{ dayStart: 0 }, { dayStart: 8 }])("przyjmuje skrajną godzinę %o", async (body) => {
    expect((await setDayStart(body, { store: new FakeSettings() })).status).toBe(200);
  });

  it.each([{ dayStart: -1 }, { dayStart: 9 }, { dayStart: 4.5 }, { dayStart: "6" }, {}, null])(
    "odrzuca %o i niczego nie zapisuje",
    async (body) => {
      const store = new FakeSettings();
      expect(await setDayStart(body, { store })).toEqual({ status: 400, body: { error: SETTINGS_MESSAGES.badHour } });
      expect(store.saved).toEqual([]);
    },
  );

  it.each(["failRead", "failSave"] as const)("błąd bazy (%s) → 500, w logu sam kod", async (failure) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const store = new FakeSettings();
    store[failure] = true;
    expect(await setDayStart({ dayStart: 6 }, { store })).toEqual({
      status: 500,
      body: { error: SETTINGS_MESSAGES.saveFailed },
    });
    expect(store.saved).toEqual([]);
    expect(warn).toHaveBeenCalledWith("settings.day_start.failed", {
      code: failure === "failRead" ? "PGRST205" : "23514",
    });
  });
});

describe("withDayClock", () => {
  it("przekazuje zegar użytkownika dalej", async () => {
    const clock = { dayStart: 6, notBefore: "2026-12-26" };
    const next = vi.fn((_clock: DayClock) => Promise.resolve({ status: 200, body: {} }));
    expect(await withDayClock(new FakeSettings(clock), "Niedostępne.", next)).toEqual({ status: 200, body: {} });
    expect(next).toHaveBeenCalledWith(clock);
  });

  it("bez odczytu odmawia, zamiast liczyć dzień od 4:00 (fail closed)", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const store = new FakeSettings();
    store.failRead = true;
    const next = vi.fn(() => Promise.resolve({ status: 200, body: {} }));
    expect(await withDayClock(store, "Niedostępne.", next)).toEqual({ status: 503, body: { error: "Niedostępne." } });
    expect(next).not.toHaveBeenCalled();
  });
});
