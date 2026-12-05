import { getViteConfig } from "astro/config";
import react from "@astrojs/react";
import { fileURLToPath } from "node:url";
export default getViteConfig(
  { resolve: { alias: { "@": "/home/user/Trzy/src" } }, test: { include: ["/tmp/claude-0/-home-user-Trzy/5697d905-91d3-5577-82b6-ead82f17d4d2/scratchpad/harness/*.test.ts"], environment: "node", testTimeout: 60000 } },
  { root: "/home/user/Trzy", configFile: false, integrations: [react()], output: "server" } as never,
);
