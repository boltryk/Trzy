import { afterEach, describe, expect, it, vi } from "vitest";

import {
  acceptConsent,
  CONSENT_MESSAGES,
  CONSENT_TEXT,
  CONSENT_VERSION,
  hasCurrentConsent,
  withdrawConsent,
  type ConsentStore,
} from "./consent";
import { StoreError } from "./plan-service";

class FakeConsent implements ConsentStore {
  version: number | null = null;
  accepted: number[] = [];
  withdrawals = 0;
  failRead = false;
  failWrite = false;

  currentVersion() {
    if (this.failRead) return Promise.reject(new StoreError("PGRST301"));
    return Promise.resolve(this.version);
  }
  accept(version: number) {
    if (this.failWrite) return Promise.reject(new StoreError("42501"));
    this.accepted.push(version);
    this.version = version;
    return Promise.resolve();
  }
  withdraw() {
    if (this.failWrite) return Promise.reject(new StoreError("42501"));
    this.withdrawals++;
    this.version = null;
    return Promise.resolve();
  }
}

afterEach(() => {
  vi.restoreAllMocks();
});

// F4: zaakceptowane treści, po jednej na wersję. Zmiana CONSENT_TEXT bez podbicia CONSENT_VERSION
// (i bez dopisania tu nowej treści) wywraca ten test, bo dotychczasowe zgody dotyczyły innego tekstu.
const ACCEPTED_TEXTS: Record<number, unknown> = {
  1: {
    heading: "Zanim uporządkujemy Twój tekst",
    intro: "Żeby zaproponować plan dnia, wysyłamy do modelu AI:",
    sent: [
      "tekst, który wpisujesz w pole,",
      "dzisiejszą datę i godzinę (czas polski),",
      "tytuły spraw z Twojej listy „Później”.",
    ],
    paragraphs: [
      "Nie wysyłamy Twojego e-maila ani identyfikatorów konta.",
      "Model to Claude firmy Anthropic, a pośrednikiem jest OpenRouter. Ich serwery mogą być poza Unią Europejską. Oba działają w trybie bez przechowywania danych: tekst służy tylko do tej jednej propozycji, nie jest zapisywany ani używany do trenowania modeli.",
      "W tekście mogą się znaleźć informacje o zdrowiu albo o innych osobach. Wpisuj tylko to, czym chcesz się podzielić.",
      "Zgodę możesz wycofać w każdej chwili w „Co wysyłamy do AI”.",
    ],
  },
  2: {
    heading: "Zanim uporządkujemy Twój tekst",
    intro: "Żeby zaproponować plan dnia, wysyłamy do modelu AI:",
    sent: [
      "tekst, który wpisujesz w pole,",
      "dzisiejszą datę i godzinę (czas polski),",
      "tytuły spraw z Twojej listy „Później”.",
    ],
    paragraphs: [
      "Nie wysyłamy Twojego e-maila ani identyfikatorów konta.",
      "Model to Claude firmy Anthropic, a pośrednikiem jest OpenRouter. Ich serwery mogą być poza Unią Europejską. Oba działają w trybie bez przechowywania danych: tekst służy tylko do tej jednej propozycji, nie jest zapisywany ani używany do trenowania modeli.",
      "Jest jeden wyjątek: OpenRouter może automatycznie sprawdzać, czy tekst nie zawiera treści przedstawiających seksualne wykorzystywanie dzieci. Oznaczony tekst może zachować, dać do sprawdzenia człowiekowi i zgłosić, gdy wymaga tego prawo.",
      "W tekście mogą się znaleźć informacje o zdrowiu albo o innych osobach. Wpisuj tylko to, czym chcesz się podzielić.",
      "Zgodę możesz wycofać w każdej chwili w „Co wysyłamy do AI”.",
    ],
  },
  3: {
    heading: "Zanim uporządkujemy Twój tekst",
    intro: "Żeby zaproponować plan dnia, wysyłamy do modelu AI:",
    sent: [
      "tekst, który wpisujesz w pole,",
      "dzisiejszą datę i godzinę (czas polski),",
      "tytuły spraw z Twojej listy „Później”.",
    ],
    paragraphs: [
      "Nie wysyłamy Twojego e-maila ani identyfikatorów konta.",
      "Model to Claude firmy Anthropic, a pośrednikiem jest OpenRouter. Ich serwery mogą być poza Unią Europejską. Oba działają w trybie bez przechowywania danych: tekst służy tylko do tej jednej propozycji, nie jest zapisywany ani używany do trenowania modeli.",
      "Drugi model, Jev firmy TypeSafe, sprawdza, czy pominięty kawałek tekstu to sprawa, czy na przykład nastrój. Działa przez OpenRouter, też bez przechowywania danych. Serwery mogą być poza Unią Europejską.",
      "Jest jeden wyjątek: OpenRouter może automatycznie sprawdzać, czy tekst nie zawiera treści przedstawiających seksualne wykorzystywanie dzieci. Oznaczony tekst może zachować, dać do sprawdzenia człowiekowi i zgłosić, gdy wymaga tego prawo.",
      "W tekście mogą się znaleźć informacje o zdrowiu albo o innych osobach. Wpisuj tylko to, czym chcesz się podzielić.",
      "Zgodę możesz wycofać w każdej chwili w „Co wysyłamy do AI”.",
    ],
  },
};

