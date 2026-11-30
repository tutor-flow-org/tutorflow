import { useEffect, useState, type FormEvent } from "react";
import {
  teacherAvailability as api,
  publicationInput,
  type Publication,
  type PublicationInput,
  type Booking,
} from "../../../api/teacherAvailability";
import { studentsApi, type TeacherCard } from "../../../api/students";
import { groupsApi, rubPrice, type Group } from "../../../api/groups";
import { describeError } from "../../../../shared/api/client";
import { zonedParts, zonedToUtc } from "../../../model/zoned";
import { Button } from "../../../ui/Button";

const field = "min-w-0 w-full rounded-lg border bg-card px-3 py-2";
const section = "grid gap-3 rounded-2xl border bg-card p-4";
const labels: Record<Booking["state"], string> = {
  pending: "Ожидает решения",
  accepted: "Подтверждена",
  rejected: "Отклонена",
  withdrawn: "Отозвана",
  expired: "Истекла",
  invalidated: "Недействительна",
};
const toggle = (ids: string[], id: string) =>
  ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id];
function display(value: string, zone: string) {
  return new Date(value).toLocaleString("ru-RU", {
    timeZone: zone,
    dateStyle: "short",
    timeStyle: "short",
  });
}
export function availabilityInstant(value: string, zone: string) {
  const [date, time] = value.split("T");
  if (!date || !time) throw new Error("Укажите дату и время.");
  const utc = zonedToUtc(date, time, zone);
  const parts = zonedParts(utc, zone);
  if (`${parts.date}T${parts.time}` !== value)
    throw new Error("Укажите существующее местное время.");
  return utc;
}
function blank(zone: string): PublicationInput {
  return {
    timezone: zone,
    windows: [],
    duration_minutes: 60,
    step_minutes: 60,
    break_minutes: 0,
    price: { amount: "0.00", currency: "RUB" },
    mode: "approval",
    audience: { all_connected: true, card_ids: [], group_ids: [] },
  };
}
function Editor({
  initial,
  timezone,
  cards,
  groups,
  busy,
  onSave,
  onClose,
}: {
  initial: Publication | null;
  timezone: string;
  cards: TeacherCard[];
  groups: Group[];
  busy: boolean;
  onSave: (input: PublicationInput) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(() => (initial ? publicationInput(initial) : blank(timezone)));
  const [price, setPrice] = useState(draft.price.amount);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [error, setError] = useState("");
  const [weekly, setWeekly] = useState(false);
  const [count, setCount] = useState(4);
  const update = (patch: Partial<PublicationInput>) =>
    setDraft((value) => ({ ...value, ...patch }));
  const addWindow = () => {
    setError("");
    try {
      const starts_at = availabilityInstant(start, draft.timezone),
        ends_at = availabilityInstant(end, draft.timezone);
      if (Date.parse(ends_at) <= Date.parse(starts_at))
        throw new Error("Конец должен быть позже начала.");
      update({
        windows: [
          ...draft.windows,
          {
            starts_at,
            ends_at,
            recurrence: weekly
              ? {
                  frequency: "weekly",
                  interval: 1,
                  timezone: draft.timezone,
                  weekly_slots: [],
                  until: null,
                  count,
                  ambiguous_time: null,
                  nonexistent_time: null,
                }
              : null,
          },
        ],
      });
      setStart("");
      setEnd("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Проверьте время.");
    }
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError("");
    const amount = rubPrice(price);
    if (
      !amount ||
      !draft.windows.length ||
      (!draft.audience.all_connected &&
        !draft.audience.card_ids.length &&
        !draft.audience.group_ids.length)
    ) {
      setError("Укажите цену, интервалы и аудиторию.");
      return;
    }
    if (
      ![draft.duration_minutes, draft.step_minutes, draft.break_minutes].every(Number.isInteger) ||
      draft.duration_minutes < 1 ||
      draft.step_minutes < 1 ||
      draft.break_minutes < 0
    ) {
      setError("Проверьте длительность, шаг и перерыв.");
      return;
    }
    onSave({ ...draft, price: amount });
  };
  return (
    <form className={section} onSubmit={submit} aria-label="Публикация времени">
      <h3 className="font-bold">
        {initial ? "Изменить публикацию" : "Опубликовать свободное время"}
      </h3>
      <fieldset disabled={busy} className="grid gap-3">
        <p>Часовой пояс: {draft.timezone}</p>
        {draft.windows.map((window, index) => (
          <div key={index} className="flex flex-wrap items-center gap-2">
            <span>
              {display(window.starts_at, draft.timezone)} —{" "}
              {display(window.ends_at, draft.timezone)}
              {window.recurrence && " · повторяется"}
            </span>
            <Button
              type="button"
              onClick={() => update({ windows: draft.windows.filter((_, i) => i !== index) })}
            >
              Убрать интервал
            </Button>
          </div>
        ))}
        <label className="grid gap-1">
          Начало
          <input
            className={field}
            type="datetime-local"
            value={start}
            onChange={(event) => setStart(event.target.value)}
          />
        </label>
        <label className="grid gap-1">
          Конец
          <input
            className={field}
            type="datetime-local"
            value={end}
            onChange={(event) => setEnd(event.target.value)}
          />
        </label>
        <label className="flex gap-2">
          <input
            type="checkbox"
            checked={weekly}
            onChange={(event) => setWeekly(event.target.checked)}
          />
          Повторять еженедельно
        </label>
        {weekly && (
          <label className="grid gap-1">
            Количество повторений
            <input
              className={field}
              type="number"
              min={1}
              value={count}
              onChange={(event) => setCount(Number(event.target.value))}
            />
          </label>
        )}
        <div>
          <Button
            type="button"
            disabled={!start || !end || (weekly && (!Number.isInteger(count) || count < 1))}
            onClick={addWindow}
          >
            Добавить интервал
          </Button>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          <label className="grid gap-1">
            Длительность, мин
            <input
              className={field}
              type="number"
              min={1}
              required
              value={draft.duration_minutes}
              onChange={(event) => update({ duration_minutes: Number(event.target.value) })}
            />
          </label>
          <label className="grid gap-1">
            Шаг, мин
            <input
              className={field}
              type="number"
              min={1}
              required
              value={draft.step_minutes}
              onChange={(event) => update({ step_minutes: Number(event.target.value) })}
            />
          </label>
          <label className="grid gap-1">
            Перерыв, мин
            <input
              className={field}
              type="number"
              min={0}
              required
              value={draft.break_minutes}
              onChange={(event) => update({ break_minutes: Number(event.target.value) })}
            />
          </label>
        </div>
        <label className="grid gap-1">
          Цена, ₽
          <input
            className={field}
            inputMode="decimal"
            required
            value={price}
            onChange={(event) => setPrice(event.target.value)}
          />
        </label>
        <label className="grid gap-1">
          Режим записи
          <select
            className={field}
            value={draft.mode}
            onChange={(event) =>
              update({ mode: event.target.value === "instant" ? "instant" : "approval" })
            }
          >
            <option value="approval">С согласованием</option>
            <option value="instant">Сразу</option>
          </select>
        </label>
        <fieldset className="grid gap-2">
          <legend className="font-bold">Кому доступно</legend>
          <label className="flex gap-2">
            <input
              type="checkbox"
              checked={draft.audience.all_connected}
              onChange={(event) =>
                update({ audience: { ...draft.audience, all_connected: event.target.checked } })
              }
            />
            Все подключённые ученики
          </label>
          {!draft.audience.all_connected && (
            <>
              {cards
                .filter(
                  (card) => card.status === "active" || draft.audience.card_ids.includes(card.id),
                )
                .map((card) => (
                  <label key={card.id} className="flex gap-2">
                    <input
                      type="checkbox"
                      checked={draft.audience.card_ids.includes(card.id)}
                      onChange={() =>
                        update({
                          audience: {
                            ...draft.audience,
                            card_ids: toggle(draft.audience.card_ids, card.id),
                          },
                        })
                      }
                    />
                    {card.name}
                  </label>
                ))}
              {groups
                .filter((group) => !group.archived || draft.audience.group_ids.includes(group.id))
                .map((group) => (
                  <label key={group.id} className="flex gap-2">
                    <input
                      type="checkbox"
                      checked={draft.audience.group_ids.includes(group.id)}
                      onChange={() =>
                        update({
                          audience: {
                            ...draft.audience,
                            group_ids: toggle(draft.audience.group_ids, group.id),
                          },
                        })
                      }
                    />
                    Группа: {group.name}
                  </label>
                ))}
            </>
          )}
        </fieldset>
        {error && <p role="alert">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="primary">
            Сохранить публикацию
          </Button>
          <Button type="button" onClick={onClose}>
            Закрыть
          </Button>
        </div>
      </fieldset>
    </form>
  );
}

export function TeacherAvailability({
  timezone,
  onChanged,
}: {
  timezone: string;
  onChanged?: () => void;
}) {
  const [data, setData] = useState<{
    publications: Publication[];
    bookings: Booking[];
    cards: TeacherCard[];
    groups: Group[];
  } | null>(null);
  const [editor, setEditor] = useState<Publication | "new" | null>(null);
  const [remove, setRemove] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    Promise.all([api.list(), api.bookings(), studentsApi.cards(), groupsApi.list()]).then(
      ([publications, bookings, cards, groups]) => {
        if (active) setData({ publications, bookings, cards, groups });
      },
      (caught) => {
        if (active) setError(describeError(caught));
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);
  const run = async (operation: () => Promise<unknown>, success: string) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await operation();
      setMessage(success);
      setEditor(null);
      setRemove(null);
      setAttempt((value) => value + 1);
      onChanged?.();
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="grid gap-3" aria-label="Свободное время и запись">
      <h2 className="text-xl font-bold">Свободное время и запись</h2>
      {!data && !error && <p role="status">Загружаем публикации и записи…</p>}
      {error && (
        <div role="alert">
          <p>{error}</p>
          <Button
            disabled={busy}
            onClick={() => {
              setError("");
              setEditor(null);
              setAttempt((value) => value + 1);
            }}
          >
            Обновить данные
          </Button>
        </div>
      )}
      {message && <p role="status">{message}</p>}
      {data && (
        <>
          <div>
            <Button variant="primary" disabled={busy} onClick={() => setEditor("new")}>
              Опубликовать время
            </Button>
          </div>
          {editor && (
            <Editor
              key={editor === "new" ? "new" : editor.id}
              initial={editor === "new" ? null : editor}
              timezone={timezone}
              cards={data.cards}
              groups={data.groups}
              busy={busy}
              onClose={() => setEditor(null)}
              onSave={(input) =>
                void run(
                  () => (editor === "new" ? api.create(input) : api.update(editor, input)),
                  "Публикация сохранена.",
                )
              }
            />
          )}
          <h3 className="font-bold">Публикации</h3>
          {!data.publications.length && <p>Публикаций нет.</p>}
          {data.publications.map((item) => (
            <article className={section} key={item.id}>
              <b>
                {item.active ? "Активная публикация" : "Закрытая публикация"}
                {item.lesson_id && " · Варианты переноса"}
              </b>
              {item.windows.map((window, index) => (
                <p key={index}>
                  {display(window.starts_at, item.timezone)} —{" "}
                  {display(window.ends_at, item.timezone)}
                  {window.recurrence && " · повторяется"}
                </p>
              ))}
              <p>
                {item.duration_minutes} мин · шаг {item.step_minutes} мин · перерыв{" "}
                {item.break_minutes} мин · {item.price.amount} ₽ ·{" "}
                {item.mode === "instant" ? "Сразу" : "С согласованием"}
              </p>
              <p>
                {item.audience.all_connected
                  ? "Все подключённые ученики"
                  : [
                      ...item.audience.card_ids.map(
                        (id) => data.cards.find((card) => card.id === id)?.name ?? "Карточка",
                      ),
                      ...item.audience.group_ids.map(
                        (id) => data.groups.find((group) => group.id === id)?.name ?? "Группа",
                      ),
                    ].join(", ")}
              </p>
              {item.active && (
                <div className="flex flex-wrap gap-2">
                  {!item.lesson_id && (
                    <Button disabled={busy} onClick={() => setEditor(item)}>
                      Изменить
                    </Button>
                  )}
                  {remove === item.id ? (
                    <>
                      <span>Закрыть публикацию?</span>
                      <Button
                        disabled={busy}
                        onClick={() => void run(() => api.remove(item), "Публикация закрыта.")}
                      >
                        Подтвердить закрытие
                      </Button>
                      <Button onClick={() => setRemove(null)}>Назад</Button>
                    </>
                  ) : (
                    <Button disabled={busy} onClick={() => setRemove(item.id)}>
                      Закрыть публикацию
                    </Button>
                  )}
                </div>
              )}
            </article>
          ))}
          <h3 className="font-bold">Заявки на запись</h3>
          {!data.bookings.length && <p>Записей нет.</p>}
          {data.bookings.map((item) => (
            <article className={section} key={item.id}>
              <b>
                {data.cards.find((card) => card.id === item.card_id)?.name ?? "Ученик"} ·{" "}
                {labels[item.state]}
              </b>
              <span>
                {display(item.starts_at, timezone)} — {display(item.ends_at, timezone)}
              </span>
              {item.state === "pending" && (
                <>
                  <span>Резерв до {display(item.expires_at, timezone)}</span>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      disabled={busy}
                      onClick={() =>
                        void run(() => api.decide(item.id, "accepted"), "Запись подтверждена.")
                      }
                    >
                      Принять запись
                    </Button>
                    <Button
                      disabled={busy}
                      onClick={() =>
                        void run(() => api.decide(item.id, "rejected"), "Запись отклонена.")
                      }
                    >
                      Отклонить запись
                    </Button>
                  </div>
                </>
              )}
            </article>
          ))}
        </>
      )}
    </section>
  );
}
