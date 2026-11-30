import { useCallback, useEffect, useRef, useState } from "react";
import {
  seriesOperationsApi,
  changeRecurrence,
  segmentAt,
  needsConsent,
  type SeriesOperation,
  type SeriesCommand,
  type Frequency,
} from "../../../api/seriesOperations";
import { describeError } from "../../../../shared/api/client";
import { zonedParts, zonedToUtc } from "../../../model/zoned";
import { Button } from "../../../ui/Button";

const field = "grid gap-1 text-xs font-bold text-muted-foreground";
const input = "w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground";
const frequencies: Record<Frequency, string> = {
  daily: "Дни",
  weekly: "Недели",
  monthly: "Месяцы",
};
const operationLabels = {
  update: "Изменить будущие повторения",
  delete: "Прекратить серию",
  pause: "Приостановить серию",
};
type Preview = { command: SeriesCommand; result: SeriesOperation };
const localDateTime = (iso: string, zone: string) => {
  const p = zonedParts(iso, zone);
  return `${p.date}T${p.time}`;
};
function instant(value: string, zone: string): string {
  const [date, time] = value.split("T");
  if (!date || !time) throw new Error("Укажите дату и время.");
  const iso = zonedToUtc(date, time, zone);
  if (localDateTime(iso, zone) !== value)
    throw new Error("Такого локального времени нет. Выберите другое время.");
  return iso;
}

