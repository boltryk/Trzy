import { describe, expect, it } from "vitest";

import { MockProvider, SAMPLE_DUMP } from "./mock-provider";
import { AIProviderError } from "./provider";

const input = { dumpText: SAMPLE_DUMP, laterTitles: [] };

interface Item {
  source_text: string;
  bucket: string;
  is_hard: boolean;
}

async function itemsOf(scenario: ConstructorParameters<typeof MockProvider>[0]): Promise<Item[]> {
  const raw = (await new MockProvider(scenario).propose(input)) as { items: Item[] };
  return raw.items;
}

describe("MockProvider", () => {
  it("valid: 3 pozycje na dziś (jedna z twardym terminem) i 2 na później, każda z pokryciem w zrzucie", async () => {
    const items = await itemsOf("valid");
    expect(items.filter((i) => i.bucket === "today")).toHaveLength(3);
    expect(items.filter((i) => i.bucket === "later")).toHaveLength(2);
    expect(items.some((i) => i.is_hard)).toBe(true);
    for (const item of items) expect(SAMPLE_DUMP).toContain(item.source_text);
  });

  it("empty: 0 pozycji", async () => {
    expect(await itemsOf("empty")).toHaveLength(0);
  });

  it("single-item: 1 pozycja na dziś, nic na później", async () => {
    const items = await itemsOf("single-item");
    expect(items).toHaveLength(1);
    expect(items[0]?.bucket).toBe("today");
    expect(SAMPLE_DUMP).toContain(items[0]?.source_text);
  });

  it("many-items: 20 pozycji, każda z innym source_text obecnym w zrzucie", async () => {
    const items = await itemsOf("many-items");
    expect(items).toHaveLength(20);
    expect(new Set(items.map((i) => i.source_text)).size).toBe(20);
    for (const item of items) expect(SAMPLE_DUMP).toContain(item.source_text);
  });

  it("too-many-today: 4 pozycje na dziś, czyli więcej niż limit 3", async () => {
    const items = await itemsOf("too-many-today");
    expect(items.filter((i) => i.bucket === "today")).toHaveLength(4);
  });

  it("ungrounded-item: dokładnie jedna pozycja bez pokrycia w zrzucie", async () => {
    const items = await itemsOf("ungrounded-item");
    expect(items.filter((i) => !SAMPLE_DUMP.includes(i.source_text))).toHaveLength(1);
  });

  it("malformed: odpowiedź nie jest poprawnym JSON", async () => {
    const raw = await new MockProvider("malformed").propose(input);
    expect(typeof raw).toBe("string");
    expect(() => JSON.parse(raw as string) as unknown).toThrow();
  });

  it("timeout: odrzuca AIProviderError z kind timeout", async () => {
    const result = new MockProvider("timeout").propose(input);
    await expect(result).rejects.toBeInstanceOf(AIProviderError);
    await expect(result).rejects.toMatchObject({ kind: "timeout" });
  });

  it("unavailable: odrzuca AIProviderError z kind unavailable", async () => {
    const result = new MockProvider("unavailable").propose(input);
    await expect(result).rejects.toBeInstanceOf(AIProviderError);
    await expect(result).rejects.toMatchObject({ kind: "unavailable" });
  });
});
