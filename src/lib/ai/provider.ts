// Kontrakt dostawcy propozycji (decyzja D4: OpenRouter + wersja testowa za jednym interfejsem).

/** Dane wysyłane do dostawcy. Bez e-maila i identyfikatorów użytkownika (reguła 6). */
export interface ProposalInput {
  dumpText: string;
  /** Do 30 tytułów pozycji z „Później”, żeby propozycja nie tworzyła duplikatów. */
  laterTitles: string[];
}

/**
 * Dostawca propozycji podziału zrzutu.
 * Zwraca surową odpowiedź (`unknown`): odpowiedź modelu to dane niezaufane (reguła 4),
 * więc wywołujący musi przepuścić ją przez walidator, zanim cokolwiek z niej odczyta.
 */
export interface AIProvider {
  propose(input: ProposalInput): Promise<unknown>;
}

export type AIProviderErrorKind = "unavailable" | "timeout";

/** Awaria dostawcy; `kind` pozwala zapisać zrzut do ponowienia (reguła 5, FR-009). */
export class AIProviderError extends Error {
  readonly kind: AIProviderErrorKind;

  constructor(kind: AIProviderErrorKind, message?: string) {
    super(message ?? `AI provider ${kind}`);
    this.name = "AIProviderError";
    this.kind = kind;
  }
}
