import { useCallback, useEffect, useRef, useState } from "react";
import { Plus, Save, BookOpen, Eye } from "lucide-react";
import {
  interactiveTestsApi,
  type InteractiveTest,
  type BankQuestion,
  type QuestionSpec,
  type TestPreview,
} from "../../../api/interactiveTests";
import { describeError } from "../../../../shared/api/client";
import { Button } from "../../../ui/Button";
import { inputClass, labelClass, QuestionEditor } from "./QuestionEditor";
import {
  answerLabels,
  blankQuestion,
  fromTest,
  isChoice,
  MAX_QUESTIONS,
  MAX_TIME_SECONDS,
  moveQuestion,
  questionSpec,
  toInput,
} from "./model";

export function TestEditor({
  initial,
  onSaved,
  onClose,
}: {
  initial: InteractiveTest;
  onSaved: (test: InteractiveTest) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(() => fromTest(initial));
  const [saved, setSaved] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [bank, setBank] = useState<BankQuestion[] | null>(null);
  const [bankSearch, setBankSearch] = useState("");
  const [preview, setPreview] = useState<TestPreview | null>(null);
  const lock = useRef(false);
  const nextKey = useRef(0);
  const change = (next: typeof draft) => {
    setDraft(next);
    setDirty(true);
    setError(null);
    setNotice(null);
    setPreview(null);
  };
  const append = (spec: QuestionSpec) => {
    if (draft.items.length < MAX_QUESTIONS)
      change({
        ...draft,
        items: [
          ...draft.items,
          {
            key: `new-${++nextKey.current}`,
            spec: questionSpec(spec),
          },
        ],
      });
  };
  const save = useCallback(async () => {
    if (lock.current || !dirty) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const updated = await interactiveTestsApi.update(initial.id, toInput(draft));
      setSaved(updated);
      setDraft((previous) => ({
        ...previous,
        items: previous.items.map((item, index) => ({
          ...item,
          id: updated.items[index]?.id ?? item.id,
        })),
      }));
      setDirty(false);
      onSaved(updated);
      setNotice(updated.ready ? "Тест сохранён и готов к назначению." : "Черновик сохранён.");
    } catch (reason) {
      setError(
        reason instanceof Error && reason.name === "Error" ? reason.message : describeError(reason),
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, [dirty, draft, initial.id, onSaved]);
  useEffect(() => {
    if (!dirty || busy || error) return;
    const timer = window.setTimeout(() => void save(), 1600);
    return () => window.clearTimeout(timer);
  }, [dirty, busy, error, save]);
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [dirty]);

  const operation = async (run: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await run();
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  return (
    <section
      className="grid gap-4 rounded-3xl border bg-card p-5 shadow-sm"
      aria-label="Редактор теста"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-xl font-extrabold">Редактор теста</h2>
        <span role="status" className="text-sm text-muted-foreground">
          {busy
            ? "Сохраняем / загружаем…"
            : dirty
              ? "Есть несохранённые изменения"
              : saved.ready
                ? "Готов"
                : "Черновик"}
        </span>
        <Button
          type="button"
          disabled={busy}
          onClick={() => {
            if (!dirty || window.confirm("Закрыть редактор без несохранённых изменений?"))
              onClose();
          }}
        >
          Закрыть
        </Button>
      </div>
      <fieldset disabled={busy} className="grid gap-4">
        <label className={labelClass}>
          Название
          <input
            className={inputClass}
            maxLength={120}
            value={draft.title}
            onChange={(e) => change({ ...draft, title: e.target.value })}
          />
        </label>
        <details className="rounded-xl border p-3">
          <summary className="cursor-pointer text-sm font-bold">Настройки теста</summary>
          <div className="mt-3 grid gap-3">
            <label className={labelClass}>
              Ограничение времени (секунды, необязательно)
              <input
                className={inputClass}
                type="number"
                min={1}
                max={MAX_TIME_SECONDS}
                step={1}
                value={draft.timeLimit}
                onChange={(e) => change({ ...draft, timeLimit: e.target.value })}
              />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={draft.shuffle}
                onChange={(e) => change({ ...draft, shuffle: e.target.checked })}
              />
              Перемешивать вопросы
            </label>
          </div>
        </details>
        <p className="m-0 text-sm text-muted-foreground">
          Вопросов: {draft.items.length} · Всего баллов:{" "}
          {draft.items.reduce((sum, item) => sum + item.spec.points, 0)}. Готовность определяется
          сервером при сохранении.
        </p>
        {draft.items.map((item, index) => (
          <div key={item.key} className="grid gap-2">
            <QuestionEditor
              spec={item.spec}
              index={index}
              count={draft.items.length}
              onChange={(spec) =>
                change({
                  ...draft,
                  items: draft.items.map((entry) =>
                    entry.key === item.key ? { ...entry, spec } : entry,
                  ),
                })
              }
              onMove={(direction) =>
                change({ ...draft, items: moveQuestion(draft.items, index, direction) })
              }
              onRemove={() =>
                change({ ...draft, items: draft.items.filter((entry) => entry.key !== item.key) })
              }
              onCopy={() => append(item.spec)}
            />
            {item.id && !dirty && saved.items.find((entry) => entry.id === item.id)?.ready && (
              <div>
                <Button
                  type="button"
                  size="sm"
                  icon={BookOpen}
                  onClick={() =>
                    void operation(async () => {
                      await interactiveTestsApi.saveItemToBank(initial.id, item.id!);
                      setNotice("Вопрос добавлен в личный банк.");
                      setBank(null);
                    })
                  }
                >
                  Сохранить вопрос в банк
                </Button>
              </div>
            )}
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            icon={Plus}
            disabled={draft.items.length >= MAX_QUESTIONS}
            onClick={() => append(blankQuestion())}
          >
            Новый вопрос
          </Button>
          <Button
            type="button"
            icon={BookOpen}
            disabled={draft.items.length >= MAX_QUESTIONS}
            onClick={() =>
              bank
                ? setBank(null)
                : void operation(async () => setBank(await interactiveTestsApi.listQuestions()))
            }
          >
            {" "}
            {bank ? "Скрыть банк" : "Выбрать из банка"}
          </Button>
        </div>
        {bank && (
          <div className="grid gap-2 rounded-xl border p-3">
            <label className={labelClass}>
              Поиск вопросов
              <input
                className={inputClass}
                value={bankSearch}
                onChange={(e) => setBankSearch(e.target.value)}
              />
            </label>
            {bank.length === 0 && (
              <p className="text-sm text-muted-foreground">
                В банке пока нет вопросов. Сохраните готовый вопрос из теста.
              </p>
            )}
            {bank
              .filter((item) =>
                item.title.toLocaleLowerCase().includes(bankSearch.toLocaleLowerCase()),
              )
              .map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-secondary p-2"
                >
                  <span className="min-w-0 break-words text-sm font-bold">
                    {item.title} · {answerLabels[item.answer_type]}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    disabled={draft.items.length >= MAX_QUESTIONS}
                    onClick={() => append(item)}
                  >
                    Добавить
                  </Button>
                </div>
              ))}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="primary"
            icon={Save}
            disabled={!dirty || busy}
            onClick={() => void save()}
          >
            Сохранить
          </Button>
          <Button
            type="button"
            icon={Eye}
            disabled={dirty || busy}
            onClick={() =>
              preview
                ? setPreview(null)
                : void operation(async () =>
                    setPreview(await interactiveTestsApi.preview(initial.id)),
                  )
            }
          >
            {preview ? "Закрыть просмотр" : "Просмотр ученика"}
          </Button>
        </div>
      </fieldset>
      {error && (
        <p role="alert" className="m-0 text-sm font-bold text-destructive">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="m-0 text-sm text-muted-foreground">
          {notice}
        </p>
      )}
      {preview && (
        <section className="grid gap-3 rounded-xl border p-4" aria-label="Предварительный просмотр">
          <h3 className="m-0 text-lg font-extrabold">{preview.title}</h3>
          {preview.items.map((item, index) => (
            <div key={item.id} className="grid gap-2 rounded-xl bg-secondary/50 p-3">
              <p className="m-0 whitespace-pre-wrap break-words text-sm font-bold">
                {index + 1}. {item.text}
              </p>
              {item.links.map((link) => (
                <span key={link} className="break-all text-sm">
                  {link}
                </span>
              ))}
              {isChoice(item.answer_type) ? (
                item.options.map((option, i) => (
                  <label key={i} className="flex gap-2 text-sm">
                    <input
                      type={item.answer_type === "single" ? "radio" : "checkbox"}
                      name={`preview-${item.id}`}
                    />
                    {option}
                  </label>
                ))
              ) : (
                <textarea
                  className={inputClass}
                  aria-label={`Ответ на вопрос ${index + 1}`}
                  rows={item.answer_type === "short" ? 1 : 3}
                />
              )}
            </div>
          ))}
          <p className="m-0 text-xs text-muted-foreground">
            Просмотр не создаёт попытку и не сохраняет ответы.
          </p>
        </section>
      )}
    </section>
  );
}