describe("CONSENT_TEXT", () => {
  it("odpowiada zaakceptowanej treści swojej wersji (F4)", () => {
    expect(CONSENT_VERSION).toBe(3);
    expect(
      CONSENT_TEXT,
      "zmieniłeś treść zgody — podbij CONSENT_VERSION i dopisz nową treść do ACCEPTED_TEXTS",
    ).toStrictEqual(ACCEPTED_TEXTS[CONSENT_VERSION]);
  });
});

describe("hasCurrentConsent", () => {
  it("true przy zgodzie w bieżącej wersji", async () => {
    const store = new FakeConsent();
    store.version = CONSENT_VERSION;
    expect(await hasCurrentConsent(store)).toBe(true);
  });

  it("false bez zgody", async () => {
    expect(await hasCurrentConsent(new FakeConsent())).toBe(false);
  });

  it("false przy zgodzie na inną wersję treści", async () => {
    const store = new FakeConsent();
    store.version = CONSENT_VERSION + 1;
    expect(await hasCurrentConsent(store)).toBe(false);
  });

  it("false przy zgodzie na wersję 1, sprzed dopisania wyjątku OpenRoutera (G-2)", async () => {
    const store = new FakeConsent();
    store.version = 1;
    expect(await hasCurrentConsent(store)).toBe(false);
  });

  it("błąd odczytu przechodzi dalej (wołający odmawia)", async () => {
    const store = new FakeConsent();
    store.failRead = true;
    await expect(hasCurrentConsent(store)).rejects.toBeInstanceOf(StoreError);
  });
});

describe("acceptConsent", () => {
  it("200: zapisuje bieżącą wersję", async () => {
    const store = new FakeConsent();
    expect(await acceptConsent({ version: CONSENT_VERSION }, store)).toEqual({
      status: 200,
      body: { version: CONSENT_VERSION },
    });
    expect(store.accepted).toEqual([CONSENT_VERSION]);
    expect(await hasCurrentConsent(store)).toBe(true);
  });

  it.each([
    ["brak pola", {}],
    ["napis zamiast liczby", { version: "1" }],
    ["ułamek", { version: 1.5 }],
    ["nie obiekt", null],
  ])("400 przy złym ciele (%s), bez zapisu", async (_name, body) => {
    const store = new FakeConsent();
    expect(await acceptConsent(body, store)).toEqual({ status: 400, body: { error: CONSENT_MESSAGES.badRequest } });
    expect(store.accepted).toEqual([]);
  });

  it.each([CONSENT_VERSION - 1, CONSENT_VERSION + 1])("409 przy wersji %i innej niż bieżąca, bez zapisu", async (v) => {
    const store = new FakeConsent();
    expect(await acceptConsent({ version: v }, store)).toEqual({
      status: 409,
      body: { error: CONSENT_MESSAGES.outdated },
    });
    expect(store.accepted).toEqual([]);
  });

  it("błąd zapisu → 500, log samego kodu", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const store = new FakeConsent();
    store.failWrite = true;
    expect(await acceptConsent({ version: CONSENT_VERSION }, store)).toEqual({
      status: 500,
      body: { error: CONSENT_MESSAGES.acceptFailed },
    });
    expect(warn).toHaveBeenCalledWith("consent.accept.failed", { code: "42501" });
  });
});

describe("withdrawConsent", () => {
  it("200: usuwa istniejącą zgodę", async () => {
    const store = new FakeConsent();
    store.version = CONSENT_VERSION;
    expect(await hasCurrentConsent(store)).toBe(true); // strażnik: zgoda była
    expect(await withdrawConsent(store)).toEqual({ status: 200, body: { withdrawn: true } });
    expect(store.withdrawals).toBe(1);
    expect(await hasCurrentConsent(store)).toBe(false);
  });

  it("200 także, gdy zgody nie było", async () => {
    expect(await withdrawConsent(new FakeConsent())).toEqual({ status: 200, body: { withdrawn: true } });
  });

  it("błąd → 500, log samego kodu", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const store = new FakeConsent();
    store.failWrite = true;
    expect(await withdrawConsent(store)).toEqual({ status: 500, body: { error: CONSENT_MESSAGES.withdrawFailed } });
    expect(warn).toHaveBeenCalledWith("consent.withdraw.failed", { code: "42501" });
  });
});
