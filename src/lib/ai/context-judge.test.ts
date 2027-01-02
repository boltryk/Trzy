import { describe, expect, it, vi } from "vitest";

import { CONTEXT_THRESHOLD, readContext } from "./context-judge";
import { JEV_MODEL, JevJudge } from "./jev-judge";

const reply = (...values: unknown[]) => ({
  answers: Object.fromEntries(values.map((context, i) => [`p${String(i)}`, { probabilities: { context } }])),
});

describe("readContext (S-26)", () => {
  const pieces = ["jestem dziś padnięty", "śmieci", "umyć rower"];

  it("za nastrój uznaje tylko to, czego model jest pewny", () => {
    expect(readContext(reply(CONTEXT_THRESHOLD, 0.94, 0), pieces)).toEqual(["jestem dziś padnięty"]);
  });

  it.each([
    ["brak treści", undefined],
    ["tekst", "context"],
    ["brak odpowiedzi", {}],
    ["puste odpowiedzi", { answers: {} }],
    ["liczba spoza zakresu albo nie liczba", reply(7, "1", null)],
    ["inny kształt", { answers: { p0: { choice: "context" } } }],
  ])("%s: nic nie znika z listy pominiętych", (_name, raw) => {
    expect(readContext(raw, pieces)).toEqual([]);
  });

  it("jedna zepsuta odpowiedź nie psuje pozostałych", () => {
    expect(readContext(reply("?", 0, 1), pieces)).toEqual(["umyć rower"]);
  });
});

describe("JevJudge", () => {
  const ok = () => Promise.resolve(new Response(JSON.stringify(reply(1)), { status: 200 }));

  it("wysyła same kawałki, w trybie bez przechowywania danych", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(ok);
    expect(await new JevJudge({ apiKey: "test-key", fetch: fetchMock }).judge(["boli mnie głowa"])).toEqual(reply(1));
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("https://openrouter.ai/api/v1/decisions");
    const body = JSON.parse(init?.body as string) as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(["model", "provider", "questions", "state"]);
    expect(body).toMatchObject({
      model: JEV_MODEL,
      state: "boli mnie głowa",
      provider: { data_collection: "deny", zdr: true },
      questions: { p0: { type: "choice" } },
    });
  });

  it("błąd serwera i sieci: unavailable, bez ponawiania i bez treści w błędzie", async () => {
    const failing = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("echo: boli mnie głowa", { status: 502 }))
      .mockRejectedValueOnce(new TypeError("boli mnie głowa"));
    const judge = new JevJudge({ apiKey: "test-key", fetch: failing });
    for (let i = 0; i < 2; i++) {
      const error = await judge.judge(["boli mnie głowa"]).catch((err: unknown) => err);
      expect(error).toMatchObject({ kind: "unavailable" });
      expect(String(error)).not.toContain("głowa");
    }
    expect(failing).toHaveBeenCalledTimes(2);
  });

  it("po przekroczeniu czasu przerywa zapytanie", async () => {
    const hanging: typeof fetch = (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(init.signal?.reason as Error);
        });
      });
    await expect(new JevJudge({ apiKey: "k", fetch: hanging, timeoutMs: 5 }).judge(["x"])).rejects.toMatchObject({
      kind: "timeout",
    });
  });
});
