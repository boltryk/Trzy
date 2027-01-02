import { afterEach, describe, expect, it, vi } from "vitest";

import { CONTEXT_THRESHOLD, readContext } from "./context-judge";
import { JEV_MODEL, JevJudge } from "./jev-judge";

const reply = (...values: unknown[]) => ({
  answers: Object.fromEntries(values.map((context, i) => [`p${String(i)}`, { probabilities: { context } }])),
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("readContext (S-26)", () => {
  const pieces = ["jestem dziś padnięty", "śmieci", "umyć rower"];

  it("za nastrój uznaje tylko to, czego model jest pewny", () => {
    expect(readContext(reply(CONTEXT_THRESHOLD, CONTEXT_THRESHOLD - 0.01, 0), pieces)).toEqual([
      "jestem dziś padnięty",
    ]);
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
  it("każdy kawałek ma własne pytanie pod własnym kluczem, a „sprawa” stoi pierwsza", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(ok);
    await new JevJudge({ apiKey: "test-key", fetch: fetchMock }).judge(["boli mnie głowa", "umyć rower"]);
    const body = JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string) as {
      questions: Record<string, { instructions: string; criteria: object }>;
    };
    expect(Object.keys(body.questions)).toEqual(["p0", "p1"]);
    expect(body.questions.p0.instructions).toContain("boli mnie głowa");
    expect(body.questions.p0.instructions).not.toContain("umyć rower");
    expect(body.questions.p1.instructions).toContain("umyć rower");
    expect(Object.keys(body.questions.p0.criteria)).toEqual(["task", "context"]);
    expect(timeout).toHaveBeenCalledWith(2_000);
  });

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
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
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
    expect(warn.mock.calls).toEqual([["ai.jev.failed", { status: 502 }]]);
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
