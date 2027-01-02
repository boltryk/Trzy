import { AI_PROVIDER, OPENROUTER_API_KEY, OPENROUTER_MODEL } from "astro:env/server";

import type { DayClock } from "../day";
import type { ContextJudge } from "./context-judge";
import { JevJudge } from "./jev-judge";
import { MockJudge, MockProvider } from "./mock-provider";
import { OpenRouterProvider } from "./openrouter-provider";
import { AIProviderError, type AIProvider } from "./provider";

/** Dostawca bez konfiguracji: zawsze „niedostępny”, więc aplikacja działa dalej bez LLM (reguła 5). */
const unconfigured: AIProvider = {
  propose: () => Promise.reject(new AIProviderError("unavailable", "AI provider not configured")),
};

/** Nazwa dostawcy i model do metadanych w ai_runs (bez treści). */
export function describeProvider(): { providerName: string; model: string | null } {
  if (AI_PROVIDER === "mock") return { providerName: "mock", model: null };
  return { providerName: "openrouter", model: OPENROUTER_MODEL ?? null };
}

/** Dostawca propozycji dla endpointów, wybrany z konfiguracji (`AI_PROVIDER`). `clock`: początek dnia użytkownika. */
export function getProvider(clock: DayClock): AIProvider {
  if (AI_PROVIDER === "mock") return new MockProvider("valid");
  if (!OPENROUTER_API_KEY || !OPENROUTER_MODEL) return unconfigured;
  return new OpenRouterProvider({ apiKey: OPENROUTER_API_KEY, model: OPENROUTER_MODEL, clock });
}

/** Ocena, czy pominięty kawałek to nastrój (S-26); null bez konfiguracji: lista pominiętych działa wtedy bez niej. */
export function getJudge(): ContextJudge | null {
  if (AI_PROVIDER === "mock") return new MockJudge();
  return OPENROUTER_API_KEY ? new JevJudge({ apiKey: OPENROUTER_API_KEY }) : null;
}
