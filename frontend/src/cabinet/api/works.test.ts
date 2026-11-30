import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { clearApiContext } from "../../shared/api/client";
import { worksApi } from "./works";

const calls: { path: string; method: string; body: unknown }[] = [];
let responses: unknown[] = [];
beforeEach(() => {
  calls.length = 0;
  responses = [];
  clearApiContext();
  vi.stubGlobal("fetch", async (path: string, init: RequestInit) => {
    calls.push({
      path,
      method: init.method ?? "GET",
      body: init.body ? JSON.parse(String(init.body)) : undefined,
    });
    if (path.endsWith("/auth/csrf")) return Response.json({ csrf_token: "test" });
    return Response.json(responses.shift());
  });
});
afterEach(() => vi.unstubAllGlobals());

it("loads all pages of teacher works with batch filter", async () => {
  responses = [
    { items: [{ id: "w1" }], next_after: "w1" },
    { items: [{ id: "w2" }], next_after: null },
  ];
  expect(await worksApi.list({ batch_id: "b" })).toEqual([{ id: "w1" }, { id: "w2" }]);
  expect(calls.map((call) => call.path)).toEqual([
    "/api/v1/works?limit=100&batch_id=b",
    "/api/v1/works?limit=100&batch_id=b&after_id=w1",
  ]);
});
it("creates and edits only via real commands and selected cards", async () => {
  const input = {
    items: [{ assignment_id: "a" }, { test_id: "t" }],
    card_ids: ["c"],
    group_ids: ["g"],
    title: null,
    opens_at: null,
    due_at: null,
    allow_late: true,
  };
  responses = [
    { batch_id: "b", works: [], item_ids: ["i"] },
    { changed: ["w"], unchanged: [] },
    { changed: [], unchanged: ["w"] },
    { deleted: [], cancelled: ["w"], unchanged: [] },
  ];
  await worksApi.create(input);
  await worksApi.deadline("b", ["c"], null, false);
  await worksApi.correct("b", "i", ["c"], { test_id: "t" });
  await worksApi.cancel("b", ["c"]);
  expect(calls.slice(1)).toEqual([
    { path: "/api/v1/works", method: "POST", body: input },
    {
      path: "/api/v1/work-batches/b/deadline",
      method: "PATCH",
      body: { card_ids: ["c"], due_at: null, allow_late: false },
    },
    {
      path: "/api/v1/work-batches/b/items/i",
      method: "PATCH",
      body: { card_ids: ["c"], source: { test_id: "t" } },
    },
    { path: "/api/v1/work-batches/b/cancel", method: "POST", body: { card_ids: ["c"] } },
  ]);
});
it("student reads only own routes and server-controlled visibility", async () => {
  responses = [
    { items: [{ id: "w", content_visible: false }], next_after: null },
    { id: "w", content_visible: false, items: null, files: [] },
  ];
  await worksApi.studentList("c");
  expect(await worksApi.studentDetail("c", "w")).toMatchObject({
    content_visible: false,
    items: null,
  });
  expect(calls.map((call) => call.path)).toEqual([
    "/api/v1/me/teachers/c/works?limit=100",
    "/api/v1/me/teachers/c/works/w",
  ]);
});
