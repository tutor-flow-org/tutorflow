import { useState } from "react";
import { worksApi, type WorkDetail, type TeacherWork } from "../../../api/works";
import { Button } from "../../../ui/Button";
import { WorkContent } from "./WorkContent";
import { field, section, SourceSelect, toggle, type WorkChoices } from "./WorkForm";
import { localTime, sourceOf, utcTime, workStatus } from "./model";

export function WorkDetailPanel({
  detail,
  batch,
  choices,
  zone,
  busy,
  onClose,
  onChange,
}: {
  detail: WorkDetail;
  batch: TeacherWork[];
  choices: WorkChoices;
  zone: string;
  busy: boolean;
  onClose: () => void;
  onChange: (
    operation: () => Promise<{
      changed?: string[];
      deleted?: string[];
      cancelled?: string[];
      unchanged: string[];
    }>,
  ) => Promise<void>;
}) {
  const [now] = useState(() => Date.now());
  const [targets, setTargets] = useState([detail.card_id]);
  const [due, setDue] = useState(localTime(detail.due_at, zone));
  const [allowLate, setAllowLate] = useState(detail.allow_late);
  const [source, setSource] = useState("");
  const [itemId, setItemId] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  const eligible = batch.filter(
    (item) =>
      !item.cancelled_at &&
      choices.cards.some((card) => card.id === item.card_id && card.status === "active"),
  );
  const actual = targets.filter((id) => eligible.some((item) => item.card_id === id));
  const execute = (
    operation: () => Promise<{
      changed?: string[];
      deleted?: string[];
      cancelled?: string[];
      unchanged: string[];
    }>,
  ) => {
    setError("");
    void onChange(operation);
  };
  const deadline = () => {
    try {
      const dueAt = utcTime(due, zone);
      if (
        dueAt &&
        eligible.some(
          (item) => actual.includes(item.card_id) && Date.parse(dueAt) < Date.parse(item.opens_at),
        )
      )
        throw new Error("Срок сдачи не может быть раньше открытия.");
      execute(() => worksApi.deadline(detail.batch_id, actual, dueAt, allowLate));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Проверьте срок.");
    }
  };
  return (
    <section className={section} aria-label="Детали работы">
      <div className="flex flex-wrap justify-between gap-2">
        <h2 className="text-xl font-bold">{detail.title}</h2>
        <Button onClick={onClose}>Закрыть детали</Button>
      </div>
      <p>
        {workStatus(detail, now)}
        {detail.archived && " · Карточка в архиве"}
      </p>
      <p>
        Открытие: {localTime(detail.opens_at, zone)} · Срок:{" "}
        {localTime(detail.due_at, zone) || "без срока"} ({zone})
      </p>
      {detail.items.map((item) => (
        <div className="grid gap-2 rounded-xl border p-3" key={item.id}>
          <WorkContent item={item} files={detail.files} workId={detail.id} />
          {item.started_at && <p>Выполнение начато — содержание сохранено.</p>}
        </div>
      ))}
      {eligible.length > 0 && (
        <fieldset disabled={busy} className="grid gap-3">
          <legend className="font-bold">Изменения для получателей этой работы</legend>
          {eligible.map((item) => (
            <label key={item.id} className="flex gap-2">
              <input
                type="checkbox"
                checked={actual.includes(item.card_id)}
                onChange={() => setTargets(toggle(targets, item.card_id))}
              />
              {choices.cards.find((card) => card.id === item.card_id)?.name}
            </label>
          ))}
          <div>
            <Button onClick={() => setTargets(eligible.map((item) => item.card_id))}>
              Выбрать всех доступных
            </Button>
          </div>
          <label className="grid gap-1">
            Новый срок (пусто — без срока)
            <input
              className={field}
              type="datetime-local"
              value={due}
              onChange={(event) => setDue(event.target.value)}
            />
          </label>
          <label className="flex gap-2">
            <input
              type="checkbox"
              checked={allowLate}
              onChange={(event) => setAllowLate(event.target.checked)}
            />
            Разрешить позднюю сдачу
          </label>
          <div>
            <Button disabled={!actual.length} onClick={deadline}>
              Изменить срок
            </Button>
          </div>
          <label className="grid gap-1">
            Исправляемое задание
            <select
              className={field}
              value={itemId}
              onChange={(event) => setItemId(event.target.value)}
            >
              <option value="">Выберите задание</option>
              {detail.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.material?.title ?? item.test?.title}
                </option>
              ))}
            </select>
          </label>
          <SourceSelect choices={choices} value={source} onChange={setSource} />
          <p className="text-sm text-muted-foreground">
            Начатые задания не изменятся. Сервер сообщит, какие экземпляры обновлены.
          </p>
          <div>
            <Button
              disabled={!actual.length || !itemId || !source}
              onClick={() =>
                execute(() => worksApi.correct(detail.batch_id, itemId, actual, sourceOf(source)))
              }
            >
              Исправить содержание
            </Button>
          </div>
          {confirm ? (
            <div className="grid gap-2">
              <p>Не начатые работы будут удалены, начатые — отменены с сохранением истории.</p>
              <div className="flex flex-wrap gap-2">
                <Button
                  disabled={!actual.length}
                  onClick={() => {
                    setConfirm(false);
                    execute(() => worksApi.cancel(detail.batch_id, actual));
                  }}
                >
                  Подтвердить отмену
                </Button>
                <Button onClick={() => setConfirm(false)}>Назад</Button>
              </div>
            </div>
          ) : (
            <div>
              <Button disabled={!actual.length} onClick={() => setConfirm(true)}>
                Отменить назначение
              </Button>
            </div>
          )}
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
        </fieldset>
      )}
    </section>
  );
}
