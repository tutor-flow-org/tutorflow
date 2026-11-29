import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, clearApiContext } from "../../shared/api/client";
import { lessonsApi, lessonsErrorCode, toScheduleLesson, type LiveLesson } from "./lessons";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const view = {
  id: "11111111-1111-4111-8111-111111111111",
  starts_at: "2026-11-23T10:00:00Z",
  duration_minutes: 60,
  title: "Квадратные уравнения",
  subject: null,
  private_notes: "Для преподавателя",
  cancellation_reason: null,
  cancelled: false,
  outcome: "unrecorded",
  series_id: null,
  version: 2,
  group: null,
  participants: [
    { card_id: "22222222-2222-4222-8222-222222222222", name: "Маша", attendance: "unmarked" },
  ],
};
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
    const response = responses.shift();
    if (!response) throw new Error(`Нет ответа для ${url}`);
    return response;
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("lessonsApi, текущий scheduling contract", () => {
  it("читает страницы по after_start/after_id и отображает урок в зоне профиля", async () => {
    const next = { starts_at: view.starts_at, id: view.id };
    responses.push(
      json({ items: [view], next_after: next }),
      json({ items: [], next_after: null }),
    );
    const lessons = await lessonsApi.list("2026-11-22T17:00:00Z", "2026-11-29T17:00:00Z");
    expect(calls[0]?.url).toContain("/api/v1/lessons?from=");
    expect(calls[1]?.url).toContain(`after_id=${view.id}`);
    expect(toScheduleLesson(lessons[0] as LiveLesson, "Asia/Novosibirsk")).toMatchObject({
      id: view.id,
      studentId: view.participants[0]!.card_id,
      date: "2026-11-23",
      start: "17:00",
      status: "scheduled",
    });
  });

  it("создаёт урок для карточки без требования связанного аккаунта", async () => {
    responses.push(json({ csrf_token: "csrf" }), json(view, 201));
    const id = "33333333-3333-4333-8333-333333333333";
    await lessonsApi.create({
      cardId: view.participants[0]!.card_id,
      startsAt: view.starts_at,
      durationMinutes: 60,
      title: "Тема",
      clientRequestId: id,
    });
    expect(calls[1]).toMatchObject({ url: "/api/v1/lessons", method: "POST" });
    expect(calls[1]?.body).toEqual({
      starts_at: view.starts_at,
      duration_minutes: 60,
      title: "Тема",
      participants: [{ card_id: view.participants[0]!.card_id }],
      request_id: id,
    });
  });

  it("завершает занятие через outcome и явную посещаемость", async () => {
    responses.push(
      json({ csrf_token: "csrf" }),
      json({ ...view, outcome: "held" }),
      json({ ...view, outcome: "not_held" }),
    );
    const lesson = { id: view.id, cardId: view.participants[0]!.card_id, version: 2 } as LiveLesson;
    expect((await lessonsApi.attendance(lesson, "completed")).status).toBe("completed");
    expect((await lessonsApi.attendance(lesson, "no_show", "болел")).status).toBe("no_show");
    expect(calls[1]?.body).toEqual({
      expected_version: 2,
      outcome: "held",
      attendance: [{ card_id: lesson.cardId, attendance: "present" }],
    });
    expect(calls[2]?.body).toMatchObject({
      expected_version: 2,
      outcome: "not_held",
      notes: "болел",
    });
  });

  it("сохраняет конфликтные ошибки сервера", () => {
    expect(lessonsErrorCode(new ApiError(409, "lesson_time_conflict"))).toBe("timeConflict");
    expect(lessonsErrorCode(new ApiError(409, "version_conflict"))).toBe("versionConflict");
    expect(lessonsErrorCode(new Error("x"))).toBe("unavailable");
  });
});
