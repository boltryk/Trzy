import { describe, expect, it } from "vitest";

import { dayLabel } from "./day-label";

describe("dayLabel", () => {
  it("nazywa dzień z klucza, z wielkiej litery i w dopełniaczu", () => {
    expect(dayLabel("2026-12-25")).toEqual({ weekday: "Piątek", date: "25 grudnia" });
  });

  it("nie przesuwa daty na granicy roku i czasu letniego", () => {
    expect(dayLabel("2027-01-01")).toEqual({ weekday: "Piątek", date: "1 stycznia" });
    expect(dayLabel("2027-03-28")).toEqual({ weekday: "Niedziela", date: "28 marca" });
  });
});
