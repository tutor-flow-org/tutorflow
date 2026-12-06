import type { LessonRow, ScheduleLesson, TeacherOverview } from "../mocks/types";
import { addDays } from "./dates";
import { isPast, minutesUntil } from "./lessons";
import { weekDays } from "./overview";
import { liveOverview } from "./liveOverview";

/** Данные API для прежней композиции главной. Финансы, прогресс и доступность не выводятся из расписания. */
export function overviewPresentation(
  lessons: ScheduleLesson[],
  today: string,
  now: string,
  name: string,
): TeacherOverview {
  const active = lessons.filter((lesson) => lesson.status !== "cancelled");
  const rows = (date: string): LessonRow[] =>
    active
      .filter((lesson) => lesson.date === date)
      .sort((a, b) => a.start.localeCompare(b.start))
      .map((lesson) => ({
        id: lesson.id,
        studentId: lesson.studentId,
        time: lesson.start,
        goal: lesson.groupTitle ?? "",
        status: lesson.status === "completed" ? "done" : "soon",
        past: isPast(lesson, today, now),
        minutes: minutesUntil(lesson, today, now),
      }));
  const pending = liveOverview(lessons, today, now).toMark;
  return {
    teacherName: name,
    date: today,
    today: rows(today),
    tomorrow: rows(addDays(today, 1)),
    exams: [],
    attention: pending.length
      ? [
          {
            kind: "lesson",
            title: "Отметьте прошедшие занятия",
            note: `Без отметки: ${pending.length}`,
          },
        ]
      : [],
    week: {
      days: weekDays(active, today, ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"]),
      capacity: 0,
      freeWindows: [],
    },
  };
}
