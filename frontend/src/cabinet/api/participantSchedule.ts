import { request, requestAll } from "../../shared/api/client";
import { ownPath, type CabinetRole } from "./students";

export type Confirmation = {
  state: "not_required" | "pending" | "accepted" | "declined" | "expired";
  deadline: string | null;
  replied_at: string | null;
};
export type LessonState = {
  id: string;
  card_id: string;
  starts_at: string;
  duration_minutes: number;
  title: string | null;
  subject: string | null;
  outcome: "held" | "not_held" | "unrecorded";
  cancelled: boolean;
  participation_cancelled: boolean;
};
export type OwnLesson = LessonState & {
  version: number;
  can_reply: boolean;
  confirmation: Confirmation;
  group: { id: string; name: string } | null;
  series_id: string | null;
};
export type OwnSeries = {
  id: string;
  version: number;
  can_reply: boolean;
  deleted: boolean;
  segments: { id: string; title: string | null; confirmation: Confirmation }[];
};
export type ChangeKind = "reschedule" | "cancel";
export type ChangeRequest = {
  id: string;
  lesson_id: string;
  card_id: string;
  author_id: string;
  lesson_version: number;
  kind: ChangeKind;
  reason: string | null;
  proposed_start: string | null;
  state: "pending" | "accepted" | "rejected" | "withdrawn" | "superseded";
};
export type Slot = {
  publication_id: string;
  version: number;
  starts_at: string;
  ends_at: string;
  price: { amount: string; currency: "RUB" };
};
export type Booking = {
  id: string;
  card_id: string;
  starts_at: string;
  ends_at: string;
  expires_at: string;
  state: "pending" | "accepted" | "rejected" | "withdrawn" | "expired" | "invalidated";
  lesson_id: string | null;
};
export type HoursWindow = {
  starts_at: string;
  ends_at: string;
  recurrence: null | {
    frequency: string;
    interval: number;
    timezone: string;
    weekly_slots: { weekday: number; starts_at: string; duration_minutes: number }[];
    until: string | null;
    count: number | null;
    ambiguous_time: string | null;
    nonexistent_time: string | null;
  };
};
export type Hours = { card_id: string; version: number; free: HoursWindow[]; busy: HoursWindow[] };

const card = (role: CabinetRole, cardId: string) =>
  `${ownPath(role)}/${encodeURIComponent(cardId)}`;
const lesson = (role: CabinetRole, cardId: string, lessonId: string) =>
  `${card(role, cardId)}/lessons/${encodeURIComponent(lessonId)}`;
const series = (role: CabinetRole, cardId: string, seriesId: string) =>
  `${card(role, cardId)}/lesson-series/${encodeURIComponent(seriesId)}`;
type Answer = "accepted" | "declined";
function windowInput(window: HoursWindow) {
  const r = window.recurrence;
  return {
    starts_at: window.starts_at,
    ends_at: window.ends_at,
    recurrence: r
      ? {
          frequency: r.frequency,
          interval: r.interval,
          timezone: r.timezone,
          weekly_slots: r.weekly_slots,
          until: r.until,
          count: r.count,
          ambiguous_time: r.ambiguous_time,
          nonexistent_time: r.nonexistent_time,
        }
      : null,
  };
}
export const participantSchedule = {
  account: () => request<{ id: string }>("/me"),
  lessons: (role: CabinetRole, cardId: string, from: string, to: string) =>
    requestAll<OwnLesson>(`${card(role, cardId)}/lessons`, { from, to }),
  reply: (role: CabinetRole, item: OwnLesson, answer: Answer) =>
    request<OwnLesson>(`${lesson(role, item.card_id, item.id)}/reply`, "POST", {
      expected_version: item.version,
      answer,
    }),
  series: (role: CabinetRole, cardId: string, seriesId: string) =>
    request<OwnSeries>(series(role, cardId, seriesId)),
  replySeries: (role: CabinetRole, cardId: string, item: OwnSeries, answer: Answer) =>
    request<OwnSeries>(`${series(role, cardId, item.id)}/reply`, "POST", {
      expected_version: item.version,
      answer,
    }),
  changes: (role: CabinetRole, item: OwnLesson) =>
    requestAll<ChangeRequest>(`${lesson(role, item.card_id, item.id)}/change-requests`),
  change: (
    role: CabinetRole,
    item: OwnLesson,
    kind: ChangeKind,
    reason: string | null,
    proposedStart: string | null,
  ) =>
    request<ChangeRequest>(`${lesson(role, item.card_id, item.id)}/change-requests`, "POST", {
      expected_version: item.version,
      kind,
      reason,
      proposed_start: kind === "reschedule" ? proposedStart : null,
    }),
  withdrawChange: (role: CabinetRole, item: OwnLesson, requestId: string) =>
    request<ChangeRequest>(
      `${lesson(role, item.card_id, item.id)}/change-requests/${encodeURIComponent(requestId)}/withdraw`,
      "POST",
      { expected_version: item.version },
    ),
  slots: (role: CabinetRole, cardId: string, from: string, to: string) =>
    request<Slot[]>(`${card(role, cardId)}/available-slots?${new URLSearchParams({ from, to })}`),
  bookings: (role: CabinetRole, cardId: string) =>
    requestAll<Booking>(`${card(role, cardId)}/bookings`),
  book: (role: CabinetRole, cardId: string, slot: Slot, requestId: string) =>
    request<Booking>(`${card(role, cardId)}/bookings`, "POST", {
      publication_id: slot.publication_id,
      expected_version: slot.version,
      starts_at: slot.starts_at,
      request_id: requestId,
    }),
  withdrawBooking: (role: CabinetRole, cardId: string, bookingId: string) =>
    request<Booking>(
      `${card(role, cardId)}/bookings/${encodeURIComponent(bookingId)}/withdraw`,
      "POST",
    ),
  hours: (role: CabinetRole, cardId: string) =>
    request<Hours>(`${card(role, cardId)}/availability`),
  saveHours: (role: CabinetRole, hours: Hours, timezone: string) =>
    request<Hours>(`${card(role, hours.card_id)}/availability`, "PUT", {
      expected_version: hours.version,
      timezone,
      free: hours.free.map(windowInput),
      busy: hours.busy.map(windowInput),
    }),
};
