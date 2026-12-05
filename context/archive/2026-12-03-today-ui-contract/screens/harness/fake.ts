const mode = process.env.HARNESS_MODE ?? "full";
const ROWS: Record<string, unknown[]> = {
  dumps: mode === "empty" ? [] : [
    { id: "00000000-0000-4000-8000-0000000000d1", content: "trzeba zadzwonić do przychodni, odpisać Karolinie, czynsz do jutra?, torba na trening", created_at: "2026-12-04T08:00:00Z", updated_at: "2026-12-04T09:10:00Z" },
    { id: "00000000-0000-4000-8000-0000000000d0", content: "zapłacić czynsz, oddać książkę do biblioteki", created_at: "2026-12-03T19:30:00Z", updated_at: "2026-12-03T19:30:00Z" },
  ],
  items: [
    { dump_id: "00000000-0000-4000-8000-0000000000d1", title: "Zadzwonić do przychodni", bucket: "today", position: 0 },
    { dump_id: "00000000-0000-4000-8000-0000000000d1", title: "Odpisać Karolinie", bucket: "today", position: 1 },
    { dump_id: "00000000-0000-4000-8000-0000000000d1", title: "Kupić prezent dla mamy", bucket: "later", position: 2 },
    { dump_id: "00000000-0000-4000-8000-0000000000d0", title: "Zapłacić czynsz", bucket: "today", position: 0 },
  ],
  ai_consents: [{ version: 1, accepted_at: "2026-11-30T10:00:00Z" }],
};
export const fakeDb = () => ({
  from(table: string) {
    let single = false;
    const chain: object = new Proxy({}, { get(_t, k) {
      if (k === "then") return (res: (v: unknown) => unknown) => { const rows = ROWS[table] ?? []; return res({ data: single ? (rows[0] ?? null) : rows, error: null, count: rows.length }); };
      return () => { if (k === "single" || k === "maybeSingle") single = true; return chain; };
    } });
    return chain;
  },
  rpc: async () => ({ data: null, error: null }),
});
