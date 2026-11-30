import { expect, it } from "vitest";
import { canWithdraw, editableLesson, localInstant } from "./model";
import type { OwnLesson, ChangeRequest } from "../../cabinet/api/participantSchedule";
const lesson: OwnLesson = {
  id: "l",
  card_id: "c",
  version: 4,
  starts_at: "2026-12-01T12:00Z",
  duration_minutes: 60,
  title: null,
  subject: null,
  outcome: "unrecorded",
  cancelled: false,
  participation_cancelled: false,
  group: null,
  series_id: null,
  can_reply: true,
  confirmation: { state: "pending", deadline: null, replied_at: null },
};
const change: ChangeRequest = {
  id: "r",
  lesson_id: "l",
  card_id: "c",
  author_id: "a",
  lesson_version: 4,
  kind: "cancel",
  reason: null,
  proposed_start: null,
  state: "pending",
};
it("permits withdrawal only for author and current version of future active lesson", () => {
  expect(canWithdraw(lesson, change, "a", 0)).toBe(true);
  expect(canWithdraw(lesson, change, "b", 0)).toBe(false);
  expect(canWithdraw(lesson, { ...change, lesson_version: 3 }, "a", 0)).toBe(false);
  expect(editableLesson({ ...lesson, participation_cancelled: true }, 0)).toBe(false);
});
it("converts local date in profile timezone and rejects nonexistent DST time", () => {
  expect(localInstant("2026-12-01T12:00", "Europe/Moscow")).toBe("2026-12-01T09:00:00Z");
  expect(() => localInstant("2026-03-29T02:30", "Europe/Amsterdam")).toThrow();
});
