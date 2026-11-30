import { useEffect, useState } from "react";
import {
  participantSchedule as api,
  type OwnLesson,
  type OwnSeries,
  type ChangeRequest,
  type ChangeKind,
} from "../../cabinet/api/participantSchedule";
import type { CabinetRole } from "../../cabinet/api/students";
import { describeError } from "../../shared/api/client";
import { Button } from "../../cabinet/ui/Button";
import {
  canWithdraw,
  confirmationLabels,
  displayTime,
  editableLesson,
  localInstant,
  requestLabels,
} from "./model";

export function LessonActions({
  role,
  lesson,
  zone,
  accountId,
  onChanged,
}: {
  role: CabinetRole;
  lesson: OwnLesson;
  zone: string;
  accountId: string | null;
  onChanged: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [changes, setChanges] = useState<ChangeRequest[] | null>(null);
  const [series, setSeries] = useState<OwnSeries | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [kind, setKind] = useState<ChangeKind>("cancel");
  const [reason, setReason] = useState("");
  const [start, setStart] = useState("");
  const [now] = useState(() => Date.now());
  const [attempt, setAttempt] = useState(0);
  const { card_id, id, series_id, version } = lesson;
  useEffect(() => {
    if (!expanded) return;
    let active = true;
    api.changes(role, lesson).then(
      (value) => {
        if (active) setChanges(value);
      },
      (caught) => {
        if (active) setError(describeError(caught));
      },
    );
    if (series_id)
      api.series(role, card_id, series_id).then(
        (value) => {
          if (active) setSeries(value);
        },
        (caught) => {
          if (active) setError(describeError(caught));
        },
      );
    return () => {
      active = false;
    };
    // Only reload when identity/version or retry changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, card_id, id, series_id, version, expanded, attempt]);
  const run = async (action: () => Promise<unknown>, success: string) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
      setMessage(success);
      setAttempt((n) => n + 1);
      onChanged();
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setBusy(false);
    }
  };
  const send = () => {
    try {
      const proposed = kind === "reschedule" && start ? localInstant(start, zone) : null;
      if (proposed && Date.parse(proposed) <= Date.now())
        throw new Error("Предложите будущее время.");
      void run(
        () => api.change(role, lesson, kind, reason.trim() || null, proposed),
        "Запрос отправлен преподавателю.",
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Проверьте время.");
    }
  };
  const editable = editableLesson(lesson, now);
  return (
    <div className="grid gap-2">
      <p className="text-sm">
        {confirmationLabels[lesson.confirmation.state]}
        {lesson.confirmation.deadline && " · до " + displayTime(lesson.confirmation.deadline, zone)}
      </p>
      {lesson.can_reply && (
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={busy}
            onClick={() =>
              void run(() => api.reply(role, lesson, "accepted"), "Участие подтверждено.")
            }
          >
            Подтвердить
          </Button>
          <Button
            disabled={busy}
            onClick={() => void run(() => api.reply(role, lesson, "declined"), "Отказ отправлен.")}
          >
            Отказаться
          </Button>
        </div>
      )}
      <div>
        <Button
          disabled={busy}
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
        >
          {expanded ? "Скрыть запросы и серию" : "Запросы и серия"}
        </Button>
      </div>
      {expanded && (
        <div className="grid gap-3 rounded-xl border p-3">
          {series && (
            <div className="grid gap-2">
              <b>Повторяющиеся занятия</b>
              {series.segments.map((segment) => (
                <p key={segment.id}>
                  {segment.title || "Серия"} · {confirmationLabels[segment.confirmation.state]}
                </p>
              ))}
              {series.can_reply && !series.deleted && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () => api.replySeries(role, card_id, series, "accepted"),
                        "Серия подтверждена.",
                      )
                    }
                  >
                    Подтвердить серию
                  </Button>
                  <Button
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () => api.replySeries(role, card_id, series, "declined"),
                        "Отказ от серии отправлен.",
                      )
                    }
                  >
                    Отказаться от серии
                  </Button>
                </div>
              )}
            </div>
          )}
          <b>Запросы изменения</b>
          {!changes && !error && <p role="status">Загружаем запросы…</p>}
          {changes?.length === 0 && <p>Запросов нет.</p>}
          {changes?.map((change) => (
            <div key={change.id} className="grid gap-1 border-b pb-2">
              <span>
                {change.kind === "cancel" ? "Отмена" : "Перенос"} · {requestLabels[change.state]}
              </span>
              {change.reason && <p className="whitespace-pre-wrap">{change.reason}</p>}
              {change.proposed_start && <p>{displayTime(change.proposed_start, zone)}</p>}
              {canWithdraw(lesson, change, accountId, now) && (
                <div>
                  <Button
                    disabled={busy}
                    onClick={() =>
                      void run(() => api.withdrawChange(role, lesson, change.id), "Запрос отозван.")
                    }
                  >
                    Отозвать запрос
                  </Button>
                </div>
              )}
            </div>
          ))}
          {editable && changes && !changes.some((change) => change.state === "pending") && (
            <fieldset disabled={busy} className="grid gap-2">
              <legend className="font-bold">Новый запрос</legend>
              <p className="text-sm text-muted-foreground">
                Запрос может отправить только ответственный за расписание. Решение принимает
                преподаватель.
              </p>
              <label className="grid gap-1">
                Действие
                <select
                  aria-label="Действие"
                  className="rounded-md border bg-card p-2"
                  value={kind}
                  onChange={(event) => setKind(event.target.value as ChangeKind)}
                >
                  <option value="cancel">Попросить отменить</option>
                  {!lesson.group && <option value="reschedule">Попросить перенести</option>}
                </select>
              </label>
              {kind === "reschedule" && (
                <label className="grid gap-1">
                  Предлагаемое время (необязательно), {zone}
                  <input
                    className="min-w-0 rounded-md border bg-card p-2"
                    type="datetime-local"
                    value={start}
                    onChange={(event) => setStart(event.target.value)}
                  />
                </label>
              )}
              <label className="grid gap-1">
                Причина (необязательно)
                <textarea
                  className="rounded-md border bg-card p-2"
                  maxLength={1000}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </label>
              <div>
                <Button disabled={busy} onClick={send}>
                  Отправить запрос
                </Button>
              </div>
            </fieldset>
          )}
        </div>
      )}
      {message && <p role="status">{message}</p>}
      {error && (
        <div role="alert">
          <p>{error}</p>
          <Button
            disabled={busy}
            onClick={() => {
              setError("");
              setAttempt((n) => n + 1);
              onChanged();
            }}
          >
            Обновить данные
          </Button>
        </div>
      )}
    </div>
  );
}
