import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearApiContext } from "../../shared/api/client";
import {
  changeRecurrence,
  needsConsent,
  segmentAt,
  seriesOperationsApi,
  type SeriesRule,
  type SeriesOperation,
} from "./seriesOperations";
const json = (data: unknown) =>
  new Response(JSON.stringify(data), { headers: { "Content-Type": "application/json" } });
const rule: SeriesRule = {
  first_date: "2030-01-01",
  starts_at: "12:00:00",
  timezone: "Europe/Berlin",
  frequency: "weekly",
  interval: 1,
  weekly_slots: [{ weekday: 1, starts_at: "12:00:00", duration_minutes: 60 }],
  count: 10,
  until: null,
  duration_minutes: 60,
  ambiguous_time: "later",
  nonexistent_time: "skip",
};
const impact = { affected: ["a"], confirmed: [], exceptions: ["e"], confirmed_schedule: true };
const fetchMock = vi.fn();
beforeEach(() => {
  clearApiContext();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe("операции серии", () => {
  it("читает серверную серию", async () => {
    fetchMock.mockResolvedValueOnce(json({ id: "s", version: 1, impact }));
    expect(await seriesOperationsApi.get("s")).toMatchObject({ id: "s", version: 1, impact });
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/v1/lesson-series/s");
  });
  it("предпросмотр и применение PATCH с исходной версией и сохранением исключений", async () => {
    fetchMock
      .mockResolvedValueOnce(json({ csrf_token: "csrf" }))
      .mockResolvedValueOnce(json({ impact }))
      .mockResolvedValueOnce(json({ version: 2, impact }));
    const command = {
      kind: "update" as const,
      input: { expected_version: 1, recurrence: changeRecurrence(rule, "weekly", 2) },
    };
    await seriesOperationsApi.execute("s", command, true, true);
    await seriesOperationsApi.execute("s", command, false, true);
    const first = fetchMock.mock.calls[1]?.[1],
      second = fetchMock.mock.calls[2]?.[1];
    expect(first.method).toBe("PATCH");
    expect(JSON.parse(first.body)).toEqual({
      ...command.input,
      preview: true,
      allow_confirmed: false,
      overwrite_exceptions: false,
    });
    expect(JSON.parse(second.body)).toEqual({
      ...command.input,
      preview: false,
      allow_confirmed: true,
      overwrite_exceptions: false,
    });
    expect(new Headers(second.headers).get("X-CSRF-Token")).toBe("csrf");
  });
  it("DELETE preview/confirm использует query и не тело", async () => {
    fetchMock
      .mockResolvedValueOnce(json({ csrf_token: "csrf" }))
      .mockResolvedValueOnce(json({ impact }))
      .mockResolvedValueOnce(json({ deleted: true }));
    const command = { kind: "delete" as const, version: 3 };
    await seriesOperationsApi.execute("s", command, true);
    await seriesOperationsApi.execute("s", command, false, true);
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      "/api/v1/lesson-series/s?expected_version=3&preview=true&allow_confirmed=false",
    );
    expect(fetchMock.mock.calls[2]?.[0]).toBe(
      "/api/v1/lesson-series/s?expected_version=3&preview=false&allow_confirmed=true",
    );
    expect(fetchMock.mock.calls[2]?.[1]).toMatchObject({ method: "DELETE", body: undefined });
  });
  it("pause preview/confirm и resume", async () => {
    fetchMock
      .mockResolvedValueOnce(json({ csrf_token: "csrf" }))
      .mockResolvedValueOnce(json({ impact }))
      .mockResolvedValueOnce(json({ version: 2 }))
      .mockResolvedValueOnce(json({ version: 3 }));
    const command = {
      kind: "pause" as const,
      input: { expected_version: 1, starts_at: "2030-01-02T11:00:00Z", ends_at: null },
    };
    await seriesOperationsApi.execute("s", command, true);
    await seriesOperationsApi.execute("s", command, false);
    await seriesOperationsApi.resume("s", "p", 2);
    expect(fetchMock.mock.calls[1]?.[0]).toBe("/api/v1/lesson-series/s/pauses");
    expect(JSON.parse(fetchMock.mock.calls[1]?.[1].body)).toEqual({
      ...command.input,
      preview: true,
      allow_confirmed: false,
    });
    expect(JSON.parse(fetchMock.mock.calls[2]?.[1].body)).toEqual({
      ...command.input,
      preview: false,
      allow_confirmed: false,
    });
    expect(fetchMock.mock.calls[3]?.[0]).toBe("/api/v1/lesson-series/s/pauses/p/resume");
    expect(JSON.parse(fetchMock.mock.calls[3]?.[1].body)).toEqual({ expected_version: 2 });
  });
  it("сохраняет границы, DST и weekly slots при изменении интервала", () => {
    expect(changeRecurrence(rule, "weekly", 2)).toEqual({
      frequency: "weekly",
      interval: 2,
      timezone: rule.timezone,
      weekly_slots: rule.weekly_slots,
      count: 10,
      until: null,
      ambiguous_time: "later",
      nonexistent_time: "skip",
    });
    expect(changeRecurrence(rule, "monthly", 1).weekly_slots).toEqual([]);
    expect(needsConsent(impact)).toBe(true);
    expect(needsConsent({ ...impact, confirmed_schedule: false })).toBe(false);
  });
  it("находит правило на выбранную дату", () => {
    const series = {
      segments: [
        { id: "a", effective_at: "2030-01-01T00:00:00Z", until_at: "2030-02-01T00:00:00Z" },
        { id: "b", effective_at: "2030-02-01T00:00:00Z", until_at: null },
      ],
    } as SeriesOperation;
    expect(segmentAt(series, "2030-01-15T00:00:00Z")?.id).toBe("a");
    expect(segmentAt(series, "2030-02-01T00:00:00Z")?.id).toBe("b");
  });
});
