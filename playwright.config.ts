import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "dashboard.spec.ts",
  timeout: 90000,
  workers: 1,
  expect: { timeout: 20000 },
  use: {
    baseURL: "http://127.0.0.1:5173",
    channel: "chrome",
    navigationTimeout: 30000,
  },
});
