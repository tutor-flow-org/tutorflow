import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, clearApiContext } from "../../shared/api/client";
import { lessonsApi, type LiveLesson } from "./lessons";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const view = {
  id: "11111111-1111-4111-8111-111111111111",
  starts_at: "2026-11-23T10:00:00Z",
  duration_minutes: 60,
  title: "Тема",
  subject: null,
  private_notes: null,
  cancellation_reason: null,
  cancelled: false,
  outcome: "unrecorded",
  series_id: null,
  version: 4,
  group: null,
  participants: [
    { card_id: "22222222-2222-4222-8222-222222222222", name: "Анна", attendance: "unmarked" },
  ],
};
const lesson = { id: view.id, cardId: view.participants[0]!.card_id, version: 4 } as LiveLesson;
let calls: { url: string; method: string; body: unknown }[];
let responses: Response[];
beforeEach(() => {
  clearApiContext();
  calls = [];
  responses = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    calls.push({
      url,
      method: init.method ?? "GET",
      body: init.body ? JSON.parse(String(init.body)) : undefined,
    });
    return responses.shift() ?? json({ items: [], next_after: null });
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("операции урока по текущему API", () => {
  it("удаление передаёт ожидаемую версию параметром", async () => {
    responses.push(json({ csrf_token: "csrf" }), new Response(null, { status: 204 }));
    await lessonsApi.remove(lesson);
    expect(calls[1]).toMatchObject({
      url: `/api/v1/lessons/${lesson.id}?expected_version=4`,
      method: "DELETE",
    });
  });

  it("отмена и её снятие используют /cancellation", async () => {
    responses.push(json({ csrf_token: "csrf" }), json({ ...view, cancelled: true }), json(view));
    expect((await lessonsApi.cancel(lesson, "перенос")).status).toBe("cancelled");
    expect((await lessonsApi.restore(lesson)).status).toBe("scheduled");
    expect(calls[1]?.body).toEqual({ expected_version: 4, cancelled: true, reason: "перенос" });
    expect(calls[2]?.body).toEqual({ expected_version: 4, cancelled: false });
  });

  it("правка закрытой заметки передаёт только разрешённые поля", async () => {
    responses.push(json({ csrf_token: "csrf" }), json({ ...view, private_notes: "Повторить" }));
    expect((await lessonsApi.update(lesson, { privateNote: "Повторить" })).privateNote).toBe(
      "Повторить",
    );
    expect(calls[1]?.body).toEqual({ expected_version: 4, private_notes: "Повторить" });
  });

  it("запрос переноса использует новый контракт и не отправляет пустую причину", async () => {
    responses.push(
      json({ csrf_token: "csrf" }),
      json({ id: "33333333-3333-4333-8333-333333333333" }, 201),
    );
    await lessonsApi.propose(lesson, "2026-11-24T10:00:00Z", 60, " ");
    expect(calls[1]).toMatchObject({
      url: `/api/v1/lessons/${lesson.id}/change-requests`,
      method: "POST",
    });
    expect(calls[1]?.body).toEqual({
      expected_version: 4,
      kind: "reschedule",
      proposed_start: "2026-11-24T10:00:00Z",
      reason: null,
    });
  });

  it("не выполняет устаревшие действия серии через несуществующие маршруты", async () => {
    await expect(
      lessonsApi.previewSeriesMove({ id: "s1" } as never, lesson.id, "2026-11-24T17:00", 60),
    ).rejects.toBeInstanceOf(ApiError);
    await expect(lessonsApi.resetAttendance(lesson)).rejects.toMatchObject({ code: "unavailable" });
    expect(calls).toHaveLength(0);
  });
});
