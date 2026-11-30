import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { assignmentsApi } from "./assignments";
import { clearApiContext } from "../../shared/api/client";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const material = {
  id: "a1",
  title: "Уравнения",
  text: "Найдите x",
  description: null,
  links: [],
  files: [],
  tags: ["алгебра"],
  collection_ids: [],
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
      body:
        init.body instanceof Blob
          ? init.body
          : init.body
            ? JSON.parse(String(init.body))
            : undefined,
    });
    const response = responses.shift();
    if (!response) throw new Error(`Нет подготовленного ответа для ${url}`);
    return response;
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("банк заданий, UC-011", () => {
  it("ищет только по существующим фильтрам и загружает страницы по UUID", async () => {
    responses.push(
      json({ items: [material], next_after: "a1" }),
      json({ items: [], next_after: null }),
    );
    expect(await assignmentsApi.list("Уравнения")).toEqual([material]);
    expect(calls[0]?.url).toContain(
      "/api/v1/assignments?q=%D0%A3%D1%80%D0%B0%D0%B2%D0%BD%D0%B5%D0%BD%D0%B8%D1%8F&limit=100",
    );
    expect(calls[1]?.url).toContain("after_id=a1");
  });

  it("создаёт задание без обязательного названия и классификации", async () => {
    responses.push(json({ csrf_token: "csrf" }), json(material, 201));
    await assignmentsApi.create({
      title: null,
      description: null,
      text: "Найдите x",
      links: [],
      tags: [],
      collection_ids: [],
      file_ids: [],
    });
    expect(calls[1]?.url).toBe("/api/v1/assignments");
    expect(calls[1]?.body).toMatchObject({ title: null, text: "Найдите x", collection_ids: [] });
  });

  it("удаление коллекции отдельно от материалов", async () => {
    responses.push(json({ csrf_token: "csrf" }), new Response(null, { status: 204 }));
    await assignmentsApi.removeCollection("c1");
    expect(calls[1]).toMatchObject({ url: "/api/v1/assignment-collections/c1", method: "DELETE" });
  });

  it("загружает исходные байты вложения с безопасным кодированием имени файла", async () => {
    const file = Object.assign(new Blob(["Условие"], { type: "text/plain" }), {
      name: "условие №1.txt",
    }) as File;
    responses.push(
      json({ csrf_token: "csrf" }),
      json(
        { id: "f1", filename: file.name, media_type: "application/octet-stream", size: file.size },
        201,
      ),
    );
    const stored = await assignmentsApi.uploadFile(file);
    expect(stored.id).toBe("f1");
    expect(calls[1]?.url).toBe(
      "/api/v1/assignment-files?filename=%D1%83%D1%81%D0%BB%D0%BE%D0%B2%D0%B8%D0%B5%20%E2%84%961.txt",
    );
    expect(calls[1]?.method).toBe("POST");
    expect(calls[1]?.body).toBe(file);
  });

  it("скачивает вложение только через адрес материала и проверяет полномочия на backend", async () => {
    responses.push(
      new Response("содержимое", { headers: { "Content-Type": "application/octet-stream" } }),
    );
    expect(await (await assignmentsApi.downloadFile("a1", "f1")).text()).toBe("содержимое");
    expect(calls[0]).toMatchObject({ url: "/api/v1/assignments/a1/files/f1", method: "GET" });
  });
});
