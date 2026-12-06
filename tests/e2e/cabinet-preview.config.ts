import { defineConfig } from "@playwright/test";
import config from "./playwright.config";

// Адресная frontend-проверка без запуска тестового backend и PostgreSQL.
export default defineConfig({
  ...config,
  testMatch: "cabinet-preview.spec.ts",
  workers: 1,
  webServer: config.webServer?.[0],
});
