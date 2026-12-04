import { experimental_AstroContainer as AstroContainer } from "astro/container";
import reactRenderer from "@astrojs/react/server.js";
import { it, vi } from "vitest";
import fs from "node:fs";
const base = { dump_id: "d1", created_at: "2026-12-04T08:00:00Z", due_date: null, is_hard: false };
const ITEMS = [
  { ...base, id: "00000000-0000-4000-8000-000000000001", title: "Zadzwonić do przychodni", next_action: "Wybierz numer i zapytaj o termin", position: 0, status: "active", is_hard: true, due_date: "2026-12-04" },
  { ...base, id: "00000000-0000-4000-8000-000000000002", title: "Odpisać Karolinie", next_action: "Otwórz Messengera i napisz dwa zdania", position: 1, status: "done" },
  { ...base, id: "00000000-0000-4000-8000-000000000003", title: "Spakować torbę na trening", next_action: "Wyjmij buty z szafy", position: 2, status: "active" },
];
const DUE = [{ ...base, id: "00000000-0000-4000-8000-000000000004", dump_id: "d0", title: "Zapłacić czynsz", next_action: "Otwórz aplikację banku", position: 0, status: "active", is_hard: true, due_date: "2026-12-03" }];
const mode = process.env.HARNESS_MODE ?? "full";
vi.mock("@/lib/supabase", async (o) => { const { fakeDb } = await import("./fake"); return { ...(await o<object>()), createClient: () => fakeDb() }; });
vi.mock("@/lib/today-plan", async (o) => ({ ...(await o<object>()), loadToday: async () => (mode === "empty" ? [] : ITEMS), loadDueFromLater: async () => (mode === "empty" ? [] : DUE) }));
vi.mock("@/lib/consent", async (o) => ({ ...(await o<object>()), hasCurrentConsent: async () => true }));
it("render", async () => {
  const c = await AstroContainer.create();
  c.addServerRenderer({ renderer: reactRenderer });
  c.addClientRenderer({ name: "@astrojs/react", entrypoint: "@astrojs/react/client.js" });
  const locals = { user: { id: "u1", email: "test@example.com" } };
  const pages: [string, string][] = [["today", "/dzisiaj"], ["dump", "/"], ["historia", "/historia"], ["zgoda", "/zgoda"]];
  for (const [name, url] of pages) {
    try {
      const mod = await import(`/home/user/Trzy/src/pages${url === "/" ? "/index" : url}.astro`);
      const html = await c.renderToString(mod.default, { locals, request: new Request("http://localhost:4321" + url) });
      fs.writeFileSync("/tmp/claude-0/-home-user-Trzy/5697d905-91d3-5577-82b6-ead82f17d4d2/scratchpad/harness/" + name + "-" + mode + ".html", html);
    } catch (e) { fs.writeFileSync("/tmp/claude-0/-home-user-Trzy/5697d905-91d3-5577-82b6-ead82f17d4d2/scratchpad/harness/" + name + "-" + mode + ".err", String((e as Error).stack)); }
  }
});
