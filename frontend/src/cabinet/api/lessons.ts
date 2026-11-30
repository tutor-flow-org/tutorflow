import { ApiError, request, requestAll } from "../../shared/api/client";
import type { LessonOutcome, ScheduleLesson } from "../mocks/types";
import { zonedParts, zonedToUtc } from "../model/zoned";
import type { GroupPrice } from "./groups";

/** Адаптер к текущему HTTP-контракту scheduling. */
export type Attendance = "unmarked" | "present" | "absent";
type Participant = {
  card_id: string;
  name: string;
  attendance: Attendance;
  price: GroupPrice;
  profile_id: string | null;
  profile_subject: string | null;
  cancelled: boolean;
  confirmation: { state: string; deadline: string | null };
};
type LessonView = {
  id: string;
  starts_at: string;
  duration_minutes: number;
  title: string | null;
  subject: string | null;
  private_notes?: string | null;
  cancellation_reason: string | null;
  cancelled: boolean;
  outcome: "unrecorded" | "held" | "not_held";
  series_id: string | null;
  version: number;
  group: { id: string; name: string } | null;
  participants: Participant[];
  total_price?: GroupPrice;
  completion_notes?: string | null;
  warnings?: { code: string; event_id: string }[];
  more_warnings?: boolean;
};
type LessonPage = { items: LessonView[]; next_after: { starts_at: string; id: string } | null };

export type LiveLesson = {
  id: string;
  cardId: string;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  status: LessonOutcome;
  title: string;
  description: string | null;
  preparation: string | null;
  privateNote: string | null;
  outcomeReason: string | null;
  seriesId: string | null;
  seriesPosition: number | null;
  group?: { id: string; name: string } | null;
  participants?: Participant[];
  totalPrice?: GroupPrice;
  completionNotes?: string | null;
  warnings?: { code: string; event_id: string }[];
  moreWarnings?: boolean;
  isSeriesException: boolean;
  usesSeriesContent: boolean;
  version: number;
};

export type LessonContent = {
  title: string;
  description: string | null;
  preparation: string | null;
  privateNote: string | null;
};
export type LessonChange = {
  version: number;
  event: string;
  occurredAt: string;
  before: { starts_at?: string; status?: string } | null;
  after: { starts_at?: string; status?: string } | null;
  changedFields: string[];
  reason: string | null;
};
export type LiveSeries = {
  id: string;
  timezone: string;
  version: number;
  template: LessonContent;
  lessons: LiveLesson[];
};
export type SeriesOccurrence = { position: number; startsAt: string; conflicts: boolean };
export type ReschedulePlan = { occurrences: SeriesOccurrence[]; preserved: number };
export type NewLessonInput = {
  cardId: string;
  startsAt: string;
  durationMinutes: number;
  title: string;
  clientRequestId: string;
  price?: string;
  profileId?: string;
  timezone?: string;
  groupId?: string;
  confirmation?: boolean;
};
export type NewSeriesInput = {
  cardId: string;
  firstLocalStart: string;
  timezone: string;
  count: number;
  durationMinutes: number;
  title: string;
  clientRequestId: string;
  price?: string;
  profileId?: string;
  groupId?: string;
  confirmation?: boolean;
};
export const MAX_WINDOW_DAYS = 62;

function toLesson(view: LessonView): LiveLesson {
  const status: LessonOutcome = view.cancelled
    ? "cancelled"
    : view.outcome === "held"
      ? "completed"
      : view.outcome === "not_held"
        ? "no_show"
        : "scheduled";
  return {
    id: view.id,
    cardId: view.participants[0]?.card_id ?? view.group?.id ?? "",
    startsAt: view.starts_at,
    endsAt: new Date(
      new Date(view.starts_at).getTime() + view.duration_minutes * 60_000,
    ).toISOString(),
    durationMinutes: view.duration_minutes,
    status,
    title: view.title ?? view.subject ?? "",
    description: null,
    preparation: null,
    privateNote: view.private_notes ?? null,
    outcomeReason: view.cancellation_reason,
    seriesId: view.series_id,
    seriesPosition: null,
    group: view.group,
    participants: view.participants,
    totalPrice: view.total_price,
    completionNotes: view.completion_notes,
    warnings: view.warnings,
    moreWarnings: view.more_warnings,
    isSeriesException: false,
    usesSeriesContent: false,
    version: view.version,
  };
}

