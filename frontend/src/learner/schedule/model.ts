import { zonedParts, zonedToUtc } from "../../cabinet/model/zoned";
import type { Confirmation, OwnLesson, ChangeRequest } from "../../cabinet/api/participantSchedule";

export const confirmationLabels: Record<Confirmation["state"], string> = {
  not_required: "Подтверждение не требуется",
  pending: "Ожидается подтверждение",
  accepted: "Подтверждено",
  declined: "Отказ",
  expired: "Срок подтверждения истёк",
};
export const requestLabels: Record<ChangeRequest["state"], string> = {
  pending: "Ожидает решения",
  accepted: "Принят",
  rejected: "Отклонён",
  withdrawn: "Отозван",
  superseded: "Устарел",
};
export function editableLesson(lesson: OwnLesson, now: number) {
  return (
    !lesson.cancelled &&
    !lesson.participation_cancelled &&
    lesson.outcome === "unrecorded" &&
    Date.parse(lesson.starts_at) > now
  );
}
export function canWithdraw(
  lesson: OwnLesson,
  change: ChangeRequest,
  accountId: string | null,
  now: number,
) {
  return (
    editableLesson(lesson, now) &&
    change.state === "pending" &&
    change.author_id === accountId &&
    change.lesson_version === lesson.version
  );
}
export function localInstant(value: string, zone: string) {
  const [date, time] = value.split("T");
  if (!date || !time) throw new Error("Укажите дату и время.");
  const instant = zonedToUtc(date, time, zone);
  const actual = zonedParts(instant, zone);
  if (`${actual.date}T${actual.time}` !== value)
    throw new Error("Укажите существующее местное время.");
  return instant;
}
export function displayTime(value: string, zone: string) {
  return new Date(value).toLocaleString("ru-RU", {
    timeZone: zone,
    dateStyle: "short",
    timeStyle: "short",
  });
}
