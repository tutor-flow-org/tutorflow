import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { clearApiContext } from "../../shared/api/client";
import {
  teacherAvailability as api,
  publicationInput,
  type Publication,
} from "./teacherAvailability";
const calls: { url: string; method: string; body: unknown }[] = [];
let responses: unknown[];
beforeEach(() => {
  clearApiContext();
  calls.length = 0;
  responses = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    calls.push({
      url,
      method: init.method ?? "GET",
      body: init.body ? JSON.parse(String(init.body)) : undefined,
    });
    if (url.endsWith("/auth/csrf")) return Response.json({ csrf_token: "test" });
    if (init.method === "DELETE") return new Response(null, { status: 204 });
    return Response.json(responses.shift() ?? {});
  });
});
afterEach(() => vi.unstubAllGlobals());
const publication: Publication = {
  id: "p",
  version: 3,
  active: true,
  lesson_id: null,
  timezone: "Europe/Moscow",
  windows: [{ starts_at: "2026-12-01T09:00Z", ends_at: "2026-12-01T11:00Z", recurrence: null }],
  duration_minutes: 60,
  step_minutes: 60,
  break_minutes: 0,
  price: { amount: "500.00", currency: "RUB" },
  mode: "approval",
  audience: { all_connected: false, card_ids: ["c"], group_ids: ["g"] },
};
it("uses versioned publication commands and exact input schema", async () => {
  await api.create(publication);
  await api.update(publication, publication);
  await api.remove(publication);
  expect(calls.slice(1)).toEqual([
    { url: "/api/v1/availability", method: "POST", body: publicationInput(publication) },
    {
      url: "/api/v1/availability/p",
      method: "PUT",
      body: { ...publicationInput(publication), expected_version: 3 },
    },
    { url: "/api/v1/availability/p?expected_version=3", method: "DELETE", body: undefined },
  ]);
  expect(publicationInput(publication)).not.toHaveProperty("id");
});
it("reads cursor pages and decides bookings without invented version", async () => {
  responses = [
    { items: [publication], next_after: "p" },
    { items: [], next_after: null },
    { items: [{ id: "b" }], next_after: null },
    { state: "accepted" },
  ];
  expect(await api.list()).toEqual([publication]);
  expect(await api.bookings()).toEqual([{ id: "b" }]);
  expect(await api.decide("b", "accepted")).toEqual({ state: "accepted" });
  expect(calls.map((call) => call.url)).toEqual([
    "/api/v1/availability?limit=100",
    "/api/v1/availability?limit=100&after_id=p",
    "/api/v1/bookings?limit=100",
    "/api/v1/auth/csrf",
    "/api/v1/bookings/b/decision",
  ]);
  expect(calls.at(-1)?.body).toEqual({ state: "accepted" });
});
