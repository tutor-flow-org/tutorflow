import { expect, it } from "vitest";
import { overviewPresentation } from "./overviewPresentation";

it("наполняет прежнюю главную реальными занятиями без вымышленных оплат и свободных окон", () => {
  const view = overviewPresentation(
    [
      {
        id: "lesson",
        studentId: "card",
        date: "2026-12-06",
        start: "10:00",
        durationMin: 60,
        type: "individual",
        recurring: false,
        status: "scheduled",
      },
    ],
    "2026-12-06",
    "12:00",
    "Имя из API",
  );
  expect(view.today[0]).toMatchObject({ id: "lesson", studentId: "card", past: true });
  expect(view.attention).toHaveLength(1);
  expect(view.week.freeWindows).toEqual([]);
  expect(view.exams).toEqual([]);
  expect(view.week.days.reduce((sum, day) => sum + day.lessons, 0)).toBe(1);
});
