import { afterEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_CLOCK } from "../day";
import { SAMPLE_DUMP } from "./mock-provider";
import { OpenRouterProvider } from "./openrouter-provider";
import { AIProviderError } from "./provider";

const input = { dumpText: SAMPLE_DUMP, laterTitles: ["Umówić dentystę"] };
const NOW = () => new Date("2026-11-28T10:00:00Z");

const ok = (content: unknown) => new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
const fail = (status: number) =>
  new Response(JSON.stringify({ error: { code: status, message: `echo: ${SAMPLE_DUMP}` } }), { status });

function provider(fetchMock: typeof fetch, timeoutMs?: number) {
  return new OpenRouterProvider({
    apiKey: "test-key",
    model: "test/model",
    clock: DEFAULT_CLOCK,
    fetch: fetchMock,
    timeoutMs,
    now: NOW,
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("OpenRouterProvider: treść żądania", () => {
  it("wymusza politykę prywatności i schemat JSON, nie wysyła pola user", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(ok('{"items":[]}'));
    await provider(fetchMock).propose(input);

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("https://openrouter.ai/api/v1/chat/completions");
    const body = JSON.parse(init?.body as string) as Record<string, unknown>;
    expect(body.provider).toEqual({ require_parameters: true, data_collection: "deny", zdr: true });
    expect(body.response_format).toMatchObject({ type: "json_schema", json_schema: { strict: true } });
    expect(body).not.toHaveProperty("user");
    expect(body.model).toBe("test/model");
  });

  it("do modelu idą tylko zrzut, data dnia, godzina i tytuły z „Później”", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(ok('{"items":[]}'));
    await provider(fetchMock).propose(input);

    const body = JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string) as { messages: { content: string }[] };
    const userMessage = body.messages[1]?.content ?? "";
    expect(userMessage).toContain(SAMPLE_DUMP);
    expect(userMessage).toContain("Umówić dentystę");
    expect(userMessage).toContain("2026-11-28");
  });

  it("data i godzina w Warszawie liczone z tego samego wstrzykniętego now", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(ok('{"items":[]}'));
    // 2:30 UTC zimą = 3:30 w Warszawie: przed 4:00, więc dzień Trzy to jeszcze 27.11
    const night = new OpenRouterProvider({
      apiKey: "test-key",
      model: "test/model",
      clock: DEFAULT_CLOCK,
      fetch: fetchMock,
      now: () => new Date("2026-11-28T02:30:00Z"),
    });
    await night.propose(input);

    const body = JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string) as { messages: { content: string }[] };
    expect(body.messages[1]?.content).toMatch(/^Data dnia: 2026-11-27, godzina w Warszawie: 03:30 \(noc: /);
  });

  it("data dnia idzie za początkiem dnia użytkownika, ale sama godzina startu nie trafia do modelu (B3)", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(() => Promise.resolve(ok('{"items":[]}')));
    const at = async (dayStart: number, iso: string) => {
      const clock = { dayStart, notBefore: null };
      const options = { apiKey: "test-key", model: "test/model", clock, fetch: fetchMock, now: () => new Date(iso) };
      await new OpenRouterProvider(options).propose(input);
      const body = JSON.parse(fetchMock.mock.lastCall?.[1]?.body as string) as { messages: { content: string }[] };
      return body.messages[1]?.content.split("\n")[0];
    };
    // 5:30 w Warszawie: przy 6:00 dzień jeszcze trwa, przy 0:00 to zwykły ranek.
    expect(await at(6, "2026-11-28T04:30:00Z")).toBe(
      "Data dnia: 2026-11-27, godzina w Warszawie: 05:30 (noc: dzień jeszcze trwa, data kalendarzowa to 2026-11-28)",
    );
    expect(await at(0, "2026-11-28T04:30:00Z")).toBe("Data dnia: 2026-11-28, godzina w Warszawie: 05:30");
  });

  it("zwraca surową treść odpowiedzi jako dane do walidacji", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(ok('{"items":[]}'));
    expect(await provider(fetchMock).propose(input)).toBe('{"items":[]}');
  });
});

describe("OpenRouterProvider: błędy", () => {
  it("408 → timeout, bez ponowienia", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(fail(408));
    await expect(provider(fetchMock).propose(input)).rejects.toMatchObject({ kind: "timeout" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("503 → unavailable po jednej ponownej próbie", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(() => Promise.resolve(fail(503)));
    const result = provider(fetchMock).propose(input);
    await expect(result).rejects.toBeInstanceOf(AIProviderError);
    await expect(result).rejects.toMatchObject({ kind: "unavailable" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("ponowna próba po 503 może się udać", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(fail(503)).mockResolvedValueOnce(ok("{}"));
    expect(await provider(fetchMock).propose(input)).toBe("{}");
  });

  it("brak odpowiedzi w czasie → timeout (AbortController)", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const hanging: typeof fetch = (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("aborted", "AbortError"));
        });
      });
    await expect(provider(hanging, 10).propose(input)).rejects.toMatchObject({ kind: "timeout" });
  });

  it("błąd sieci → unavailable", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(new TypeError("fetch failed"));
    await expect(provider(fetchMock).propose(input)).rejects.toMatchObject({ kind: "unavailable" });
  });

  it("200 z zepsutym JSON → unavailable z kodem bad_response, nie network (F4)", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementation(() => Promise.resolve(new Response("<html>", { status: 200 })));
    await expect(provider(fetchMock).propose(input)).rejects.toMatchObject({ kind: "unavailable" });
    expect(warn).toHaveBeenCalledWith("ai.openrouter.failed", { status: 200, code: "bad_response" });
    expect(warn).not.toHaveBeenCalledWith("ai.openrouter.failed", { code: "network" });
  });

  it("log błędu zawiera status i kod, nigdy treści zrzutu (reguła 6)", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(() => Promise.resolve(fail(429)));
    await expect(provider(fetchMock).propose(input)).rejects.toBeInstanceOf(AIProviderError);

    expect(warn).toHaveBeenCalledWith("ai.openrouter.failed", { status: 429, code: 429 });
    const logged = JSON.stringify(warn.mock.calls);
    expect(logged).not.toContain("Sadika");
    expect(logged).not.toContain("echo");
  });
});
