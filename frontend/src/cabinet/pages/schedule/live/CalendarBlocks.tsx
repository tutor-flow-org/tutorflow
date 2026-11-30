import { useEffect, useRef, useState, type FormEvent } from "react";
import { calendarBlocksApi, type CalendarBlock } from "../../../api/calendarBlocks";
import { describeError } from "../../../../shared/api/client";
import { Button } from "../../../ui/Button";
import { zonedParts } from "../../../model/zoned";
export function CalendarBlocks({ timezone }: { timezone: string }) {
  const [blocks, setBlocks] = useState<CalendarBlock[] | null>(null);
  const [editing, setEditing] = useState<CalendarBlock | null>(null);
  const [pending, setPending] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const attempt = useRef<{ key: string; id: string } | null>(null);
  const load = () => calendarBlocksApi.list().then(setBlocks);
  useEffect(() => {
    let alive = true;
    void calendarBlocksApi
      .list()
      .then(
        (data) => {
          if (alive) setBlocks(data);
        },
        (reason) => {
          if (alive) setError(describeError(reason));
        },
      )
      .finally(() => {
        if (alive) setPending(false);
      });
    return () => {
      alive = false;
    };
  }, []);
  async function run(action: () => Promise<void>) {
    setPending(true);
    setError("");
    setStatus("");
    try {
      await action();
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      setPending(false);
    }
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const local = String(data.get("start"));
    const duration = Number(data.get("duration"));
    void run(async () => {
      if (editing) await calendarBlocksApi.update(editing.id, local, duration);
      else {
        const key = JSON.stringify([local, duration]);
        if (attempt.current?.key !== key) attempt.current = { key, id: crypto.randomUUID() };
        await calendarBlocksApi.create(local, duration, attempt.current.id);
      }
      setStatus(editing ? "Личный блок сохранён." : "Личный блок добавлен.");
      setEditing(null);
      attempt.current = null;
      form.reset();
      await load();
    });
  }
  const start = editing ? zonedParts(editing.starts_at, timezone) : null;
  const field = "grid gap-1 text-sm font-bold";
  const input = "rounded-xl border bg-card px-3 py-2 text-sm";
  return (
    <section
      className="m-4 grid gap-4 rounded-3xl border bg-card p-5"
      aria-label="Личные блоки календаря"
    >
      <h2 className="text-xl font-black">Личные блоки календаря</h2>
      {error && <p role="alert">{error}</p>}
      {status && <p role="status">{status}</p>}
      {blocks === null && !pending && (
        <Button onClick={() => void run(load)}>Загрузить блоки</Button>
      )}
      {pending && blocks === null && <p role="status">Загружаем блоки…</p>}
      {blocks && blocks.length > 0 && (
        <ul aria-label="Созданные блоки" className="grid gap-2">
          {blocks.map((block) => (
            <li
              key={block.id}
              className="flex flex-wrap items-center gap-3 rounded-xl bg-secondary p-3"
            >
              <time dateTime={block.starts_at}>
                {new Intl.DateTimeFormat("ru", {
                  dateStyle: "short",
                  timeStyle: "short",
                  timeZone: block.timezone,
                }).format(new Date(block.starts_at))}
              </time>
              <span>
                {block.timezone} · {block.duration_minutes} мин
              </span>
              <Button size="sm" disabled={pending} onClick={() => setEditing(block)}>
                Изменить блок
              </Button>
              <Button
                size="sm"
                disabled={pending}
                onClick={() => {
                  if (window.confirm("Удалить личный блок?"))
                    void run(async () => {
                      await calendarBlocksApi.remove(block.id);
                      setEditing(null);
                      await load();
                      setStatus("Личный блок удалён.");
                    });
                }}
              >
                Удалить блок
              </Button>
            </li>
          ))}
        </ul>
      )}
      {blocks?.length === 0 && (
        <p className="text-sm text-muted-foreground">Личных блоков пока нет.</p>
      )}
      <form key={editing?.id ?? "new"} className="flex flex-wrap items-end gap-3" onSubmit={save}>
        <label className={field}>
          Дата и время
          <input
            name="start"
            type="datetime-local"
            className={input}
            required
            defaultValue={start ? `${start.date}T${start.time}` : undefined}
          />
        </label>
        <label className={field}>
          Длительность в минутах
          <input
            name="duration"
            type="number"
            min={5}
            max={480}
            className={input}
            required
            defaultValue={editing?.duration_minutes ?? 60}
          />
        </label>
        <Button type="submit" variant="primary" disabled={pending}>
          {editing ? "Сохранить блок" : "Добавить личный блок"}
        </Button>
        {editing && (
          <Button type="button" onClick={() => setEditing(null)}>
            Отменить изменение
          </Button>
        )}
      </form>
      <p className="text-xs text-muted-foreground">Часовой пояс профиля — {timezone}.</p>
    </section>
  );
}
