import { pieceKey, type ContextJudge } from "./context-judge";
import { AIProviderError } from "./provider";

// Jev firmy TypeSafe (model „System One”) przez Decisions API OpenRoutera (S-26). Ten sam klucz i ten sam tryb bez
// przechowywania danych co przy propozycji. Model jest wpisany w kod, a nie w konfigurację, bo jego nazwę podaje
// treść zgody: zmiana modelu = nowa CONSENT_VERSION. Treści nie logujemy, tylko status (reguła 6).

const ENDPOINT = "https://openrouter.ai/api/v1/decisions";
export const JEV_MODEL = "typesafe/jev-1.16";

// Po angielsku, jak w dokumentacji modelu; kawałki są po polsku (sprawdzone w próbie, karta mood-not-lost).
// „task” stoi pierwsze: model lekko woli pierwszą opcję, więc pomyłka zostawia kawałek na liście.
const CRITERIA = {
  task: "Something to do, buy, arrange, attend, reply to or remember, even if it is a single noun such as an object, place or person; also a fact that may call for action: something ran out, broke, is due, is missing, or someone is waiting or needs help; also a wish to rest or sleep",
  // „boli mnie ząb” i „skończyła się karma” to stwierdzenia, ale za nimi stoi sprawa.
  context:
    "Only the writer's own mood, tiredness or energy, an opinion about the day, the weather, or a finished past event; nothing that could need fixing, buying, answering or arranging",
};
const instructions = (piece: string) =>
  `The state is a list of fragments of a Polish brain dump. Consider only this fragment of it: "${piece}". Could the fragment point to something the writer needs to do, buy, fix, answer, arrange or remember, or is it only about how the writer feels or a background remark?`;

export interface JevOptions {
  apiKey: string;
  /** Podstawiany w testach; domyślnie globalny fetch. */
  fetch?: typeof fetch;
  timeoutMs?: number;
}

export class JevJudge implements ContextJudge {
  private readonly fetchFn: typeof fetch;
  private readonly timeoutMs: number;

  constructor(private readonly options: JevOptions) {
    this.fetchFn = options.fetch ?? ((url, init) => fetch(url, init));
    // Krótko i bez ponawiania: propozycja już jest, a bez tej oceny ekran działa jak w S-25.
    this.timeoutMs = options.timeoutMs ?? 2_000;
  }

  /** Do modelu idą tylko pominięte kawałki: bez reszty tekstu, daty, tytułów i identyfikatorów. */
  async judge(pieces: string[]): Promise<unknown> {
    const body = {
      model: JEV_MODEL,
      state: pieces.join("\n"),
      questions: Object.fromEntries(
        pieces.map((piece, index) => [
          pieceKey(index),
          { type: "choice", instructions: instructions(piece), criteria: CRITERIA },
        ]),
      ),
      provider: { data_collection: "deny", zdr: true },
    };
    let response: Response;
    try {
      response = await this.fetchFn(ENDPOINT, {
        method: "POST",
        headers: { Authorization: `Bearer ${this.options.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (response.ok) return (await response.json()) as unknown;
    } catch (error) {
      throw new AIProviderError(error instanceof Error && error.name === "TimeoutError" ? "timeout" : "unavailable");
    }
    // eslint-disable-next-line no-console -- celowy log samego statusu do wrangler tail (np. 402: brak środków)
    console.warn("ai.jev.failed", { status: response.status });
    throw new AIProviderError("unavailable");
  }
}
