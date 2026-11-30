import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from "lucide-react";
import type { AnswerType, QuestionSpec } from "../../../api/interactiveTests";
import { Button } from "../../../ui/Button";
import {
  answerLabels,
  changeAnswerType,
  isChoice,
  MAX_OPTIONS,
  MAX_POINTS,
  questionReady,
  removeOption,
  toggleCorrect,
} from "./model";

export const inputClass =
  "w-full rounded-xl border border-input bg-card px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
export const labelClass = "grid gap-1 text-sm font-bold text-foreground";

export function QuestionEditor({
  spec,
  index,
  count,
  onChange,
  onMove,
  onCopy,
  onRemove,
}: {
  spec: QuestionSpec;
  index: number;
  count: number;
  onChange: (spec: QuestionSpec) => void;
  onMove: (direction: -1 | 1) => void;
  onCopy: () => void;
  onRemove: () => void;
}) {
  const patch = (change: Partial<QuestionSpec>) => onChange({ ...spec, ...change });
  return (
    <section className="grid gap-3 rounded-2xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="m-0 text-base font-extrabold">Вопрос {index + 1}</h3>
        <span className="text-xs text-muted-foreground">
          {questionReady(spec) ? "Заполнен" : "Не завершён"}
        </span>
        <div className="flex flex-wrap gap-1">
          <Button
            type="button"
            size="sm"
            icon={ArrowUp}
            disabled={index === 0}
            onClick={() => onMove(-1)}
            aria-label={`Переместить вопрос ${index + 1} вверх`}
          />
          <Button
            type="button"
            size="sm"
            icon={ArrowDown}
            disabled={index === count - 1}
            onClick={() => onMove(1)}
            aria-label={`Переместить вопрос ${index + 1} вниз`}
          />
          <Button
            type="button"
            size="sm"
            icon={Copy}
            disabled={count >= 100}
            onClick={onCopy}
            aria-label={`Копировать вопрос ${index + 1}`}
          />
          <Button
            type="button"
            size="sm"
            icon={Trash2}
            onClick={onRemove}
            aria-label={`Удалить вопрос ${index + 1}`}
          />
        </div>
      </div>
      <label className={labelClass}>
        Условие
        <textarea
          className={inputClass}
          rows={4}
          maxLength={100000}
          value={spec.text}
          onChange={(e) => patch({ text: e.target.value })}
          placeholder="Запишите вопрос, формулу или условие"
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_8rem]">
        <label className={labelClass}>
          Тип ответа
          <select
            className={inputClass}
            value={spec.answer_type}
            onChange={(e) => onChange(changeAnswerType(spec, e.target.value as AnswerType))}
          >
            {Object.entries(answerLabels).map(([type, label]) => (
              <option key={type} value={type}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Баллы
          <input
            className={inputClass}
            type="number"
            min={0}
            max={MAX_POINTS}
            step={1}
            value={spec.points}
            onChange={(e) => {
              const n = e.target.valueAsNumber;
              if (Number.isInteger(n) && n >= 0 && n <= MAX_POINTS) patch({ points: n });
            }}
          />
        </label>
      </div>
      {isChoice(spec.answer_type) ? (
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-bold">Варианты и правильный ответ</legend>
          <p className="m-0 text-xs text-muted-foreground">
            Отметьте правильные варианты. Полный балл начисляется за точное совпадение.
          </p>
          {spec.options.map((option, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                type={spec.answer_type === "single" ? "radio" : "checkbox"}
                name={`correct-${index}`}
                checked={spec.correct_indices.includes(i)}
                aria-label={`Вариант ${i + 1} правильный`}
                onChange={() => patch(toggleCorrect(spec, i))}
              />
              <input
                className={inputClass}
                aria-label={`Вариант ${i + 1}`}
                value={option}
                maxLength={2000}
                onChange={(e) =>
                  patch({
                    options: spec.options.map((value, j) => (j === i ? e.target.value : value)),
                  })
                }
              />
              <Button
                type="button"
                size="sm"
                icon={Trash2}
                onClick={() => onChange(removeOption(spec, i))}
                aria-label={`Удалить вариант ${i + 1}`}
              />
            </div>
          ))}
          <div>
            <Button
              type="button"
              icon={Plus}
              size="sm"
              disabled={spec.options.length >= MAX_OPTIONS}
              onClick={() => patch({ options: [...spec.options, ""] })}
            >
              Добавить вариант
            </Button>
          </div>
          {spec.answer_type === "single" && spec.correct_indices.length > 0 && (
            <div>
              <Button type="button" size="sm" onClick={() => patch({ correct_indices: [] })}>
                Снять отметку
              </Button>
            </div>
          )}
        </fieldset>
      ) : (
        <p className="m-0 text-sm text-muted-foreground">Ответ проверяет преподаватель вручную.</p>
      )}
      <details className="rounded-xl border p-3">
        <summary className="cursor-pointer text-sm font-bold">
          Дополнительные материалы и проверка
        </summary>
        <div className="mt-3 grid gap-3">
          <label className={labelClass}>
            Ссылки (по одной на строку)
            <textarea
              className={inputClass}
              rows={2}
              value={spec.links.join("\n")}
              onChange={(e) => patch({ links: e.target.value.split("\n") })}
            />
          </label>
          {spec.file_ids.length > 0 && (
            <p className="m-0 text-sm">Прикреплённые файлы: {spec.file_ids.length}</p>
          )}
          <label className={labelClass}>
            Образец ответа или пояснение
            <textarea
              className={inputClass}
              maxLength={4000}
              value={spec.explanation ?? ""}
              onChange={(e) => patch({ explanation: e.target.value || null })}
            />
          </label>
          <label className={labelClass}>
            Личная заметка (только преподавателю)
            <textarea
              className={inputClass}
              maxLength={4000}
              value={spec.private_note ?? ""}
              onChange={(e) => patch({ private_note: e.target.value || null })}
            />
          </label>
        </div>
      </details>
    </section>
  );
}
