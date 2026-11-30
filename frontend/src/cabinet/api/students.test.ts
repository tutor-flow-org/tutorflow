import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, clearApiContext } from "../../shared/api/client";
import {
  editBody,
  studentsApi,
  studentsErrorCode,
  tokenFromHash,
  type TeacherCard,
} from "./students";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const view = {
  id: "c1",
  teacher_id: "t1",
  name: "Маша",
  notes: "Заметка",
  archived: false,
  account_id: null,
};
const card: TeacherCard = {
  id: "c1",
  name: "Маша",
  note: "Заметка",
  status: "active",
  hasStudentAccount: false,
};
let calls: { url: string; method: string; body: unknown }[];
let responses: Response[];
beforeEach(() => {
  clearApiContext();
  calls = [];
  responses = [];
  vi.stubGlobal("window", { location: { origin: "https://tutorflow.test" } });
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    calls.push({
      url,
      method: init.method ?? "GET",
      body: init.body ? JSON.parse(String(init.body)) : undefined,
    });
    const next = responses.shift();
    if (!next) throw new TypeError("network");
    return next;
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("studentsApi", () => {
  it("загружает активные и архивные карточки по реальному курсору", async () => {
    responses = [
      json({ items: [view], next_after: "c1" }),
      json({ items: [{ ...view, id: "c2", archived: true, account_id: "s1" }], next_after: null }),
    ];
    await expect(studentsApi.cards()).resolves.toEqual([
      card,
      { ...card, id: "c2", status: "archived", hasStudentAccount: true },
    ]);
    expect(calls.map((call) => call.url)).toEqual([
      "/api/v1/students/cards?limit=100&include_archived=true",
      "/api/v1/students/cards?limit=100&include_archived=true&after_id=c1",
    ]);
  });
  it("создание, архив, восстановление передают только поля контракта", async () => {
    responses = [
      json({ csrf_token: "t" }),
      json(view, 201),
      json({ ...view, archived: true }),
      json(view),
    ];
    await expect(studentsApi.create(" Маша ", " Заметка ")).resolves.toEqual(card);
    const archived = await studentsApi.archive(card);
    expect(archived.status).toBe("archived");
    await expect(studentsApi.restore(archived)).resolves.toEqual(card);
    expect(calls.slice(1)).toEqual([
      { url: "/api/v1/students/cards", method: "POST", body: { name: "Маша", notes: "Заметка" } },
      { url: "/api/v1/students/cards/c1/archive", method: "POST", body: undefined },
      { url: "/api/v1/students/cards/c1/restore", method: "POST", body: undefined },
    ]);
  });
  it("приглашение взрослого привязано к карточке, секрет только во фрагменте", async () => {
    responses = [
      json({ csrf_token: "t" }),
      json({ id: "i1", token: "s/e+c", expires_at: "y" }, 201),
    ];
    const result = await studentsApi.invite("c1", "parent");
    expect(calls[1]).toEqual({
      url: "/api/v1/students/cards/c1/adult-invitations",
      method: "POST",
      body: {},
    });
    expect(result.url).toBe("https://tutorflow.test/parent-invite#token=s%2Fe%2Bc");
    expect(tokenFromHash(new URL(result.url).hash)).toBe("s/e+c");
  });
  it("публичный предпросмотр без CSRF, принятие с CSRF", async () => {
    responses = [
      json({ teacher_name: "Иван", expires_at: "y", welcome: null }),
      json({ csrf_token: "t" }),
      json({ card_id: "c1" }, 201),
    ];
    await studentsApi.preview("tok", "student");
    await expect(studentsApi.accept("tok", "student")).resolves.toEqual({
      role: "student",
      cardId: "c1",
    });
    expect(calls[0]).toEqual({
      url: "/api/v1/student-invitations/preview",
      method: "POST",
      body: { token: "tok" },
    });
    expect(calls[2]).toEqual({
      url: "/api/v1/student-invitations/accept",
      method: "POST",
      body: { token: "tok" },
    });
  });
  it("ученик видит только разрешённые данные преподавателя", async () => {
    responses = [
      json({
        items: [{ card_id: "c1", teacher_name: "Иван", archived: false, private_note: "секрет" }],
        next_after: null,
      }),
    ];
    await expect(studentsApi.myCards("student")).resolves.toEqual([
      { id: "c1", name: "Иван", teacherName: "Иван", archived: false, subject: null },
    ]);
    expect(calls[0]?.url).toBe("/api/v1/me/teachers?limit=100");
  });
  it("взрослый открывает только собственную карточку и учебные профили", async () => {
    responses = [
      json({
        items: [{ card_id: "c1", student_name: "Маша", teacher_name: "Иван", archived: false }],
        next_after: null,
      }),
      json({
        items: [{ id: "p1", subject: "Математика", price: { amount: "500", currency: "RUB" } }],
        next_after: null,
      }),
    ];
    await expect(studentsApi.myCard("parent", "c1")).resolves.toMatchObject({
      name: "Маша",
      subject: "Математика",
    });
    expect(calls[1]?.url).toBe("/api/v1/me/students/c1/profiles?limit=100");
  });
  it("несуществующая связь не запрашивает приватную карточку", async () => {
    responses = [json({ items: [], next_after: null })];
    await expect(studentsApi.myCard("parent", "c1")).rejects.toMatchObject({ status: 404 });
    expect(calls).toHaveLength(1);
  });
  it("не отправляет пустую правку", async () => {
    await expect(studentsApi.edit(card, { name: " Маша " })).resolves.toBe(card);
    expect(calls).toHaveLength(0);
    expect(editBody(card, { name: "Мария", note: "" })).toEqual({ name: "Мария", notes: null });
  });
});

describe("studentsErrorCode", () => {
  it("переводит стабильные коды сервера", () => {
    expect(studentsErrorCode(new ApiError(400, "invitation_invalid"))).toBe(
      "invitationUnavailable",
    );
    expect(studentsErrorCode(new ApiError(409, "student_already_connected"))).toBe("alreadyLinked");
    expect(studentsErrorCode(new ApiError(429, "rate_limited"))).toBe("tooManyRequests");
  });
});
