import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

import { freshLaterFilter } from "./later";
import { PLAN_CHANGED } from "./plan-service";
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

describe("changePlan (S-12)", () => {
  const change = {
    day: DAY,
    dump: { content: "Kawa", items: [] },
    seen: ["a", "b"],
    keep: [{ id: "a", position: 0 }],
  };
  const rpcDb = (error: { code: string } | null) => {
    const calls: unknown[][] = [];
    const rpc = (...args: unknown[]) => {
      calls.push(args);
      return Promise.resolve({ data: null, error });
    };
    return { db: { rpc } as unknown as SupabaseClient, calls };
  };

  it("oddaje bazie plan widziany i docelowy razem ze zrzutem", async () => {
    const { db, calls } = rpcDb(null);
    await supabaseStore(db, "u1").changePlan(change);
    expect(calls).toEqual([
      ["change_plan", { p_day_key: DAY, p_seen: ["a", "b"], p_plan: change.keep, p_content: "Kawa", p_items: [] }],
    ]);
  });

  it("samo przeniesienie idzie bez zrzutu", async () => {
    const { db, calls } = rpcDb(null);
    await supabaseStore(db, "u1").changePlan({ ...change, dump: null });
    expect(calls[0]?.[1]).toMatchObject({ p_content: null, p_items: null });
  });

  it("odmowę bazy przenosi samym kodem", async () => {
    await expect(supabaseStore(rpcDb({ code: PLAN_CHANGED }).db, "u1").changePlan(change)).rejects.toMatchObject({
      code: PLAN_CHANGED,
    });
  });
});
