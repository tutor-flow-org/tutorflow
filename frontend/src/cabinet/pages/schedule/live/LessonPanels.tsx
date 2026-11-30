import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  lessonRequestsApi,
  type AbsenceNotice,
  type CabinetRole,
  type RescheduleRequest,
} from "../../../api/lessonRequests";
import {
  lessonsApi,
  lessonsErrorCode,
  lessonWarning,
  type LessonChange,
  type LessonContent,
  type LiveLesson,
} from "../../../api/lessons";
import { cabinet } from "../../../content/cabinet.ru";
import { lessonsText } from "../../../content/lessons.ru";
import { formatLongDay } from "../../../model/dates";
import { MIN_LIVE_DURATION, MAX_LIVE_DURATION } from "../../../model/liveLesson";
import { zonedParts, zonedToUtc } from "../../../model/zoned";
import { Button } from "../../../ui/Button";
import { cx } from "../../../ui/cx";
import { useNotifier } from "../../../ui/Notifications";
import { describeError } from "../../../../shared/api/client";
import { SeriesOperations } from "./SeriesOperations";

const text = lessonsText;
const errors = cabinet.teacher.schedule.live.errors;

export const fieldClass =
  "w-full rounded-md border border-input bg-card px-3 py-2 text-base [font-family:inherit] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="grid gap-1.5">
      <span className="text-xs font-bold text-muted-foreground">
        {label}
        {hint && <span className="font-semibold"> · {hint}</span>}
      </span>
      {children}
    </label>
  );
}

/** Момент API на часах зоны: «Понедельник, 23 ноября · 17:00». */
export function whenLabel(iso: string, timeZone: string): string {
  const { date, time } = zonedParts(iso, timeZone);
  return `${formatLongDay(date)} · ${time}`;
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-2 px-4 pt-5">
      <h3 className="m-0 text-xs font-bold tracking-wide text-muted-foreground uppercase">
        {title}
      </h3>
      {children}
    </section>
  );
}

