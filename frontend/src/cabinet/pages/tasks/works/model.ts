import type { WorkSummary, WorkSource } from "../../../api/works";
import { zonedParts, zonedToUtc } from "../../../model/zoned";

export const MAX_ITEMS = 30;
export const MAX_RECIPIENTS = 100;
export function sourceOf(value: string): WorkSource {
  const [kind, ...rest] = value.split(":");
  const id = rest.join(":");
  if (!id || (kind !== "material" && kind !== "test"))
    throw new Error("Выберите материал или готовый тест.");
  return kind === "material" ? { assignment_id: id } : { test_id: id };
}
export function localTime(value: string | null, zone: string) {
  if (!value) return "";
  const { date, time } = zonedParts(value, zone);
  return `${date}T${time}`;
}
export function utcTime(value: string, zone: string): string | null {
  if (!value) return null;
  const [date, time] = value.split("T");
  if (!date || !time) throw new Error("Укажите дату и время.");
  const result = zonedToUtc(date, time, zone);
  if (localTime(result, zone) !== value) throw new Error("Укажите существующее местное время.");
  return result;
}
export function dates(opens: string, due: string, zone: string, now = Date.now()) {
  const opens_at = utcTime(opens, zone);
  const due_at = utcTime(due, zone);
  if (due_at && Date.parse(due_at) < (opens_at ? Date.parse(opens_at) : now))
    throw new Error("Срок сдачи не может быть раньше открытия.");
  return { opens_at, due_at };
}
export function workStatus(work: WorkSummary, now: number) {
  if (work.cancelled_at) return "Отменена";
  if (Date.parse(work.opens_at) > now) return "Ещё не открыта";
  if (work.due_at && Date.parse(work.due_at) < now) return "Срок истёк";
  return "Открыта";
}
