import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

import { freshLaterFilter } from "./later";
import { supabaseStore } from "./plan-store";

const DAY = "2026-12-24";

const row = (dump: string, title: string, over: Record<string, unknown> = {}) => ({
  id: `${dump}-${title}`,
  dump_id: dump,
  title,
  due_date: null,
  is_hard: false,
  day_key: "2026-12-20",
  status: "active",
  bucket: "later",
  ...over,
});

// Atrapa oddaje wiersze od najnowszego i zapisuje filtry, żeby test zauważył brak któregoś z nich.
function fakeDb(rows: unknown[]) {
  const calls: [string, ...unknown[]][] = [];
  const builder: Record<string, unknown> = {
    then: (resolve: (v: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(resolve),
  };
  for (const name of ["select", "eq", "in", "or", "order"]) {
    builder[name] = (...args: unknown[]) => {
      calls.push([name, ...args]);
      return builder;
    };
  }
  return { db: { from: () => builder } as unknown as SupabaseClient, calls };
}

describe("laterTitles (S-06)", () => {
  it("pyta tylko o własne, jeszcze widoczne sprawy", async () => {
    const { db, calls } = fakeDb([]);
    await supabaseStore(db, "u1").laterTitles(DAY);
    expect(calls).toContainEqual(["eq", "user_id", "u1"]);
    expect(calls).toContainEqual(["or", freshLaterFilter(DAY)]);
    expect(calls).toContainEqual(["order", "created_at", { ascending: false }]);
  });

  it("pomija sprawę ukrytą za zrobioną kopią, żeby wpisana ponownie nie przepadła", async () => {
    const { db } = fakeDb([
      row("nowy", "Kupić karmę", { status: "done", bucket: "today" }),
      row("nowy", "Umówić dentystę"),
      row("stary", "Kupić karmę"),
    ]);
    expect(await supabaseStore(db, "u1").laterTitles(DAY)).toEqual(["Umówić dentystę"]);
  });

  it("nie wysyła spraw z koszyka „dzisiaj” i wysyła najwyżej 30 tytułów", async () => {
    const many = Array.from({ length: 40 }, (_, n) => row("a", `Sprawa ${String(n)}`));
    const { db } = fakeDb([row("a", "Z planu", { bucket: "today" }), ...many]);
    const titles = await supabaseStore(db, "u1").laterTitles(DAY);
    expect(titles).toHaveLength(30);
    expect(titles[0]).toBe("Sprawa 0");
  });
});
