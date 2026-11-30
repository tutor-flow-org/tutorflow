import { request } from "../../shared/api/client";

export type Frequency = "daily" | "weekly" | "monthly";
export type WeeklySlot = { weekday: number; starts_at: string; duration_minutes: number };
export type SeriesRule = {
  first_date: string;
  starts_at: string;
  timezone: string;
  frequency: Frequency;
  interval: number;
  weekly_slots: WeeklySlot[];
  until: string | null;
  count: number | null;
  duration_minutes: number;
  ambiguous_time: "earlier" | "later" | null;
  nonexistent_time: "skip" | null;
};
export type RecurrenceInput = Omit<SeriesRule, "first_date" | "starts_at" | "duration_minutes"> & {
  starts_at?: string;
};
export type SeriesSegment = {
  id: string;
  effective_at: string;
  until_at: string | null;
  recurrence: SeriesRule;
  template: {
    title: string | null;
    subject: string | null;
    delivery_format: string | null;
    private_notes: string | null;
    group: { id: string; name: string } | null;
    confirmation: boolean;
    participants: { card_id: string; name: string }[];
  };
};
export type SeriesPause = { id: string; starts_at: string; ends_at: string | null };
export type SeriesImpact = {
  affected: string[];
  confirmed: string[];
  exceptions: string[];
  confirmed_schedule: boolean;
};
export type SeriesOperation = {
  id: string;
  teacher_id: string;
  created_at: string;
  version: number;
  deleted: boolean;
  segments: SeriesSegment[];
  pauses: SeriesPause[];
  impact: SeriesImpact;
  conflicts: { local_date: string; local_time: string; code: string }[];
};
export type SeriesChange = {
  expected_version: number;
  effective_at?: string;
  recurrence?: RecurrenceInput;
  refresh_group?: boolean;
};
export type PauseInput = { expected_version: number; starts_at: string; ends_at: string | null };
export type SeriesCommand =
  | { kind: "update"; input: SeriesChange }
  | { kind: "delete"; version: number }
  | { kind: "pause"; input: PauseInput };

const path = (id: string) => `/lesson-series/${encodeURIComponent(id)}`;
export const seriesOperationsApi = {
  get: (id: string) => request<SeriesOperation>(path(id)),
  execute: (id: string, command: SeriesCommand, preview: boolean, allowConfirmed = false) => {
    const allow_confirmed = !preview && allowConfirmed;
    switch (command.kind) {
      case "update":
        return request<SeriesOperation>(path(id), "PATCH", {
          ...command.input,
          overwrite_exceptions: false,
          preview,
          allow_confirmed,
        });
      case "delete":
        return request<SeriesOperation>(
          `${path(id)}?${new URLSearchParams({ expected_version: String(command.version), preview: String(preview), allow_confirmed: String(allow_confirmed) })}`,
          "DELETE",
        );
      case "pause":
        return request<SeriesOperation>(`${path(id)}/pauses`, "POST", {
          ...command.input,
          preview,
          allow_confirmed,
        });
    }
  },
  resume: (id: string, pauseId: string, version: number) =>
    request<SeriesOperation>(`${path(id)}/pauses/${encodeURIComponent(pauseId)}/resume`, "POST", {
      expected_version: version,
    }),
};

/** Не меняем исходную дату, время, границу серии и параметры DST при изменении интервала. */
export function changeRecurrence(
  rule: SeriesRule,
  frequency: Frequency,
  interval: number,
): RecurrenceInput {
  return {
    frequency,
    interval,
    timezone: rule.timezone,
    weekly_slots: frequency === "weekly" ? rule.weekly_slots : [],
    until: rule.until,
    count: rule.count,
    ambiguous_time: rule.ambiguous_time,
    nonexistent_time: rule.nonexistent_time,
  };
}
export function segmentAt(series: SeriesOperation, at: string): SeriesSegment | undefined {
  const instant = Date.parse(at);
  return (
    [...series.segments]
      .reverse()
      .find(
        (segment) =>
          Date.parse(segment.effective_at) <= instant &&
          (!segment.until_at || instant < Date.parse(segment.until_at)),
      ) ?? series.segments.at(-1)
  );
}
export function needsConsent(impact: SeriesImpact): boolean {
  return impact.confirmed.length > 0 || impact.confirmed_schedule;
}
