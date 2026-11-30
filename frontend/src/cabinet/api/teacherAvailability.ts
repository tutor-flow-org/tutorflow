import { request, requestAll } from "../../shared/api/client";
import type { GroupPrice } from "./groups";

export type Recurrence = {
  frequency: string;
  interval: number;
  timezone: string;
  weekly_slots: { weekday: number; starts_at: string; duration_minutes: number }[];
  until: string | null;
  count: number | null;
  ambiguous_time: string | null;
  nonexistent_time: string | null;
};
export type AvailabilityWindow = {
  starts_at: string;
  ends_at: string;
  recurrence: Recurrence | null;
};
export type PublicationInput = {
  windows: AvailabilityWindow[];
  timezone: string;
  duration_minutes: number;
  step_minutes: number;
  break_minutes: number;
  price: GroupPrice;
  mode: "instant" | "approval";
  audience: { all_connected: boolean; card_ids: string[]; group_ids: string[] };
};
export type Publication = PublicationInput & {
  id: string;
  version: number;
  active: boolean;
  lesson_id: string | null;
};
export type Booking = {
  id: string;
  card_id: string;
  publication_id: string;
  starts_at: string;
  ends_at: string;
  expires_at: string;
  state: "pending" | "accepted" | "rejected" | "withdrawn" | "expired" | "invalidated";
  lesson_id: string | null;
};
const path = (id: string) => `/availability/${encodeURIComponent(id)}`;
export function publicationInput(value: PublicationInput): PublicationInput {
  return {
    timezone: value.timezone,
    duration_minutes: value.duration_minutes,
    step_minutes: value.step_minutes,
    break_minutes: value.break_minutes,
    price: value.price,
    mode: value.mode,
    audience: value.audience,
    windows: value.windows.map((window) => {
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
    }),
  };
}
export const teacherAvailability = {
  list: () => requestAll<Publication>("/availability"),
  create: (input: PublicationInput) =>
    request<Publication>("/availability", "POST", publicationInput(input)),
  update: (publication: Publication, input: PublicationInput) =>
    request<Publication>(path(publication.id), "PUT", {
      ...publicationInput(input),
      expected_version: publication.version,
    }),
  remove: (publication: Publication) =>
    request<void>(`${path(publication.id)}?expected_version=${publication.version}`, "DELETE"),
  bookings: () => requestAll<Booking>("/bookings"),
  decide: (bookingId: string, state: "accepted" | "rejected") =>
    request<Booking>(`/bookings/${encodeURIComponent(bookingId)}/decision`, "POST", { state }),
};
