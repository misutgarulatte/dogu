import { bindings, defineConfig } from "cf/config";

import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "chat-to-calendar",
    entrypoint,
    compatibilityDate: "2026-12-17",
    workersDev: true,
    previewUrls: false,
    // Messages are private, so keep no logs.
    observability: { enabled: false },
    env: {
      // There is no local version of Workers AI, so `pnpm dev` calls the real one.
      AI: bindings.ai({ dev: { remote: true } }),
      API_TOKEN: bindings.secret(),
    },
  },
});