function RuleForm({
  series,
  timeZone,
  disabled,
  onPreview,
}: {
  series: SeriesOperation;
  timeZone: string;
  disabled: boolean;
  onPreview: (command: SeriesCommand) => void;
}) {
  const [effective, setEffective] = useState("");
  const [frequency, setFrequency] = useState<Frequency | "">("");
  const [interval, setInterval] = useState("");
  const [error, setError] = useState("");
  const base = segmentAt(
    series,
    effective
      ? (() => {
          try {
            return instant(effective, timeZone);
          } catch {
            return new Date().toISOString();
          }
        })()
      : new Date().toISOString(),
  );
  if (!base) return null;
  const rule = base.recurrence;
  const selectedFrequency = frequency || rule.frequency;
  const selectedInterval = interval || String(rule.interval);
  return (
    <form
      className="grid gap-2 rounded-xl border p-3"
      onSubmit={(event) => {
        event.preventDefault();
        setError("");
        try {
          const n = Number(selectedInterval);
          if (!Number.isInteger(n) || n < 1)
            throw new Error("Интервал должен быть целым положительным числом.");
          const cutoff = effective ? instant(effective, timeZone) : undefined;
          if (cutoff && Date.parse(cutoff) <= Date.now())
            throw new Error("Выберите будущий момент.");
          onPreview({
            kind: "update",
            input: {
              expected_version: series.version,
              ...(cutoff ? { effective_at: cutoff } : {}),
              recurrence: changeRecurrence(rule, selectedFrequency, n),
            },
          });
        } catch (reason) {
          setError(reason instanceof Error ? reason.message : "Проверьте параметры.");
        }
      }}
    >
      <label className={field}>
        С какого момента (пусто — сейчас)
        <input
          type="datetime-local"
          className={input}
          value={effective}
          onChange={(e) => {
            setEffective(e.target.value);
            setFrequency("");
            setInterval("");
          }}
          disabled={disabled}
        />
      </label>
      <label className={field}>
        Период
        <select
          className={input}
          value={selectedFrequency}
          onChange={(e) => setFrequency(e.target.value as Frequency)}
          disabled={disabled}
        >
          {Object.entries(frequencies).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className={field}>
        Каждые
        <input
          className={input}
          type="number"
          min={1}
          step={1}
          value={selectedInterval}
          onChange={(e) => setInterval(e.target.value)}
          disabled={disabled}
        />
      </label>
      <p className="m-0 text-xs text-muted-foreground">
        Исходная дата, часовой пояс, предел повторений и шаблон сохраняются. При смене недельного
        периода на другой специальные дни недели больше не применяются. Исключения сохраняются.
      </p>
      {error && (
        <p role="alert" className="m-0 text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={disabled}>
        Рассчитать последствия
      </Button>
    </form>
  );
}

function PauseForm({
  series,
  timeZone,
  disabled,
  onPreview,
}: {
  series: SeriesOperation;
  timeZone: string;
  disabled: boolean;
  onPreview: (command: SeriesCommand) => void;
}) {
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [error, setError] = useState("");
  return (
    <form
      className="grid gap-2 rounded-xl border p-3"
      onSubmit={(e) => {
        e.preventDefault();
        setError("");
        try {
          const starts_at = instant(start, timeZone);
          const ends_at = end ? instant(end, timeZone) : null;
          if (
            Date.parse(starts_at) <= Date.now() ||
            (ends_at && Date.parse(ends_at) <= Date.parse(starts_at))
          )
            throw new Error("Начало должно быть в будущем, окончание — позже начала.");
          onPreview({
            kind: "pause",
            input: { expected_version: series.version, starts_at, ends_at },
          });
        } catch (reason) {
          setError(reason instanceof Error ? reason.message : "Проверьте период.");
        }
      }}
    >
      <label className={field}>
        Начало паузы
        <input
          className={input}
          type="datetime-local"
          required
          value={start}
          onChange={(e) => setStart(e.target.value)}
          disabled={disabled}
        />
      </label>
      <label className={field}>
        Конец паузы (необязательно)
        <input
          className={input}
          type="datetime-local"
          value={end}
          onChange={(e) => setEnd(e.target.value)}
          disabled={disabled}
        />
      </label>
      {error && (
        <p role="alert" className="m-0 text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={disabled || !start}>
        Рассчитать последствия
      </Button>
    </form>
  );
}

export function SeriesOperations({
  seriesId,
  timeZone,
  onDone,
}: {
  seriesId: string;
  timeZone: string;
  onDone: () => void;
}) {
  return <SeriesEditor key={seriesId} seriesId={seriesId} timeZone={timeZone} onDone={onDone} />;
}

function SeriesEditor({
  seriesId,
  timeZone,
  onDone,
}: {
  seriesId: string;
  timeZone: string;
  onDone: () => void;
}) {
  const [series, setSeries] = useState<SeriesOperation | null>(null);
  const [observedAt, setObservedAt] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [mode, setMode] = useState<"update" | "pause" | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [consent, setConsent] = useState(false);
  const [resumeId, setResumeId] = useState<string | null>(null);
  const lock = useRef(false);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setPreview(null);
    setMode(null);
    setResumeId(null);
    try {
      setSeries(await seriesOperationsApi.get(seriesId));
      setObservedAt(Date.now());
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      setLoading(false);
    }
  }, [seriesId]);
  useEffect(() => {
    // Загрузка внешнего состояния.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);
  const run = async (operation: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await operation();
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const prepare = (command: SeriesCommand) =>
    void run(async () => {
      setPreview(null);
      setConsent(false);
      setResumeId(null);
      const result = await seriesOperationsApi.execute(seriesId, command, true);
      setPreview({ command, result });
    });
  const applied = (result: SeriesOperation) => {
    setSeries(result);
    setObservedAt(Date.now());
    setPreview(null);
    setMode(null);
    setResumeId(null);
    setNotice("Изменения серии сохранены.");
    onDone();
  };
  const confirm = () => {
    if (!preview || (needsConsent(preview.result.impact) && !consent)) return;
    void run(async () => {
      const command = preview.command;
      const result = await seriesOperationsApi.execute(seriesId, command, false, consent);
      applied(result);
    });
  };
  const disabled = busy || loading || !!preview || !!resumeId;
  const rule = series
    ? segmentAt(series, new Date(observedAt).toISOString())?.recurrence
    : undefined;
  return (
    <section className="grid gap-3 px-4 pt-5" aria-label="Управление серией">
      <h3 className="m-0 text-xs font-bold tracking-wide text-muted-foreground uppercase">
        Регулярное расписание
      </h3>
      {loading ? (
        <p role="status" className="text-sm text-muted-foreground">
          Загружаем серию…
        </p>
      ) : (
        series && (
          <>
            {rule && (
              <p className="m-0 text-sm">
                Период: {frequencies[rule.frequency].toLowerCase()}, интервал {rule.interval}. Время{" "}
                {rule.starts_at.slice(0, 5)} · {rule.timezone}.{" "}
                {rule.count
                  ? `Повторений: ${rule.count}.`
                  : rule.until
                    ? `До ${rule.until}.`
                    : "Без даты окончания."}
              </p>
            )}
            {series.deleted ? (
              <p className="text-sm">Серия прекращена. История занятий сохранена.</p>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    disabled={disabled}
                    onClick={() => setMode(mode === "update" ? null : "update")}
                  >
                    Изменить повторения
                  </Button>
                  <Button
                    size="sm"
                    disabled={disabled}
                    onClick={() => setMode(mode === "pause" ? null : "pause")}
                  >
                    Пауза
                  </Button>
                  <Button
                    size="sm"
                    disabled={disabled}
                    onClick={() => prepare({ kind: "delete", version: series.version })}
                  >
                    Прекратить серию
                  </Button>
                </div>
                {mode === "update" && (
                  <RuleForm
                    key={series.version}
                    series={series}
                    timeZone={timeZone}
                    disabled={disabled}
                    onPreview={prepare}
                  />
                )}
                {mode === "pause" && (
                  <PauseForm
                    key={series.version}
                    series={series}
                    timeZone={timeZone}
                    disabled={disabled}
                    onPreview={prepare}
                  />
                )}
                {series.pauses.length > 0 && (
                  <div className="grid gap-2">
                    <h4 className="m-0 text-sm font-bold">Паузы</h4>
                    {series.pauses.map((pause) => (
                      <div key={pause.id} className="grid gap-2 rounded-xl border p-3">
                        <span className="text-sm">
                          {localDateTime(pause.starts_at, timeZone).replace("T", " ")} —{" "}
                          {pause.ends_at
                            ? localDateTime(pause.ends_at, timeZone).replace("T", " ")
                            : "без окончания"}
                        </span>
                        {(!pause.ends_at || Date.parse(pause.ends_at) > observedAt) && (
                          <Button
                            size="sm"
                            disabled={disabled}
                            onClick={() => setResumeId(pause.id)}
                          >
                            Возобновить
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
            {resumeId && (
              <div className="grid gap-2 rounded-xl border p-3">
                <p className="m-0 text-sm">
                  Возобновить серию? Будущие занятия, скрытые этой паузой, могут восстановиться.
                  Прошедшие занятия не изменятся.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={busy}
                    onClick={() =>
                      void run(async () =>
                        applied(
                          await seriesOperationsApi.resume(seriesId, resumeId, series.version),
                        ),
                      )
                    }
                  >
                    Подтвердить возобновление
                  </Button>
                  <Button size="sm" disabled={busy} onClick={() => setResumeId(null)}>
                    Отмена
                  </Button>
                </div>
              </div>
            )}
          </>
        )
      )}
      {preview && (
        <div className="grid gap-2 rounded-xl border p-3" aria-label="Последствия операции">
          <h4 className="m-0 text-sm font-extrabold">{operationLabels[preview.command.kind]}</h4>
          <p className="m-0 text-sm">
            Затронуто подготовленных занятий: {preview.result.impact.affected.length}.
            Подтверждённых: {preview.result.impact.confirmed.length}. Исключений:{" "}
            {preview.result.impact.exceptions.length}.
          </p>
          <p className="m-0 text-xs text-muted-foreground">
            {preview.command.kind === "update"
              ? "Исключения не перезаписываются."
              : preview.command.kind === "pause"
                ? "Пауза временно скрывает занятия, включая исключения."
                : "Прекращение отменяет будущие занятия, включая исключения. История сохраняется."}{" "}
            Расчёт охватывает подготовленные занятия, а не все будущие повторения.
          </p>
          {needsConsent(preview.result.impact) && (
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={consent}
                disabled={busy}
                onChange={(e) => setConsent(e.target.checked)}
              />
              Подтверждаю изменение согласованного расписания
              {preview.result.impact.confirmed_schedule ? " (серия согласована)" : ""}.
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="primary"
              disabled={busy || (needsConsent(preview.result.impact) && !consent)}
              onClick={confirm}
            >
              Подтвердить операцию
            </Button>
            <Button
              size="sm"
              disabled={busy}
              onClick={() => {
                setPreview(null);
                setConsent(false);
              }}
            >
              Отмена
            </Button>
          </div>
        </div>
      )}
      {series?.conflicts.length ? (
        <div role="status" className="grid gap-1 rounded-xl border p-3 text-sm">
          <strong>Конфликты повторений</strong>
          {series.conflicts.map((conflict, index) => (
            <span key={index}>
              {conflict.local_date} {conflict.local_time} — {conflict.code}
            </span>
          ))}
        </div>
      ) : null}
      {notice && (
        <p role="status" className="m-0 text-sm">
          {notice}
        </p>
      )}
      {error && (
        <div className="grid gap-2">
          <p role="alert" className="m-0 text-sm text-destructive">
            {error}
          </p>
          <Button size="sm" disabled={busy || loading} onClick={() => void load()}>
            Обновить серию
          </Button>
        </div>
      )}
    </section>
  );
}
