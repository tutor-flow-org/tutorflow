import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { landing } from "./src/content/landing.ru.ts";
import { htmlMeta } from "./vite/html-meta.ts";
import { cabinetPreview } from "./vite/cabinet-preview/plugin.ts";
import { objects3d } from "./vite/objects3d.ts";

const proxy = { "/api/v1": process.env.TUTORFLOW_API_ORIGIN ?? "http://127.0.0.1:8000" };

export default defineConfig(({ command, mode, isPreview }) => {
  const apiPreview = mode === "cabinet-preview";
  if (apiPreview && (command !== "serve" || isPreview)) {
    throw new Error(
      "Локальный просмотр доступен только через npm run dev:preview; собирать и публиковать его нельзя.",
    );
  }
  return {
    define: { "import.meta.env.VITE_API_PREVIEW": JSON.stringify(apiPreview ? "1" : "0") },
    server: apiPreview ? { host: "127.0.0.1" } : { proxy },
    preview: { proxy },
    resolve: {
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
    plugins: [
      apiPreview && cabinetPreview(),
      react(),
      tailwindcss(),
      objects3d("public"),
      htmlMeta({
        TITLE: landing.meta.title,
        DESCRIPTION: landing.meta.description,
        OG_IMAGE_ALT: landing.meta.ogImageAlt,
      }),
    ],
    build: {
      // CSP (deploy/Caddyfile) не пускает data:-шрифты: файлы шрифтов всегда отдельные, остальное — по умолчанию Vite.
      assetsInlineLimit: (file) => (/\.(woff2?|ttf|otf)$/.test(file) ? false : undefined),
    },
    test: {
      include: ["src/**/*.test.ts", "vite/**/*.test.ts"],
    },
  };
});
