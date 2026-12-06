import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";
import { PreviewSession, type PreviewOptions, type Reply } from "./session.ts";

const cookieName = "tf_ui_preview";
const controlPath = "/__cabinet_preview__/session";
const maxSessions = 32;
const lifetimeMs = 6 * 60 * 60 * 1000;
const maxBodyBytes = 64 * 1024;
const states = new Set(["data", "empty", "error", "slow"]);
const roles = new Set(["teacher", "student", "adult"]);

async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  let length = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    const bytes = Buffer.from(chunk);
    length += bytes.length;
    if (length > maxBodyBytes) throw new Error("Слишком большой запрос");
    chunks.push(bytes);
  }
  const value: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Ожидается объект JSON");
  return value as Record<string, unknown>;
}
function send(res: ServerResponse, result: Reply) {
  res.statusCode = result.status;
  res.setHeader("Cache-Control", "no-store");
  res.setHeader(
    "Content-Type",
    result.status >= 400
      ? "application/problem+json; charset=utf-8"
      : "application/json; charset=utf-8",
  );
  res.end(result.status === 204 ? undefined : JSON.stringify(result.body));
}
const error = (status: number, detail: string): Reply => ({
  status,
  body: { status, code: "preview_error", detail },
});

/** Подключается исключительно локальным dev-сервером. Остальные /api/v1 никогда не передаются в proxy. */
export function cabinetPreview(): Plugin {
  const sessions = new Map<string, { session: PreviewSession; seen: number }>();
  return {
    name: "tutorflow-cabinet-preview",
    apply: "serve",
    configureServer(server) {
      server.httpServer?.once("close", () => sessions.clear());
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url ?? "/", "http://preview.local");
        const control = url.pathname === controlPath;
        if (!control && url.pathname !== "/api/v1" && !url.pathname.startsWith("/api/v1/"))
          return next();
        void (async () => {
          const method = req.method ?? "GET";
          const origin = req.headers.origin;
          if (origin && new URL(origin).host !== req.headers.host)
            return send(res, error(403, "Для просмотра нужен запрос с того же origin."));
          const now = Date.now();
          for (const [id, entry] of sessions)
            if (now - entry.seen > lifetimeMs) sessions.delete(id);
          const cookie = req.headers.cookie
            ?.split(";")
            .map((part) => part.trim())
            .find((part) => part.startsWith(`${cookieName}=`))
            ?.slice(cookieName.length + 1);
          let entry = cookie ? sessions.get(cookie) : undefined;
          if (!entry) {
            if (sessions.size >= maxSessions) sessions.delete(sessions.keys().next().value!);
            const id = randomUUID();
            entry = { session: new PreviewSession(), seen: now };
            sessions.set(id, entry);
            res.setHeader(
              "Set-Cookie",
              `${cookieName}=${id}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${lifetimeMs / 1000}`,
            );
          }
          entry.seen = now;
          const session = entry.session;
          if (control) {
            if (method === "GET") return send(res, { status: 200, body: session.options });
            if (method !== "POST" || !origin)
              return send(res, error(403, "Изменять просмотр можно только с его страницы."));
            const body = await readBody(req);
            if (body.recover === true) {
              session.recover();
              return send(res, { status: 200, body: session.options });
            }
            if (
              !states.has(String(body.scenario)) ||
              !Array.isArray(body.roles) ||
              !body.roles.length ||
              body.roles.some((role) => !roles.has(String(role)))
            )
              return send(res, error(422, "Выберите состояние и хотя бы один кабинет."));
            session.configure(body as PreviewOptions);
            return send(res, { status: 200, body: session.options });
          }
          const path = url.pathname.slice("/api/v1".length) + url.search;
          if (
            method !== "GET" &&
            path !== "/auth/login" &&
            req.headers["x-csrf-token"] !== session.csrf
          )
            return send(res, { status: 403, body: { status: 403, code: "csrf_invalid" } });
          const body = method === "GET" || method === "HEAD" ? {} : await readBody(req);
          // Асинхронная задержка только для текущего запроса; фоновых таймеров и опроса нет.
          await new Promise((resolve) =>
            setTimeout(resolve, session.options.scenario === "slow" ? 1000 : 100),
          );
          if (!res.destroyed) send(res, session.request(method, path, body));
        })().catch(() => {
          if (!res.headersSent)
            send(res, error(400, "Не удалось прочитать запрос локального просмотра."));
        });
      });
    },
  };
}