/** Предложения переноса: кто предложил, даты «было → станет», причина; решить или отозвать — по флагам сервера. */
export function RequestsList({
  cabinet: role,
  items,
  timeZone,
  onDone,
  lesson,
}: {
  cabinet: CabinetRole;
  items: RescheduleRequest[];
  timeZone: string;
  onDone: () => void;
  lesson: LiveLesson;
}) {
  const { notify } = useNotifier();
  const [busy, setBusy] = useState(false);
  if (items.length === 0) return null;
  const run = async (operation: () => Promise<RescheduleRequest>) => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await operation();
      notify(text.requestStatus[result.status]);
      onDone();
    } catch (error) {
      notify(describeError(error));
      onDone();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Section title="Запросы участников">
      <ul className="m-0 grid list-none gap-2 p-0">
        {items.map((item) => (
          <li key={item.id} className="grid gap-1.5 rounded-xl border bg-card p-3">
            <b className="text-sm font-extrabold">
              {lesson.participants?.find((part) => part.card_id === item.cardId)?.name ??
                "Участник"}{" "}
              · {item.kind === "cancel" ? "Отмена" : "Перенос"} · {text.requestStatus[item.status]}
            </b>
            {item.occurrences.map((occurrence) => (
              <span key={occurrence.lessonId} className="text-sm font-semibold tabular-nums">
                {whenLabel(lesson.startsAt, timeZone)} →{" "}
                {whenLabel(occurrence.proposedStartsAt, timeZone)}
              </span>
            ))}
            {item.reason && <span className="text-sm text-muted-foreground">{item.reason}</span>}
            {(item.canResolve || item.canWithdraw) && (
              <div className="flex flex-wrap gap-2 pt-1">
                {item.canResolve && (
                  <>
                    <Button
                      variant="lime"
                      disabled={busy}
                      onClick={() =>
                        void run(() => lessonRequestsApi.resolve(role, item, "accept"))
                      }
                    >
                      {item.kind === "cancel" ? "Принять отмену" : text.requests.accept}
                    </Button>
                    <Button
                      disabled={busy}
                      onClick={() =>
                        void run(() => lessonRequestsApi.resolve(role, item, "decline"))
                      }
                    >
                      {text.requests.decline}
                    </Button>
                  </>
                )}
                {item.canWithdraw && (
                  <Button
                    disabled={busy}
                    onClick={() => void run(() => lessonRequestsApi.withdraw(role, item))}
                  >
                    {text.requests.withdraw}
                  </Button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function NoticesList({
  cabinet: role,
  items,
  onDone,
}: {
  cabinet: CabinetRole;
  items: AbsenceNotice[];
  onDone: () => void;
}) {
  const { notify } = useNotifier();
  if (items.length === 0) return null;
  const withdraw = async (notice: AbsenceNotice) => {
    try {
      await lessonRequestsApi.withdrawNotice(role, notice);
      notify(text.notices.withdrawn);
    } catch (error) {
      notify(errors[lessonsErrorCode(error)]);
    }
    onDone();
  };
  return (
    <Section title={text.notices.title}>
      <ul className="m-0 grid list-none gap-2 p-0">
        {items.map((notice) => (
          <li
            key={notice.id}
            className="grid gap-1 rounded-xl border bg-[var(--cab-warn-soft)] p-3"
          >
            <b className="text-sm font-extrabold">
              {text.roles[notice.requesterRole]} · {text.noticeStatus[notice.status]}
            </b>
            {notice.reason && <span className="text-sm">{notice.reason}</span>}
            {notice.canWithdraw && (
              <div className="pt-1">
                <Button onClick={() => void withdraw(notice)}>{text.notices.withdraw}</Button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function HistoryList({
  items,
  timeZone,
}: {
  items: { event: string; occurredAt: string; detail?: string | null; who?: string | null }[];
  timeZone: string;
}) {
  return (
    <Section title={text.history.title}>
      {items.length === 0 ? (
        <p className="m-0 text-sm font-semibold text-muted-foreground">{text.history.empty}</p>
      ) : (
        <ol className="m-0 grid list-none gap-0 border-l-2 border-border py-0 pr-0 pl-4">
          {items.map((item, index) => (
            <li
              key={`${item.event}-${item.occurredAt}-${index}`}
              className="relative grid gap-0.5 pb-3 before:absolute before:top-1.5 before:-left-[21px] before:size-2 before:rounded-full before:bg-primary"
            >
              <b className="text-sm font-extrabold">{text.events[item.event] ?? item.event}</b>
              {item.detail && <span className="text-sm">{item.detail}</span>}
              <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                {whenLabel(item.occurredAt, timeZone)}
                {item.who ? ` · ${item.who}` : ""}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Section>
  );
}

function changeDetail(change: LessonChange, timeZone: string): string | null {
  if (change.event === "lesson_rescheduled" && change.before?.starts_at && change.after?.starts_at)
    return `${whenLabel(change.before.starts_at, timeZone)} → ${whenLabel(change.after.starts_at, timeZone)}`;
  if (change.changedFields.length > 0)
    return change.changedFields.map((field) => text.fields[field] ?? field).join(", ");
  return change.reason;
}

export type Panel = "move" | "edit" | "series" | "delete" | null;

type Props = {
  lesson: LiveLesson;
  timeZone: string;
  /** Урок изменился — обновить его в календаре. */
  onChanged: (lesson: LiveLesson) => void;
  /** Изменилось больше одного урока или урок удалён — перезагрузить окно календаря. */
  onReload: () => void;
  onClose: () => void;
  upcoming: boolean;
  panel: Panel;
  onPanelChange: (panel: Panel) => void;
};

/**
 * Действия и ленты урока в рабочей сборке — по логике интерфейса бэкенда (SCHEDULE-11…16): перенос — предложением
 * ученику, правка содержания урока или шаблона серии, отмена будущих дат серии, удаление; ниже — предложения
 * переноса, предупреждения о неявке и история урока.
 */
export function LessonPanels({
  lesson,
  timeZone,
  onChanged,
  onReload,
  onClose,
  upcoming,
  panel,
  onPanelChange: setPanel,
}: Props) {
  const { notify } = useNotifier();
  const [requests, setRequests] = useState<RescheduleRequest[]>([]);
  const [history, setHistory] = useState<LessonChange[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  const [loadError, setLoadError] = useState("");
  const load = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    let alive = true;
    void Promise.all([
      lessonRequestsApi.requests("teacher", lesson.id),
      lessonsApi.history(lesson.id),
    ]).then(
      ([nextRequests, nextHistory]) => {
        if (!alive) return;
        setRequests(nextRequests);
        setHistory(nextHistory);
        setLoadError("");
      },
      (error) => {
        if (!alive) return;
        setRequests([]);
        setHistory([]);
        setLoadError(describeError(error));
      },
    );
    return () => {
      alive = false;
    };
  }, [lesson.id, lesson.seriesId, lesson.version, reloadKey]);

  const fail = (error: unknown) => {
    const code = lessonsErrorCode(error);
    notify(describeError(error));
    if (code === "versionConflict" || code === "stateConflict" || code === "precondition")
      onReload();
  };

  const actions: { id: Exclude<Panel, null>; label: string; show: boolean }[] = [
    { id: "move", label: text.move.open, show: upcoming && lesson.status === "scheduled" },
    { id: "edit", label: text.edit.open, show: true },
    { id: "series", label: "Управление серией", show: Boolean(lesson.seriesId) },
    { id: "delete", label: text.remove.open, show: true },
  ];

  return (
    <>
      <div
        className="flex flex-wrap gap-1.5 px-4 pt-4"
        role="group"
        aria-label={cabinet.teacher.schedule.live.sheet.status}
      >
        {actions
          .filter((action) => action.show)
          .map((action) => (
            <button
              key={action.id}
              type="button"
              aria-expanded={panel === action.id}
              onClick={() => setPanel(panel === action.id ? null : action.id)}
              className={cx(
                "h-8 rounded-full border px-3 text-sm font-bold [font-family:inherit] transition-colors",
                panel === action.id
                  ? "border-primary bg-accent text-accent-foreground"
                  : "border-border bg-card text-foreground hover:bg-secondary",
                action.id === "delete" && panel !== action.id && "text-destructive",
              )}
            >
              {action.label}
            </button>
          ))}
      </div>

      {panel === "move" && (
        <MovePanel
          key={lesson.version}
          lesson={lesson}
          timeZone={timeZone}
          onSent={(changed) => {
            notify(lessonWarning(changed) ?? "Новое время сохранено.");
            onChanged(changed);
            onReload();
            setPanel(null);
            void load();
          }}
          onError={fail}
        />
      )}
      {panel === "edit" && (
        <EditPanel
          key={lesson.version}
          lesson={lesson}
          onSaved={(changed, many) => {
            notify(text.edit.saved);
            setPanel(null);
            onChanged(changed);
            if (many) onReload();
          }}
          onError={fail}
        />
      )}
      {panel === "series" && lesson.seriesId && (
        <div className="px-4 pt-4">
          <SeriesOperations
            seriesId={lesson.seriesId}
            timeZone={timeZone}
            onDone={() => {
              onReload();
            }}
          />
        </div>
      )}
      {panel === "delete" && (
        <div className="grid gap-3 px-4 pt-4">
          <p className="m-0 text-sm font-semibold text-muted-foreground">{text.remove.warn}</p>
          <Button
            variant="primary"
            className="bg-destructive hover:bg-destructive/90"
            onClick={() =>
              void lessonsApi.remove(lesson).then(() => {
                notify(text.remove.done);
                onReload();
                onClose();
              }, fail)
            }
          >
            {text.remove.confirm}
          </Button>
        </div>
      )}

      {loadError ? (
        <Section title="История и запросы">
          <p role="alert">{loadError}</p>
          <Button onClick={load}>Повторить загрузку</Button>
        </Section>
      ) : (
        <>
          <RequestsList
            cabinet="teacher"
            items={requests}
            lesson={lesson}
            timeZone={timeZone}
            onDone={() => {
              void load();
              onReload();
            }}
          />
          <HistoryList
            items={history.map((item) => ({
              event: item.event,
              occurredAt: item.occurredAt,
              detail: changeDetail(item, timeZone),
            }))}
            timeZone={timeZone}
          />
        </>
      )}
    </>
  );
}

function MovePanel({
  lesson,
  timeZone,
  onSent,
  onError,
}: {
  lesson: LiveLesson;
  timeZone: string;
  onSent: (changed: LiveLesson) => void;
  onError: (error: unknown) => void;
}) {
  const start = zonedParts(lesson.startsAt, timeZone);
  const [date, setDate] = useState(start.date);
  const [time, setTime] = useState(start.time);
  const [duration, setDuration] = useState(lesson.durationMinutes);
  const [busy, setBusy] = useState(false);
  const validDuration =
    Number.isInteger(duration) && duration >= MIN_LIVE_DURATION && duration <= MAX_LIVE_DURATION;

  const send = async () => {
    if (busy || !date || !time || !validDuration) return;
    setBusy(true);
    try {
      const start = zonedToUtc(date, time, timeZone);
      const local = zonedParts(start, timeZone);
      if (local.date !== date || local.time !== time)
        throw new Error("Такого местного времени нет.");
      onSent(await lessonsApi.reschedule(lesson, start, duration));
    } catch (error) {
      onError(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-3 px-4 pt-4">
      <p className="m-0 rounded-xl bg-accent px-3 py-2 text-sm font-semibold text-accent-foreground">
        Время и длительность изменятся после сохранения. Серии редактируются отдельно.
      </p>
      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-[minmax(0,1fr)_auto_auto]">
        <Field label={text.move.date}>
          <input
            type="date"
            className={fieldClass}
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </Field>
        <Field label={text.move.time}>
          <input
            type="time"
            className={fieldClass}
            value={time}
            onChange={(event) => setTime(event.target.value)}
          />
        </Field>
        <Field label={text.move.duration}>
          <input
            type="number"
            min={MIN_LIVE_DURATION}
            max={MAX_LIVE_DURATION}
            step={1}
            className={cx(fieldClass, "w-24")}
            value={duration}
            onChange={(event) => setDuration(Number(event.target.value))}
          />
        </Field>
      </div>
      <Button
        variant="primary"
        disabled={busy || !date || !time || !validDuration}
        onClick={() => void send()}
      >
        Сохранить новое время
      </Button>
    </div>
  );
}

function EditPanel({
  lesson,
  onSaved,
  onError,
}: {
  lesson: LiveLesson;
  onSaved: (lesson: LiveLesson, many: boolean) => void;
  onError: (error: unknown) => void;
}) {
  const [draft, setDraft] = useState<LessonContent>({
    title: lesson.title,
    description: lesson.description,
    preparation: lesson.preparation,
    privateNote: lesson.privateNote,
  });
  const [busy, setBusy] = useState(false);

  const changes = (): Partial<LessonContent> => {
    const result: Partial<LessonContent> = {};
    const norm = (value: string | null) => (value?.trim() ? value.trim() : null);
    if (draft.title.trim() !== lesson.title) result.title = draft.title.trim();
    if (norm(draft.privateNote) !== lesson.privateNote)
      result.privateNote = norm(draft.privateNote);
    return result;
  };

  const save = async () => {
    const diff = changes();
    if (busy || !draft.title.trim() || Object.keys(diff).length === 0) return;
    setBusy(true);
    try {
      onSaved(await lessonsApi.update(lesson, diff), false);
    } catch (error) {
      onError(error);
    } finally {
      setBusy(false);
    }
  };

  const set = (key: keyof LessonContent) => (event: { target: { value: string } }) =>
    setDraft({ ...draft, [key]: event.target.value });

  return (
    <div className="grid gap-3 px-4 pt-4">
      <Field label={text.edit.title}>
        <input
          className={fieldClass}
          value={draft.title}
          maxLength={200}
          onChange={set("title")}
          aria-invalid={!draft.title.trim()}
        />
      </Field>
      {!draft.title.trim() && (
        <span className="text-sm font-semibold text-destructive">{text.edit.empty}</span>
      )}
      <Field label={text.edit.note} hint={text.edit.noteHint}>
        <textarea
          rows={2}
          className={cx(fieldClass, "resize-y")}
          value={draft.privateNote ?? ""}
          onChange={set("privateNote")}
        />
      </Field>

      <Button
        variant="primary"
        disabled={busy || !draft.title.trim() || Object.keys(changes()).length === 0}
        onClick={() => void save()}
      >
        {text.edit.save}
      </Button>
    </div>
  );
}
