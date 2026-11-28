// @ts-check
import { defineConfig, envField } from "astro/config";

import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import cloudflare from "@astrojs/cloudflare";

// https://astro.build/config
export default defineConfig({
  output: "server",
  integrations: [react(), sitemap()],
  vite: {
    plugins: [tailwindcss()],
  },
  adapter: cloudflare(),
  env: {
    schema: {
      SUPABASE_URL: envField.string({ context: "server", access: "secret", optional: true }),
      SUPABASE_KEY: envField.string({ context: "server", access: "secret", optional: true }),
      // Dostawca propozycji: "mock" tylko lokalnie i w CI; na produkcji zostaje domyślny "openrouter".
      AI_PROVIDER: envField.enum({
        context: "server",
        access: "secret",
        values: ["mock", "openrouter"],
        optional: true,
        default: "openrouter",
      }),
      OPENROUTER_API_KEY: envField.string({ context: "server", access: "secret", optional: true }),
      // ID modelu z ZDR i json_schema potwierdza autor w fazie 5 (S-01); bez niego „Uporządkuj” jest niedostępne.
      OPENROUTER_MODEL: envField.string({ context: "server", access: "secret", optional: true }),
    },
  },
});
