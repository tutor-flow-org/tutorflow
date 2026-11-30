import { afterEach, describe, expect, it, vi } from "vitest";
import { familyState, listOwnLessons, mondayOf } from "./LearnerSchedule";

afterEach(() => vi.unstubAllGlobals());

describe("расписание ученика и взрослого", () => {
  it("неделя начинается с понедельника", () => {
    expect(mondayOf("2026-11-19")).toBe("2026-11-16");
    expect(mondayOf("2026-11-22")).toBe("2026-11-16");
  });
  it("окончание по времени не означает проведение", () => {
    const lesson = {
      id: "l1",
      card_id: "c1",
      title: null,
      subject: null,
      starts_at: "2026-11-16T10:00:00Z",
      duration_minutes: 60,
      outcome: "unrecorded",
      cancelled: false,
      participation_cancelled: false,
    } as const;
    expect(familyState(lesson, Date.parse("2026-11-16T12:00:00Z"))).toBe("Отметки пока нет");
    expect(familyState(lesson, Date.parse("2026-11-16T10:30:00Z"))).toBe("Запланирован");
    expect(familyState({ ...lesson, outcome: "not_held" }, 0)).toBe("Не проведён");
    expect(familyState({ ...lesson, participation_cancelled: true }, 0)).toBe("Отменён");
  });
  it("использует собственные маршруты карточек и календарный курсор", async () => {
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      calls.push(url);
      const page =
        calls.length === 1
          ? { items: [], next_after: { starts_at: "2026-11-16T10:00:00Z", id: "l1" } }
          : { items: [], next_after: null };
      return new Response(JSON.stringify(page), {
        headers: { "Content-Type": "application/json" },
      });
    });
    await listOwnLessons("parent", ["c1"], "2026-11-16T00:00:00Z", "2026-11-23T00:00:00Z");
    expect(calls[0]).toContain("/api/v1/me/students/c1/lessons?");
    expect(calls[1]).toContain("after_start=2026-11-16T10%3A00%3A00Z&after_id=l1");
  });
});
