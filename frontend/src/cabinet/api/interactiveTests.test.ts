import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearApiContext } from "../../shared/api/client";
import { interactiveTestsApi, type TestInput } from "./interactiveTests";

const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
const input: TestInput = { title: null, items: [], time_limit_seconds: null, shuffle: false };
const draft = { ...input, id: "t", title: "Тест", ready: false };
const fetchMock = vi.fn();
beforeEach(() => {
  clearApiContext();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe("UC-012 HTTP", () => {
  it("список с поиском и курсором", async () => {
    fetchMock
      .mockResolvedValueOnce(json({ items: [draft], next_after: "t" }))
      .mockResolvedValueOnce(json({ items: [], next_after: null }));
    expect(await interactiveTestsApi.list(" Тест ")).toEqual([draft]);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "/api/v1/assignment-tests?limit=100&q=%D0%A2%D0%B5%D1%81%D1%82",
    );
    expect(fetchMock.mock.calls[1]?.[0]).toContain("after_id=t");
  });
  it("создание, полное обновление и копирование с CSRF", async () => {
    fetchMock
      .mockResolvedValueOnce(json({ csrf_token: "csrf" }))
      .mockResolvedValueOnce(json(draft, 201))
      .mockResolvedValueOnce(json(draft))
      .mockResolvedValueOnce(json({ ...draft, id: "copy" }, 201))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    await interactiveTestsApi.create(input);
    const changed = { ...input, items: [{ item_id: "i" }, { question_id: "q", points: 3 }] };
    await interactiveTestsApi.update("t", changed);
    expect(fetchMock.mock.calls[1]?.[0]).toBe("/api/v1/assignment-tests");
    expect(fetchMock.mock.calls[2]?.[0]).toBe("/api/v1/assignment-tests/t");
    expect(fetchMock.mock.calls[2]?.[1].method).toBe("PUT");
    expect(JSON.parse(fetchMock.mock.calls[2]?.[1].body)).toEqual(changed);
    expect(new Headers(fetchMock.mock.calls[2]?.[1].headers).get("X-CSRF-Token")).toBe("csrf");
    expect((await interactiveTestsApi.copy("t")).id).toBe("copy");
    expect(fetchMock.mock.calls[3]?.[0]).toBe("/api/v1/assignment-tests/t/copy");
    await interactiveTestsApi.remove("t");
    expect(fetchMock.mock.calls[4]?.[1].method).toBe("DELETE");
  });
  it("банк и ученическая проекция используют отдельные маршруты", async () => {
    fetchMock
      .mockResolvedValueOnce(json({ items: [], next_after: null }))
      .mockResolvedValueOnce(json({ csrf_token: "csrf" }))
      .mockResolvedValueOnce(json({ id: "q" }, 201))
      .mockResolvedValueOnce(json({ id: "t", items: [] }));
    await interactiveTestsApi.listQuestions();
    await interactiveTestsApi.saveItemToBank("t", "i");
    await interactiveTestsApi.preview("t");
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/v1/assignment-questions?limit=100");
    expect(fetchMock.mock.calls[2]?.[0]).toBe("/api/v1/assignment-tests/t/items/i/bank");
    expect(JSON.parse(fetchMock.mock.calls[2]?.[1].body)).toEqual({});
    expect(fetchMock.mock.calls[3]?.[0]).toBe("/api/v1/assignment-tests/t/preview");
  });
  it("ошибка сервера не преобразуется в успешное сохранение", async () => {
    fetchMock
      .mockResolvedValueOnce(json({ csrf_token: "csrf" }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ status: 422, code: "invalid_assignment", detail: "Проверьте данные" }),
          { status: 422, headers: { "Content-Type": "application/problem+json" } },
        ),
      );
    await expect(interactiveTestsApi.update("t", input)).rejects.toMatchObject({
      code: "invalid_assignment",
      status: 422,
    });
  });
});