export function toScheduleLesson(lesson: LiveLesson, timeZone: string): ScheduleLesson {
  const { date, time } = zonedParts(lesson.startsAt, timeZone);
  return {
    id: lesson.id,
    studentId: lesson.group?.id ?? lesson.cardId,
    participantIds: lesson.participants?.map((part) => part.card_id),
    date,
    start: time,
    durationMin: lesson.durationMinutes,
    type: lesson.group ? "group" : "individual",
    ...(lesson.group ? { groupTitle: lesson.group.name } : {}),
    recurring: lesson.seriesId !== null,
    status: lesson.status,
  };
}

export function lessonWarning(lesson: LiveLesson): string | null {
  if (!lesson.warnings?.length) return null;
  const kinds = new Set(lesson.warnings.map((warning) => warning.code));
  const labels = [
    ...(kinds.has("lesson_overlap") ? ["другими занятиями"] : []),
    ...(kinds.has("calendar_block_overlap") ? ["личными блоками"] : []),
  ];
  return `Занятие сохранено, но пересекается с ${labels.length ? labels.join(" и ") : "другими событиями"}.`;
}

const lessonPath = (id: string) => `/lessons/${encodeURIComponent(id)}`;
const seriesPath = (id: string) => `/lesson-series/${encodeURIComponent(id)}`;
function recipients(input: Pick<NewLessonInput, "groupId" | "cardId" | "profileId" | "price">) {
  return input.groupId
    ? { group_id: input.groupId }
    : {
        participants: [
          {
            card_id: input.cardId,
            ...(input.profileId ? { profile_id: input.profileId } : {}),
            ...(input.price !== undefined ? { price: { amount: input.price } } : {}),
          },
        ],
      };
}
const unsupported = (): never => {
  throw new ApiError(
    501,
    "unavailable",
    "Действие будет доступно после обновления интерфейса расписания.",
  );
};
async function unavailable<T>(...args: unknown[]): Promise<T> {
  void args;
  return unsupported();
}

