import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, resolveConfig, type ViteDevServer } from "vite";
import { cabinetPreview } from "./plugin";

let server: ViteDevServer;
let origin: string;
beforeAll(async () => {
  server = await createServer({
    configFile: false,
    plugins: [cabinetPreview()],
    server: { host: "127.0.0.1", port: 0 },
  });
  await server.listen();
  const address = server.httpServer!.address();
  if (!address || typeof address === "string") throw new Error("Нет адреса Vite");
  origin = `http://127.0.0.1:${address.port}`;
});
afterAll(async () => {
  await server?.close();
});

describe("локальная HTTP-граница просмотра", () => {
  it("запрещает сборку просмотра и сохраняет настоящий API обычной сборки", async () => {
    await expect(resolveConfig({ mode: "cabinet-preview" }, "build")).rejects.toThrow(
      "собирать и публиковать его нельзя",
    );
    const config = await resolveConfig({ mode: "production" }, "build");
    expect(config.define?.["import.meta.env.VITE_API_PREVIEW"]).toBe('"0"');
    expect(config.plugins.some((plugin) => plugin.name === "tutorflow-cabinet-preview")).toBe(
      false,
    );
    expect(config.server.proxy?.["/api/v1"]).toBeTruthy();
  });
  it("изолирует cookie-сессии, сохраняет профиль и проверяет CSRF", async () => {
    const first = await fetch(`${origin}/api/v1/auth/csrf`);
    const cookie = first.headers.get("set-cookie")!.split(";")[0]!;
    const { csrf_token: csrf } = (await first.json()) as { csrf_token: string };
    const change = {
      method: "PATCH",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ display_name: "Сохранено в просмотре", timezone: "UTC" }),
    };
    expect((await fetch(`${origin}/api/v1/me/profile`, change)).status).toBe(403);
    expect(
      (
        await fetch(`${origin}/api/v1/me/profile`, {
          ...change,
          headers: { ...change.headers, "X-CSRF-Token": csrf },
        })
      ).status,
    ).toBe(200);
    const saved = await fetch(`${origin}/api/v1/me/profile`, { headers: { Cookie: cookie } });
    expect((await saved.json()).display_name).toBe("Сохранено в просмотре");
    const independent = await fetch(`${origin}/api/v1/me/profile`);
    expect((await independent.json()).display_name).not.toBe("Сохранено в просмотре");
  });

  it("не пропускает неизвестный API к реальному серверу и отклоняет чужой origin", async () => {
    const unknown = await fetch(`${origin}/api/v1/not-implemented`);
    expect(unknown.status).toBe(501);
    expect((await unknown.json()).code).toBe("preview_not_supported");
    expect(
      (
        await fetch(`${origin}/__cabinet_preview__/session`, {
          method: "POST",
          headers: { Origin: "https://example.com" },
          body: "{}",
        })
      ).status,
    ).toBe(403);
  });

  it("включает пустое состояние и разрешённые роли через панель просмотра", async () => {
    const initial = await fetch(`${origin}/__cabinet_preview__/session`);
    const cookie = initial.headers.get("set-cookie")!.split(";")[0]!;
    const response = await fetch(`${origin}/__cabinet_preview__/session`, {
      method: "POST",
      headers: { Cookie: cookie, Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({ scenario: "empty", roles: ["student"] }),
    });
    expect(response.status).toBe(200);
    const account = await fetch(`${origin}/api/v1/me`, { headers: { Cookie: cookie } });
    expect((await account.json()).roles).toEqual(["student"]);
    const list = await fetch(`${origin}/api/v1/me/teachers`, { headers: { Cookie: cookie } });
    expect((await list.json()).items).toEqual([]);
    expect(
      (await fetch(`${origin}/api/v1/students/cards`, { headers: { Cookie: cookie } })).status,
    ).toBe(403);
  });
});
