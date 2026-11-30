import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearApiContext } from "../../../../shared/api/client";
import { profilesApi, profilePrice, type ProfileInput } from "./profilesApi";
const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
const input: ProfileInput = {
  price: { amount: "1250.50", currency: "RUB" },
  subject: "Математика",
  level: null,
  goal: null,
  duration: "60 минут",
  description: null,
};
const profile = { ...input, id: "p", card_id: "c" };
const fetchMock = vi.fn();
beforeEach(() => {
  clearApiContext();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe("учебные профили и карточки", () => {
  it("читает все страницы профилей", async () => {
    fetchMock
      .mockResolvedValueOnce(json({ items: [profile], next_after: "p" }))
      .mockResolvedValueOnce(json({ items: [], next_after: null }));
    expect(await profilesApi.list("c")).toEqual([profile]);
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/v1/students/cards/c/profiles?limit=100");
    expect(fetchMock.mock.calls[1]?.[0]).toContain("after_id=p");
  });
  it("создаёт, заменяет и удаляет профиль, затем карточку", async () => {
    fetchMock
      .mockResolvedValueOnce(json({ csrf_token: "token" }))
      .mockResolvedValueOnce(json(profile, 201))
      .mockResolvedValueOnce(json(profile))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    await profilesApi.create("c", input);
    await profilesApi.update("c", "p", input);
    await profilesApi.remove("c", "p");
    await profilesApi.removeCard("c");
    expect(fetchMock.mock.calls.slice(1).map(([url, init]) => [url, init.method])).toEqual([
      ["/api/v1/students/cards/c/profiles", "POST"],
      ["/api/v1/students/cards/c/profiles/p", "PUT"],
      ["/api/v1/students/cards/c/profiles/p", "DELETE"],
      ["/api/v1/students/cards/c", "DELETE"],
    ]);
    expect(JSON.parse(fetchMock.mock.calls[2]?.[1].body)).toEqual(input);
    expect(new Headers(fetchMock.mock.calls[4]?.[1].headers).get("X-CSRF-Token")).toBe("token");
  });
  it("не скрывает отказ при удалении", async () => {
    fetchMock.mockResolvedValueOnce(json({ csrf_token: "token" })).mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          status: 404,
          code: "student_card_not_found",
          detail: "Карточка не найдена",
        }),
        { status: 404, headers: { "Content-Type": "application/problem+json" } },
      ),
    );
    await expect(profilesApi.removeCard("c")).rejects.toMatchObject({
      status: 404,
      code: "student_card_not_found",
    });
  });
  it("проверяет точную рублёвую цену, включая ноль", () => {
    expect(profilePrice("0")).toEqual({ amount: "0", currency: "RUB" });
    expect(profilePrice(" 1250,50 ")).toEqual(input.price);
    expect(profilePrice("9999999999.99")).not.toBeNull();
    for (const invalid of ["", "-1", "1.001", "10000000000", "NaN", "1e2"])
      expect(profilePrice(invalid)).toBeNull();
  });
});
