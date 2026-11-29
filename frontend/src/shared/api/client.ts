/** Единый HTTP-клиент: cookie-сессия, CSRF и Problem Details. */
export const API_BASE = "/api/v1";

const FALLBACK_SERVER = "Сервис временно недоступен. Попробуйте позже.";
const FALLBACK_REQUEST = "Не удалось выполнить запрос.";
const FALLBACK_NETWORK = "Не удалось связаться с TutorFlow. Попробуйте ещё раз.";
const CONTEXT_RESET_CODES = new Set(["authentication_required", "csrf_invalid"]);
const PUBLIC_POST_PATHS = new Set([
  "/auth/login",
  "/auth/registrations",
  "/auth/registrations/complete",
  ...["student-invitations", "adult-invitations"].flatMap((kind) =>
    ["preview", "registrations", "registrations/complete"].map((action) => `/${kind}/${action}`),
  ),
]);

export type FieldError = { field: string; code: string };

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: FieldError[];
  readonly retryAfter: number | null;
  readonly requestId: string | null;

  constructor(
    status: number,
    code: string,
    message?: string,
    fields: FieldError[] = [],
    retryAfter: number | null = null,
    requestId: string | null = null,
  ) {
    super(message ?? (status >= 500 ? FALLBACK_SERVER : FALLBACK_REQUEST));
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = fields;
    this.retryAfter = retryAfter;
    this.requestId = requestId;
  }
}

type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
type Problem = {
  code?: unknown;
  status?: unknown;
  detail?: unknown;
  errors?: unknown;
  request_id?: unknown;
};

let csrfToken: string | undefined;

export function clearApiContext(): void {
  csrfToken = undefined;
}

function fieldErrors(value: unknown): FieldError[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item: unknown) => {
    if (!item || typeof item !== "object" || !("code" in item) || typeof item.code !== "string")
      return [];
    if ("location" in item && Array.isArray(item.location)) {
      const location = item.location.filter(
        (part: unknown) => typeof part === "string" || typeof part === "number",
      );
      return [{ field: location.filter((part) => part !== "body").join("."), code: item.code }];
    }
    return "field" in item && typeof item.field === "string"
      ? [{ field: item.field, code: item.code }]
      : [];
  });
}

async function toApiError(response: Response): Promise<ApiError> {
  const media = response.headers.get("Content-Type")?.split(";", 1)[0]?.trim();
  const retryHeader = response.headers.get("Retry-After");
  const retryAfter = retryHeader !== null && /^\d+$/.test(retryHeader) ? Number(retryHeader) : null;
  const requestId = response.headers.get("X-Request-ID");
  if (media === "application/problem+json") {
    const problem = (await response.json().catch(() => null)) as Problem | null;
    if (problem && typeof problem.code === "string" && problem.status === response.status) {
      if (CONTEXT_RESET_CODES.has(problem.code)) clearApiContext();
      const message = typeof problem.detail === "string" ? problem.detail : undefined;
      return new ApiError(
        response.status,
        problem.code,
        message,
        fieldErrors(problem.errors),
        retryAfter,
        requestId ?? (typeof problem.request_id === "string" ? problem.request_id : null),
      );
    }
  }
  if (response.status === 401) clearApiContext();
  return new ApiError(response.status, "request_failed", undefined, [], retryAfter, requestId);
}

async function ensureCsrf(): Promise<string> {
  if (!csrfToken) csrfToken = (await request<{ csrf_token: string }>("/auth/csrf")).csrf_token;
  return csrfToken;
}

export type RequestOptions = { headers?: HeadersInit; signal?: AbortSignal };

async function send(
  path: string,
  method: Method,
  body: BodyInit | undefined,
  headers: Headers,
  options: RequestOptions,
): Promise<Response> {
  if (
    method !== "GET" &&
    !(method === "POST" && PUBLIC_POST_PATHS.has(path.split("?", 1)[0] ?? ""))
  ) {
    headers.set("X-CSRF-Token", await ensureCsrf());
  }
  let response: Response;
  try {
    response = await fetch(API_BASE + path, {
      method,
      headers,
      credentials: "same-origin",
      body,
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(0, "network_failed", FALLBACK_NETWORK);
  }
  if (!response.ok) throw await toApiError(response);
  return response;
}

async function readJson<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;
  const json = (await response.json()) as T & { csrf_token?: unknown };
  if (typeof json?.csrf_token === "string") csrfToken = json.csrf_token;
  return json;
}

/** JSON-запрос; публичные команды не требуют cookie-сессии. */
export async function request<T>(
  path: string,
  method: Method = "GET",
  body?: object,
  options: RequestOptions = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json, application/problem+json");
  if (body) headers.set("Content-Type", "application/json");
  const response = await send(
    path,
    method,
    body ? JSON.stringify(body) : undefined,
    headers,
    options,
  );
  if (path === "/auth/session" && method === "DELETE") clearApiContext();
  return readJson<T>(response);
}

/** Загрузка исходных байтов с защищённой cookie-сессией. */
export async function requestBinary<T>(
  path: string,
  method: "POST" | "PUT",
  body: Blob | ArrayBuffer,
  options: RequestOptions = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json, application/problem+json");
  if (!headers.has("Content-Type")) headers.set("Content-Type", "application/octet-stream");
  return readJson<T>(await send(path, method, body, headers, options));
}

export async function requestBlob(path: string, options: RequestOptions = {}): Promise<Blob> {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/octet-stream, application/problem+json");
  return (await send(path, "GET", undefined, headers, options)).blob();
}

export function describeError(error: unknown): string {
  if (!(error instanceof ApiError)) return FALLBACK_NETWORK;
  return error.requestId && error.status >= 500
    ? `${error.message} Код обращения — ${error.requestId}.`
    : error.message;
}

type Cursor = string | { starts_at: string; id: string };
export type Page<T> = { items: T[]; next_after?: Cursor | null; next_cursor?: string | null };

/** Все страницы списка по курсору API; для календаря — пара времени и ID. */
export async function requestAll<T>(
  path: string,
  params: Record<string, string | undefined> = {},
): Promise<T[]> {
  const items: T[] = [];
  const query = new URLSearchParams({ limit: "100" });
  for (const [key, value] of Object.entries(params)) if (value !== undefined) query.set(key, value);
  for (;;) {
    const page = await request<Page<T> | T[]>(`${path}?${query.toString()}`);
    if (Array.isArray(page)) return [...items, ...page];
    items.push(...page.items);
    if (page.next_after) {
      if (typeof page.next_after === "string") query.set("after_id", page.next_after);
      else {
        query.set("after_start", page.next_after.starts_at);
        query.set("after_id", page.next_after.id);
      }
    } else if (page.next_cursor) query.set("cursor", page.next_cursor);
    else return items;
  }
}
