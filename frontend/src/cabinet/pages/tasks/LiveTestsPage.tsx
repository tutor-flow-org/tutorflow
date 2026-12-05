import { teacherRoutes } from "../../../config/routes";
import { CabinetLink } from "../../ui/CabinetLink";
import { useCallback, useEffect, useRef, useState } from "react";
import { ClipboardList, Copy, Pencil, Plus, Trash2 } from "lucide-react";
import { interactiveTestsApi, type InteractiveTest } from "../../api/interactiveTests";
import { describeError } from "../../../shared/api/client";
import { Button } from "../../ui/Button";
import { inputClass, labelClass } from "./tests/QuestionEditor";
import { TestEditor } from "./tests/TestEditor";

/** UC-012: личный конструктор тестов преподавателя. */
export function LiveTestsPage() {
  const [items, setItems] = useState<InteractiveTest[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<InteractiveTest | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const loadSequence = useRef(0);
  const refresh = useCallback(async () => {
    const sequence = ++loadSequence.current;
    setLoading(true);
    setError(null);
    try {
      const result = await interactiveTestsApi.list(query);
      if (sequence === loadSequence.current) setItems(result);
    } catch (reason) {
      if (sequence === loadSequence.current) setError(describeError(reason));
    } finally {
      if (sequence === loadSequence.current) setLoading(false);
    }
  }, [query]);
  useEffect(() => {
    // Запрос внешних данных.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);
  const run = async (operation: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await operation();
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      setBusy(false);
    }
  };
  const onSaved = useCallback((test: InteractiveTest) => {
    setItems((previous) => previous.map((item) => (item.id === test.id ? test : item)));
  }, []);
  const open = (test: InteractiveTest) =>
    void run(async () => setEditing(await interactiveTestsApi.get(test.id)));
  const create = () =>
    void run(async () => {
      const test = await interactiveTestsApi.create({
        title: null,
        items: [],
        time_limit_seconds: null,
        shuffle: false,
      });
      setEditing(test);
      await refresh();
    });
  return (
    <section className="mx-auto grid w-full max-w-6xl gap-6 p-4 pb-24 sm:p-7">
      <div className="grid gap-2">
        <span className="text-xs font-black tracking-[.16em] text-primary uppercase">
          Учебная мастерская
        </span>
        <h1 className="m-0 font-[family-name:var(--font-display)] text-3xl font-black">
          Интерактивные тесты
        </h1>
        <p className="m-0 text-sm text-muted-foreground">
          Создавайте тесты из собственных вопросов. Черновики можно сохранить и закончить позже.
        </p>
      </div>
      <nav aria-label="Учебная мастерская" className="flex flex-wrap gap-3 text-sm font-bold">
        <CabinetLink href={teacherRoutes.tasksBank}>Материалы</CabinetLink>
        <CabinetLink href={teacherRoutes.tests}>Интерактивные тесты</CabinetLink>
        <CabinetLink href={teacherRoutes.works}>Назначенные работы</CabinetLink>
      </nav>
      {editing ? (
        <TestEditor
          key={editing.id}
          initial={editing}
          onSaved={onSaved}
          onClose={() => {
            setEditing(null);
            void refresh();
          }}
        />
      ) : (
        <section className="grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="m-0 text-xl font-extrabold">Мои тесты</h2>
            <Button icon={Plus} variant="primary" disabled={busy} onClick={create}>
              Новый тест
            </Button>
          </div>
          <label className={labelClass}>
            Поиск по названию
            <input
              className={inputClass}
              type="search"
              maxLength={120}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          {loading ? (
            <p role="status" className="text-sm text-muted-foreground">
              Загружаем тесты…
            </p>
          ) : !items.length && !error ? (
            <div className="rounded-3xl border border-dashed bg-card p-8 text-center">
              <ClipboardList size={32} className="mx-auto mb-3 text-primary" />
              <h3 className="m-0 text-lg font-extrabold">
                {query ? "Ничего не найдено" : "Пока нет тестов"}
              </h3>
              <p className="text-sm text-muted-foreground">
                {query ? "Измените поисковый запрос." : "Создайте первый тест и добавьте вопросы."}
              </p>
            </div>
          ) : (
            <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2">
              {items.map((item) => (
                <li key={item.id} className="grid gap-4 rounded-2xl border bg-card p-5 shadow-sm">
                  <div className="grid gap-2">
                    <h3 className="m-0 break-words text-lg font-bold">{item.title}</h3>
                    <p className="m-0 text-sm text-muted-foreground">
                      {item.ready ? "Готов к назначению" : "Черновик"} · Вопросов:{" "}
                      {item.items.length} · Баллов:{" "}
                      {item.items.reduce((sum, question) => sum + question.points, 0)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 border-t pt-3">
                    <Button icon={Pencil} size="sm" disabled={busy} onClick={() => open(item)}>
                      Изменить
                    </Button>
                    <Button
                      icon={Copy}
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          setEditing(await interactiveTestsApi.copy(item.id));
                          await refresh();
                        })
                      }
                    >
                      Копировать
                    </Button>
                    {confirmDelete === item.id ? (
                      <>
                        <span className="self-center text-xs font-bold text-destructive">
                          Удалить тест?
                        </span>
                        <Button
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            void run(async () => {
                              await interactiveTestsApi.remove(item.id);
                              setConfirmDelete(null);
                              await refresh();
                            })
                          }
                        >
                          Да, удалить
                        </Button>
                        <Button size="sm" disabled={busy} onClick={() => setConfirmDelete(null)}>
                          Отмена
                        </Button>
                      </>
                    ) : (
                      <Button
                        icon={Trash2}
                        size="sm"
                        disabled={busy}
                        onClick={() => setConfirmDelete(item.id)}
                      >
                        Удалить
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {error && (
        <div className="grid gap-2 rounded-xl border border-destructive bg-card p-4">
          <p role="alert" className="m-0 text-sm text-destructive">
            {error}
          </p>
          <div>
            <Button disabled={busy} onClick={() => void refresh()}>
              Обновить список
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
