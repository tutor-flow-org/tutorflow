import { useCallback, useEffect, useRef, useState } from "react";
import { lessonsApi, type LiveLesson } from "../../../api/lessons";
import { studentsApi, type TeacherCard } from "../../../api/students";
import { addDays } from "../../../model/dates";
import type { DateRange } from "../../../model/scheduleRange";
import { zonedToUtc } from "../../../model/zoned";

export type LiveScheduleState =
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "ready"; lessons: LiveLesson[]; cards: TeacherCard[] };

/** Окно календаря: от начала первого дня до начала дня после последнего — на часах зоны профиля. */
export function windowOf(range: DateRange, timeZone: string): { from: string; to: string } {
  return {
    from: zonedToUtc(range.from, "00:00", timeZone),
    to: zonedToUtc(addDays(range.to, 1), "00:00", timeZone),
  };
}

/** Заменить урок после действия; уроки, которых не было, — добавить (например, новая серия). */
export function mergeLessons(current: LiveLesson[], changed: LiveLesson[]): LiveLesson[] {
  const byId = new Map(current.map((lesson) => [lesson.id, lesson]));
  for (const lesson of changed) byId.set(lesson.id, lesson);
  return [...byId.values()].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/**
 * Уроки открытого окна и карточки (имена, кому можно поставить урок). После изменения расписания
 * сервер не даёт снимка между страницами — окно загружается заново (docs/api/lessons.md).
 */
export function useLiveSchedule(range: DateRange, timeZone: string) {
  const [state, setState] = useState<LiveScheduleState>({ kind: "loading" });
  const sequence = useRef(0);
  const { from, to } = windowOf(range, timeZone);

  const load = useCallback(async () => {
    const id = ++sequence.current;
    try {
      // API возвращает карточки всех состояний одним списком с курсором.
      const [lessons, cards] = await Promise.all([lessonsApi.list(from, to), studentsApi.cards()]);
      if (sequence.current === id) setState({ kind: "ready", lessons, cards });
    } catch {
      if (sequence.current === id) setState({ kind: "failed" });
    }
  }, [from, to]);

  useEffect(() => {
    // При смене окна не показываем данные предыдущего диапазона.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState({ kind: "loading" });
    void load();
    return () => {
      // Это счётчик сетевых запросов, а не DOM-ref: аннулируем все незавершённые ответы.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      sequence.current++;
    };
  }, [load]);

  const retry = () => {
    setState({ kind: "loading" });
    void load();
  };

  const apply = (changed: LiveLesson[]) =>
    setState((current) =>
      current.kind === "ready"
        ? { ...current, lessons: mergeLessons(current.lessons, changed) }
        : current,
    );

  return { state, reload: load, retry, apply };
}
