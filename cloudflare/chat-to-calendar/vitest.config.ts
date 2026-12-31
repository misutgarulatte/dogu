import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    cloudflareTest({
      config: true,
      // The tests pass in a fake AI, so they need no Cloudflare login.
      remoteBindings: false,
      miniflare: { bindings: { API_TOKEN: "test-token" } },
    }),
  ],
});
