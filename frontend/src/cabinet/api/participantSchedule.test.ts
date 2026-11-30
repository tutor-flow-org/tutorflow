import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { clearApiContext } from "../../shared/api/client";
import { participantSchedule as api, type OwnLesson, type Hours } from "./participantSchedule";
const calls: { url: string; method: string; body: unknown }[] = [];
beforeEach(() => {
  clearApiContext();
  calls.length = 0;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    calls.push({
      url,
      method: init.method ?? "GET",
      body: init.body ? JSON.parse(String(init.body)) : undefined,
    });
    return Response.json(url.endsWith("/auth/csrf") ? { csrf_token: "test" } : {});
  });
});
afterEach(() => vi.unstubAllGlobals());
const lesson: OwnLesson = {
  id: "l",
  card_id: "c",
  version: 4,
  starts_at: "2026-12-01T12:00Z",
  duration_minutes: 60,
  title: null,
  subject: null,
  outcome: "unrecorded",
  cancelled: false,
  participation_cancelled: false,
  group: null,
  series_id: "s",
  can_reply: true,
  confirmation: { state: "pending", deadline: null, replied_at: null },
};
it("uses participant paths and versioned commands", async () => {
  await api.reply("student", lesson, "accepted");
  await api.change("parent", lesson, "cancel", "Причина", "ignored");
  await api.withdrawChange("parent", lesson, "r");
  await api.replySeries(
    "student",
    "c",
    { id: "s", version: 3, can_reply: true, deleted: false, segments: [] },
    "declined",
  );
  expect(calls.slice(1)).toEqual([
    {
      url: "/api/v1/me/teachers/c/lessons/l/reply",
      method: "POST",
      body: { expected_version: 4, answer: "accepted" },
    },
    {
      url: "/api/v1/me/students/c/lessons/l/change-requests",
      method: "POST",
      body: { expected_version: 4, kind: "cancel", reason: "Причина", proposed_start: null },
    },
    {
      url: "/api/v1/me/students/c/lessons/l/change-requests/r/withdraw",
      method: "POST",
      body: { expected_version: 4 },
    },
    {
      url: "/api/v1/me/teachers/c/lesson-series/s/reply",
      method: "POST",
      body: { expected_version: 3, answer: "declined" },
    },
  ]);
});
it("books a server slot using stable request ID and withdraws without invented payload", async () => {
  await api.book(
    "parent",
    "c",
    {
      publication_id: "p",
      version: 2,
      starts_at: "2026-12-01T12:00Z",
      ends_at: "2026-12-01T13:00Z",
      price: { amount: "500", currency: "RUB" },
    },
    "request",
  );
  await api.withdrawBooking("parent", "c", "b");
  expect(calls.slice(1)).toEqual([
    {
      url: "/api/v1/me/students/c/bookings",
      method: "POST",
      body: {
        publication_id: "p",
        expected_version: 2,
        starts_at: "2026-12-01T12:00Z",
        request_id: "request",
      },
    },
    { url: "/api/v1/me/students/c/bookings/b/withdraw", method: "POST", body: undefined },
  ]);
});
it("writes full hours preserving recurrence with input schema", async () => {
  const hours: Hours = {
    card_id: "c",
    version: 0,
    free: [{ starts_at: "2026-12-01T12:00Z", ends_at: "2026-12-01T13:00Z", recurrence: null }],
    busy: [],
  };
  await api.saveHours("student", hours, "Europe/Moscow");
  expect(calls[1]).toEqual({
    url: "/api/v1/me/teachers/c/availability",
    method: "PUT",
    body: { expected_version: 0, timezone: "Europe/Moscow", free: hours.free, busy: [] },
  });
});
