import { expect, it } from "vitest";
import { dates, localTime, sourceOf, utcTime, workStatus } from "./model";
import type { WorkSummary } from "../../../api/works";

it("serializes only valid source kinds", () => {
  expect(sourceOf("material:a")).toEqual({ assignment_id: "a" });
  expect(sourceOf("test:t")).toEqual({ test_id: "t" });
  expect(() => sourceOf("other:a")).toThrow();
});
it("uses profile timezone and validates deadlines", () => {
  expect(utcTime("2026-12-01T12:00", "Europe/Moscow")).toBe("2026-12-01T09:00:00Z");
  expect(localTime("2026-12-01T09:00:00Z", "Europe/Moscow")).toBe("2026-12-01T12:00");
  expect(dates("", "", "UTC")).toEqual({ opens_at: null, due_at: null });
  expect(() => dates("2026-12-01T12:00", "2026-12-01T11:00", "UTC")).toThrow();
});
it("distinguishes scheduled, open, overdue and cancelled", () => {
  const work: WorkSummary = {
    id: "w",
    card_id: "c",
    lesson_id: null,
    title: "Работа",
    created_at: "2026-11-29T00:00Z",
    opens_at: "2026-12-01T00:00Z",
    due_at: "2026-12-02T00:00Z",
    allow_late: true,
    cancelled_at: null,
  };
  expect(workStatus(work, Date.parse("2026-11-30"))).toBe("Ещё не открыта");
  expect(workStatus(work, Date.parse("2026-12-01"))).toBe("Открыта");
  expect(workStatus(work, Date.parse("2026-12-03"))).toBe("Срок истёк");
  expect(workStatus({ ...work, cancelled_at: "2026-12-01T00:00Z" }, Date.parse("2026-12-03"))).toBe(
    "Отменена",
  );
});
