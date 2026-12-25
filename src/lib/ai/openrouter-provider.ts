import { calendarDay, dayKey, warsawTime, type DayClock } from "../day";
import { buildMessages, RESPONSE_SCHEMA } from "./prompt";
import { AIProviderError, type AIProvider, type ProposalInput } from "./provider";

// Prawdziwy dostawca propozycji (D4). Pola API według typów @openrouter/sdk (openrouter.ai jest
// zablokowany w sesji agenta). Treści zrzutu, propozycji i odpowiedzi nie logujemy; w logu tylko
// status HTTP i kod błędu (wzorzec z PR #15, reguła 6).

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";

export interface OpenRouterOptions {
  apiKey: string;
  model: string;
  /** Początek dnia użytkownika: z niego wynika data dnia. Sama godzina startu nie idzie do modelu. */
  clock: DayClock;
  /** Podstawiany w testach; domyślnie globalny fetch. */
  fetch?: typeof fetch;
  timeoutMs?: number;
  /** Bieżąca chwila do wyliczenia daty i godziny w prompcie; podstawiana w testach. */
  now?: () => Date;
}

/** 408 i 524 to przekroczenie czasu po stronie OpenRoutera lub dostawcy modelu. */
const TIMEOUT_STATUSES = new Set([408, 524]);

export class OpenRouterProvider implements AIProvider {
  private readonly fetchFn: typeof fetch;
  private readonly timeoutMs: number;
  private readonly now: () => Date;

  constructor(private readonly options: OpenRouterOptions) {
    // Owinięcie zamiast `options.fetch ?? fetch`: w Workerach odczepiony fetch rzuca „Illegal invocation”.
    this.fetchFn = options.fetch ?? ((url, init) => fetch(url, init));
    this.timeoutMs = options.timeoutMs ?? 20_000;
    this.now = options.now ?? (() => new Date());
  }

  /** Jedna ponowna próba tylko przy `unavailable`; timeout nie jest ponawiany (użytkownik już czekał). */
  async propose(input: ProposalInput): Promise<unknown> {
    try {
      return await this.request(input);
    } catch (error) {
      if (error instanceof AIProviderError && error.kind === "unavailable") return this.request(input);
      throw error;
    }
  }

  private async request(input: ProposalInput): Promise<unknown> {
    // Jeden odczyt chwili: data i godzina muszą opisywać ten sam moment (np. tuż przed początkiem dnia).
    const now = this.now();
    const body = {
      model: this.options.model,
      messages: buildMessages(input, {
        day: dayKey(now, this.options.clock),
        calendarDay: calendarDay(now),
        time: warsawTime(now),
      }),
      response_format: {
        type: "json_schema",
        json_schema: { name: "proposal", strict: true, schema: RESPONSE_SCHEMA },
      },
      // Tylko dostawcy bez zbierania danych i z zerową retencją, obsługujący json_schema;
      // brak takiego dostawcy = błąd (unavailable), nie cichy przeciek. Bez pola `user` (reguła 6).
      provider: { require_parameters: true, data_collection: "deny", zdr: true },
    };

    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
    }, this.timeoutMs);
    try {
      const response = await this.fetchFn(ENDPOINT, {
        method: "POST",
        headers: { Authorization: `Bearer ${this.options.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      if (!response.ok) {
        const code = await errorCode(response);
        // eslint-disable-next-line no-console -- celowy log statusu i kodu błędu do wrangler tail
        console.warn("ai.openrouter.failed", { status: response.status, code });
        throw new AIProviderError(TIMEOUT_STATUSES.has(response.status) ? "timeout" : "unavailable");
      }
      let data: { choices?: { message?: { content?: unknown } }[] };
      try {
        data = (await response.json()) as typeof data;
      } catch (error) {
        if (controller.signal.aborted) throw error; // przekroczenie czasu przy czytaniu treści → timeout niżej
        // eslint-disable-next-line no-console -- celowy log statusu i kodu błędu do wrangler tail
        console.warn("ai.openrouter.failed", { status: response.status, code: "bad_response" });
        throw new AIProviderError("unavailable");
      }
      // Surowa treść jako `unknown`: kształt sprawdza dopiero validateProposal (reguła 4).
      return data.choices?.[0]?.message?.content;
    } catch (error) {
      if (error instanceof AIProviderError) throw error;
      if (controller.signal.aborted) {
        // eslint-disable-next-line no-console -- celowy log statusu i kodu błędu do wrangler tail
        console.warn("ai.openrouter.failed", { code: "timeout" });
        throw new AIProviderError("timeout");
      }
      // eslint-disable-next-line no-console -- celowy log statusu i kodu błędu do wrangler tail
      console.warn("ai.openrouter.failed", { code: "network" });
      throw new AIProviderError("unavailable");
    } finally {
      clearTimeout(timer);
    }
  }
}

/** Kod błędu z `{ error: { code } }`; `message` pomijamy, bo może cytować treść żądania. */
async function errorCode(response: Response): Promise<string | number | undefined> {
  try {
    const data = (await response.json()) as { error?: { code?: unknown } };
    const code = data.error?.code;
    return typeof code === "string" || typeof code === "number" ? code : undefined;
  } catch {
    return undefined;
  }
}
