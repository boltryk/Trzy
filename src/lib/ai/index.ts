import { AI_PROVIDER, OPENROUTER_API_KEY, OPENROUTER_MODEL } from "astro:env/server";

import { MockProvider } from "./mock-provider";
import { OpenRouterProvider } from "./openrouter-provider";
import { AIProviderError, type AIProvider } from "./provider";

/** Dostawca bez konfiguracji: zawsze „niedostępny”, więc aplikacja działa dalej bez LLM (reguła 5). */
const unconfigured: AIProvider = {
  propose: () => Promise.reject(new AIProviderError("unavailable", "AI provider not configured")),
};

/** Dostawca propozycji dla endpointów, wybrany z konfiguracji (`AI_PROVIDER`). */
export function getProvider(): AIProvider {
  if (AI_PROVIDER === "mock") return new MockProvider("valid");
  if (!OPENROUTER_API_KEY || !OPENROUTER_MODEL) return unconfigured;
  return new OpenRouterProvider({ apiKey: OPENROUTER_API_KEY, model: OPENROUTER_MODEL });
}
