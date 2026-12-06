/// <reference lib="dom" />
import { afterEach, describe, expect, it, vi } from "vitest";
import { httpAuthApi } from "../../src/features/auth/api/http";
import { studentsApi } from "../../src/cabinet/api/students";
import { lessonsApi } from "../../src/cabinet/api/lessons";
import { participantSchedule } from "../../src/cabinet/api/participantSchedule";
import { clearApiContext } from "../../src/shared/api/client";
import { PreviewSession } from "./session";

function connect(session: PreviewSession) {
  clearApiContext();
  vi.stubGlobal("fetch", async (path: string, init: RequestInit = {}) => {
    const result = session.request(
      init.method ?? "GET",
      path.replace(/^\/api\/v1/, ""),
      init.body ? JSON.parse(String(init.body)) : {},
    );
    return new Response(result.status === 204 ? null : JSON.stringify(result.body), {
      status: result.status,
      headers: {
        "Content-Type": result.status >= 400 ? "application/problem+json" : "application/json",
      },
    });
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  clearApiContext();
});

describe("просмотр рабочих кабинетов через существующие HTTP-адаптеры", () => {
  it("читает роли и сохраняет профиль только в своей сессии", async () => {
    const session = new PreviewSession();
    connect(session);
    expect(await httpAuthApi.cabinets()).toEqual({
      teacherEnabled: true,
      studentAvailable: true,
      parentAvailable: true,
    });
    await httpAuthApi.updateProfile({ displayName: "Тестовое имя", timezone: "Europe/Moscow" });
    expect((await httpAuthApi.profile()).displayName).toBe("Тестовое имя");
    await httpAuthApi.updateProfile({ displayName: "Только имя" });
    expect(await httpAuthApi.profile()).toEqual({
      displayName: "Только имя",
      timezone: "Europe/Moscow",
    });
    connect(new PreviewSession());
    expect((await httpAuthApi.profile()).displayName).not.toBe("Тестовое имя");
  });

  it("создаёт, изменяет и архивирует карточку настоящими адаптерами", async () => {
    connect(new PreviewSession());
    const card = await studentsApi.create("Новый ученик", "Заметка");
    const updated = await studentsApi.edit(card, { name: "Изменённое имя" });
    expect((await studentsApi.card(updated.id)).name).toBe("Изменённое имя");
    expect((await studentsApi.archive(updated)).status).toBe("archived");
    expect((await studentsApi.restore(updated)).status).toBe("active");
  });

  it("отражает изменение занятия в кабинете ученика и отклоняет старую версию", async () => {
    connect(new PreviewSession());
    const [lesson] = await lessonsApi.list("2000-01-01T00:00:00Z", "2100-01-01T00:00:00Z");
    expect(lesson).toBeDefined();
    const updated = await lessonsApi.update(lesson!, { title: "Новое название" });
    const own = await participantSchedule.lessons(
      "student",
      updated.cardId,
      "2000-01-01T00:00:00Z",
      "2100-01-01T00:00:00Z",
    );
    expect(own.find((item) => item.id === lesson!.id)?.title).toBe("Новое название");
    await expect(lessonsApi.update(lesson!, { title: "Устаревшее" })).rejects.toMatchObject({
      status: 409,
    });
    const created = await lessonsApi.create({
      cardId: updated.cardId,
      startsAt: new Date(Date.now() + 86_400_000).toISOString(),
      durationMinutes: 45,
      title: "Новое занятие",
      clientRequestId: "preview-create",
      price: "2400.00",
    });
    expect(created.participants?.[0]?.price.amount).toBe("2400.00");
  });

  it("показывает пустой список, временную ошибку с повтором и честный отказ неизвестного действия", async () => {
    const session = new PreviewSession();
    connect(session);
    session.configure({ scenario: "empty", roles: ["student"] });
    expect(await studentsApi.myCards("student")).toEqual([]);
    expect((await httpAuthApi.cabinets()).teacherEnabled).toBe(false);
    session.configure({ scenario: "error", roles: ["teacher", "student", "adult"] });
    await expect(studentsApi.cards()).rejects.toMatchObject({ status: 503 });
    session.recover();
    expect((await studentsApi.cards()).length).toBeGreaterThan(0);
    expect(session.request("POST", "/future-operation", {}).status).toBe(501);
  });
});
