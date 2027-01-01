import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://www.ammarnasir.com",
  server: { allowedHosts: ["portfolio.localhost"] },
  devToolbar: { enabled: false },
  build: { inlineStylesheets: "always" },
});
