import { bindings, defineConfig } from "cf/config";

import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "nanum",
    entrypoint,
    compatibilityDate: "2026-12-17",
    workersDev: true,
    previewUrls: false,
    env: {
      BUCKET: bindings.r2({ name: "nanum" }),
      UPLOAD_TOKEN: bindings.secret(),
    },
  },
});
