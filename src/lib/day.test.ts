import { describe, expect, it } from "vitest";

import { addDays, calendarDay, dayKey, DEFAULT_CLOCK, isDueByToday, warsawTime } from "./day";

describe("dayKey: domyślny początek dnia 4:00", () => {
  it("zimą (UTC+1): 3:59 w Warszawie to jeszcze poprzedni dzień, 4:00 już nowy", () => {
    expect(dayKey(new Date("2026-11-28T02:59:00Z"), DEFAULT_CLOCK)).toBe("2026-11-27");
    expect(dayKey(new Date("2026-11-28T03:00:00Z"), DEFAULT_CLOCK)).toBe("2026-11-28");
  });

  it("latem (UTC+2): granica 4:00 czasu lokalnego, nie UTC", () => {
    expect(dayKey(new Date("2026-07-15T01:59:00Z"), DEFAULT_CLOCK)).toBe("2026-07-14");
    expect(dayKey(new Date("2026-07-15T02:00:00Z"), DEFAULT_CLOCK)).toBe("2026-07-15");
  });

  it("noc zmiany czasu na letni (29.03.2026): 4:00 CEST to już niedziela", () => {
    expect(dayKey(new Date("2026-03-29T01:59:00Z"), DEFAULT_CLOCK)).toBe("2026-03-28");
    expect(dayKey(new Date("2026-03-29T02:00:00Z"), DEFAULT_CLOCK)).toBe("2026-03-29");
  });

  it("sylwester: 0:30 w nocy 1.01 to jeszcze 31.12, 4:00 to już nowy rok", () => {
    expect(dayKey(new Date("2026-12-31T23:30:00Z"), DEFAULT_CLOCK)).toBe("2026-12-31");
    expect(dayKey(new Date("2027-01-01T03:00:00Z"), DEFAULT_CLOCK)).toBe("2027-01-01");
  });
});

describe("dayKey: własny początek dnia (B3)", () => {
  const start = (dayStart: number) => ({ dayStart, notBefore: null });

  it("6:00: 5:59 to jeszcze wczoraj, 6:00 już dziś", () => {
    expect(dayKey(new Date("2026-12-26T04:59:00Z"), start(6))).toBe("2026-12-25");
    expect(dayKey(new Date("2026-12-26T05:00:00Z"), start(6))).toBe("2026-12-26");
  });

  it("0:00: nowy dzień zaczyna się razem z datą", () => {
    expect(dayKey(new Date("2026-12-25T22:59:00Z"), start(0))).toBe("2026-12-25");
    expect(dayKey(new Date("2026-12-25T23:00:00Z"), start(0))).toBe("2026-12-26");
  });

  it("8:00, najpóźniejsza godzina: 7:59 to jeszcze wczoraj", () => {
    expect(dayKey(new Date("2026-12-26T06:59:00Z"), start(8))).toBe("2026-12-25");
    expect(dayKey(new Date("2026-12-26T07:00:00Z"), start(8))).toBe("2026-12-26");
  });

  it("2:00 w noc zmiany czasu na letni (29.03.2026, godziny 2 nie ma): dzień zaczyna się o 3:00", () => {
    expect(dayKey(new Date("2026-03-29T00:59:00Z"), start(2))).toBe("2026-03-28");
    expect(dayKey(new Date("2026-03-29T01:00:00Z"), start(2))).toBe("2026-03-29");
  });

  it("3:00 w noc zmiany czasu na zimowy (25.10.2026, godzina 2 jest dwa razy): dzień zaczyna się raz", () => {
    expect(dayKey(new Date("2026-10-25T00:30:00Z"), start(3))).toBe("2026-10-24");
    expect(dayKey(new Date("2026-10-25T01:30:00Z"), start(3))).toBe("2026-10-24");
    expect(dayKey(new Date("2026-10-25T02:00:00Z"), start(3))).toBe("2026-10-25");
  });
});

describe("dayKey: zmiana godziny nie cofa dnia (notBefore)", () => {
  // 5:00 w Warszawie 26.12, ktoś przesunął początek dnia z 4:00 na 6:00: dzień 26.12 już trwa.
  const moved = { dayStart: 6, notBefore: "2026-12-26" };

  it("dzisiejszy dzień trwa dalej, nowa godzina działa od jutra", () => {
    expect(dayKey(new Date("2026-12-26T04:00:00Z"), moved)).toBe("2026-12-26");
    expect(dayKey(new Date("2026-12-26T22:00:00Z"), moved)).toBe("2026-12-26");
    expect(dayKey(new Date("2026-12-27T04:59:00Z"), moved)).toBe("2026-12-26");
    expect(dayKey(new Date("2026-12-27T05:00:00Z"), moved)).toBe("2026-12-27");
  });

  it("dawna zmiana niczego już nie przesuwa", () => {
    expect(dayKey(new Date("2027-01-10T04:00:00Z"), moved)).toBe("2027-01-09");
  });

  it("data z przyszłości nie wyprzedzi kalendarza (błędny wiersz nie daje nowego limitu AI)", () => {
    const forged = { dayStart: 4, notBefore: "2099-01-01" };
    expect(dayKey(new Date("2026-12-26T01:00:00Z"), forged)).toBe("2026-12-26");
    expect(dayKey(new Date("2026-12-26T12:00:00Z"), forged)).toBe("2026-12-26");
  });
});

describe("calendarDay", () => {
  it("data z kalendarza w Warszawie, bez granicy dnia", () => {
    expect(calendarDay(new Date("2026-12-25T22:59:00Z"))).toBe("2026-12-25");
    expect(calendarDay(new Date("2026-12-25T23:30:00Z"))).toBe("2026-12-26");
  });
});

describe("warsawTime", () => {
  it("zimą (UTC+1): godzina lokalna to UTC + 1", () => {
    expect(warsawTime(new Date("2026-11-28T10:05:00Z"))).toBe("11:05");
  });

  it("latem (UTC+2): godzina lokalna to UTC + 2", () => {
    expect(warsawTime(new Date("2026-07-15T21:30:00Z"))).toBe("23:30");
  });

  it("noc zmiany czasu na letni (29.03.2026): po 1:59 CET od razu 3:00 CEST", () => {
    expect(warsawTime(new Date("2026-03-29T00:59:00Z"))).toBe("01:59");
    expect(warsawTime(new Date("2026-03-29T01:00:00Z"))).toBe("03:00");
  });

  it("noc zmiany czasu na zimowy (25.10.2026): 2:30 występuje dwa razy", () => {
    expect(warsawTime(new Date("2026-10-25T00:30:00Z"))).toBe("02:30");
    expect(warsawTime(new Date("2026-10-25T01:30:00Z"))).toBe("02:30");
  });

  it("północ i noc w zegarze 24-godzinnym: „00:00”, „00:30”, nie „24:00”", () => {
    expect(warsawTime(new Date("2026-12-31T23:00:00Z"))).toBe("00:00");
    expect(warsawTime(new Date("2026-12-31T23:30:00Z"))).toBe("00:30");
  });
});

describe("addDays", () => {
  it("przechodzi przez koniec miesiąca i roku", () => {
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("isDueByToday", () => {
  it("dziś i termin miniony są pilne, jutro i później nie", () => {
    expect(isDueByToday("2026-11-28", "2026-11-28")).toBe(true);
    expect(isDueByToday("2026-11-20", "2026-11-28")).toBe(true);
    expect(isDueByToday("2026-11-29", "2026-11-28")).toBe(false);
    expect(isDueByToday("2026-11-30", "2026-11-28")).toBe(false);
  });
});