export const lessonsApi = {
  list: async (from: string, to: string): Promise<LiveLesson[]> => {
    const results: LiveLesson[] = [];
    let after: LessonPage["next_after"] = null;
    do {
      const params = new URLSearchParams({ from, to, limit: "100" });
      if (after) {
        params.set("after_start", after.starts_at);
        params.set("after_id", after.id);
      }
      const page: LessonPage = await request<LessonPage>(`/lessons?${params.toString()}`);
      results.push(...page.items.map(toLesson));
      after = page.next_after;
    } while (after);
    return results;
  },
  get: async (id: string) => toLesson(await request<LessonView>(lessonPath(id))),
  create: async (input: NewLessonInput) =>
    toLesson(
      await request<LessonView>("/lessons", "POST", {
        starts_at: input.startsAt,
        duration_minutes: input.durationMinutes,
        title: input.title || null,
        ...recipients(input),
        ...(input.timezone ? { timezone: input.timezone } : {}),
        ...(input.confirmation !== undefined ? { confirmation: input.confirmation } : {}),
        request_id: input.clientRequestId,
      }),
    ),
  update: async (lesson: LiveLesson, changes: Partial<LessonContent>) =>
    toLesson(
      await request<LessonView>(lessonPath(lesson.id), "PATCH", {
        expected_version: lesson.version,
        ...(changes.title !== undefined ? { title: changes.title } : {}),
        ...(changes.privateNote !== undefined ? { private_notes: changes.privateNote } : {}),
      }),
    ),
  reschedule: async (lesson: LiveLesson, startsAt: string, durationMinutes: number) =>
    toLesson(
      await request<LessonView>(lessonPath(lesson.id), "PATCH", {
        expected_version: lesson.version,
        starts_at: startsAt,
        duration_minutes: durationMinutes,
      }),
    ),
  remove: async (lesson: LiveLesson) =>
    request<void>(`${lessonPath(lesson.id)}?expected_version=${lesson.version}`, "DELETE"),
  cancel: async (lesson: LiveLesson, reason?: string) =>
    toLesson(
      await request<LessonView>(`${lessonPath(lesson.id)}/cancellation`, "POST", {
        expected_version: lesson.version,
        cancelled: true,
        ...(reason?.trim() ? { reason: reason.trim() } : {}),
      }),
    ),
  restore: async (lesson: LiveLesson) =>
    toLesson(
      await request<LessonView>(`${lessonPath(lesson.id)}/cancellation`, "POST", {
        expected_version: lesson.version,
        cancelled: false,
      }),
    ),
  attendance: async (
    lesson: LiveLesson,
    status: "completed" | "no_show",
    reason?: string,
    attendance?: { card_id: string; attendance: Attendance }[],
  ) =>
    toLesson(
      await request<LessonView>(`${lessonPath(lesson.id)}/completion`, "POST", {
        expected_version: lesson.version,
        outcome: status === "completed" ? "held" : "not_held",
        attendance:
          attendance ??
          (lesson.cardId
            ? [
                {
                  card_id: lesson.cardId,
                  attendance: status === "completed" ? "present" : "absent",
                },
              ]
            : []),
        ...(reason?.trim() ? { notes: reason.trim() } : {}),
      }),
    ),
  resetAttendance: unavailable<LiveLesson>,
  recordCompleted: unavailable<LiveLesson>,
  history: async (id: string): Promise<LessonChange[]> => {
    const rows = await requestAll<{ lesson: LessonView; kind: string; happened_at: string }>(
      `${lessonPath(id)}/history`,
    );
    return rows.map((row) => ({
      version: row.lesson.version,
      event: row.kind,
      occurredAt: row.happened_at,
      before: null,
      after: null,
      changedFields: [],
      reason: null,
    }));
  },
  previewSeries: unavailable<SeriesOccurrence[]>,
  createSeries: async (
    input: NewSeriesInput,
  ): Promise<{
    lessons: LiveLesson[];
    conflicts: { code: string; local_date: string; local_time: string }[];
  }> => {
    const startsAt = zonedToUtc(
      input.firstLocalStart.slice(0, 10),
      input.firstLocalStart.slice(11, 16),
      input.timezone,
    );
    const series = await request<{
      id: string;
      conflicts: { code: string; local_date: string; local_time: string }[];
    }>("/lesson-series", "POST", {
      recurrence: {
        frequency: "weekly",
        starts_at: startsAt,
        timezone: input.timezone,
        count: input.count,
      },
      lesson: {
        starts_at: startsAt,
        timezone: input.timezone,
        duration_minutes: input.durationMinutes,
        title: input.title || null,
        ...recipients(input),
        ...(input.confirmation !== undefined ? { confirmation: input.confirmation } : {}),
      },
      request_id: input.clientRequestId,
    });
    const from = startsAt;
    const to = new Date(new Date(startsAt).getTime() + input.count * 7 * 86_400_000).toISOString();
    return {
      lessons: (await lessonsApi.list(from, to)).filter((lesson) => lesson.seriesId === series.id),
      conflicts: series.conflicts,
    };
  },
  series: async (id: string): Promise<LiveSeries> => {
    const view = await request<{
      id: string;
      version: number;
      segments: {
        recurrence: { timezone: string };
        template: { title: string | null; private_notes: string | null };
      }[];
    }>(seriesPath(id));
    const first = view.segments[0];
    return {
      id: view.id,
      version: view.version,
      timezone: first?.recurrence.timezone ?? "UTC",
      template: {
        title: first?.template.title ?? "",
        description: null,
        preparation: null,
        privateNote: first?.template.private_notes ?? null,
      },
      lessons: [],
    };
  },
  updateSeriesContent: unavailable<LiveSeries>,
  cancelSeries: unavailable<LiveSeries>,
  previewSeriesMove: unavailable<ReschedulePlan>,
  proposeSeriesMove: unavailable<unknown>,
};

export type LessonsErrorCode =
  | "timeConflict"
  | "notLinked"
  | "stateConflict"
  | "versionConflict"
  | "createConflict"
  | "reschedulePending"
  | "absencePending"
  | "precondition"
  | "validation"
  | "notFound"
  | "tooManyRequests"
  | "unavailable";
export function lessonsErrorCode(error: unknown): LessonsErrorCode {
  if (!(error instanceof ApiError)) return "unavailable";
  if (["lesson_time_conflict", "series_time_conflict"].includes(error.code)) return "timeConflict";
  if (["version_conflict", "lesson_conflict", "series_conflict"].includes(error.code))
    return "versionConflict";
  if (error.code === "lesson_state_conflict") return "stateConflict";
  if (error.code === "validation_failed") return "validation";
  if (error.code === "resource_not_found") return "notFound";
  if (error.status === 429) return "tooManyRequests";
  return "unavailable";
}
