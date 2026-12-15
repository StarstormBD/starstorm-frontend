import { defineConfig } from "@playwright/test";
export default defineConfig({
  use: {
    baseURL: "http://localhost:5183",
    viewport: { width: 1440, height: 940 },
  },
  timeout: 90000,
  workers: 1,
});
