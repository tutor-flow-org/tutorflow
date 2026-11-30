import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { Button } from "../../../ui/Button";
import { describeError } from "../../../../shared/api/client";
import { profilesApi, profilePrice, type LearningProfile, type ProfileInput } from "./profilesApi";

const fields = {
  subject: "Предмет",
  level: "Уровень",
  goal: "Цель",
  duration: "Длительность занятия",
  description: "Описание",
} as const;
const keys = Object.keys(fields) as (keyof typeof fields)[];
const inputClass = "w-full rounded-xl border border-input bg-card px-3 py-2 text-sm";
const blank = { subject: "", level: "", goal: "", duration: "", description: "" };

function ProfileForm({
  current,
  busy,
  onSave,
  onCancel,
}: {
  current: LearningProfile | null;
  busy: boolean;
  onSave: (input: ProfileInput) => void;
  onCancel: () => void;
}) {
  const [values, setValues] = useState(() =>
    current
      ? {
          subject: current.subject ?? "",
          level: current.level ?? "",
          goal: current.goal ?? "",
          duration: current.duration ?? "",
          description: current.description ?? "",
        }
      : blank,
  );
  const [amount, setAmount] = useState(current?.price.amount ?? "0");
  const price = profilePrice(amount);
  return (
    <form
      className="grid gap-3 rounded-xl border p-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!price || busy) return;
        onSave({
          price,
          subject: values.subject.trim() || null,
          level: values.level.trim() || null,
          goal: values.goal.trim() || null,
          duration: values.duration.trim() || null,
          description: values.description.trim() || null,
        });
      }}
    >
      <h4 className="m-0 font-bold">{current ? "Изменить профиль" : "Новый профиль"}</h4>
      {keys.map((key) => (
        <label key={key} className="grid gap-1 text-sm font-bold">
          {fields[key]}
          {key === "description" ? (
            <textarea
              className={inputClass}
              rows={3}
              maxLength={4000}
              value={values[key]}
              disabled={busy}
              onChange={(e) => setValues({ ...values, [key]: e.target.value })}
            />
          ) : (
            <input
              className={inputClass}
              maxLength={4000}
              value={values[key]}
              disabled={busy}
              onChange={(e) => setValues({ ...values, [key]: e.target.value })}
            />
          )}
        </label>
      ))}
      <label className="grid gap-1 text-sm font-bold">
        Цена за занятие, ₽
        <input
          className={inputClass}
          inputMode="decimal"
          required
          value={amount}
          disabled={busy}
          onChange={(e) => setAmount(e.target.value)}
        />
      </label>
      {!price && (
        <p className="m-0 text-xs text-destructive">
          Введите неотрицательную сумму с точностью до копейки.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" type="submit" disabled={busy || !price}>
          Сохранить профиль
        </Button>
        <Button type="button" disabled={busy} onClick={onCancel}>
          Отмена
        </Button>
      </div>
    </form>
  );
}
export function ProfilesSection({ cardId, archived }: { cardId: string; archived: boolean }) {
  const [items, setItems] = useState<LearningProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editor, setEditor] = useState<LearningProfile | "new" | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await profilesApi.list(cardId));
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      setLoading(false);
    }
  }, [cardId]);
  useEffect(() => {
    // Состояние загружается из внешнего источника.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);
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
  return (
    <section className="grid gap-3 border-t pt-4" aria-label="Учебные профили">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="m-0 text-lg font-extrabold">Учебные профили</h3>
        {!archived && !editor && (
          <Button
            size="sm"
            icon={Plus}
            disabled={loading || busy || !!error}
            onClick={() => setEditor("new")}
          >
            Добавить профиль
          </Button>
        )}
      </div>
      {loading ? (
        <p role="status" className="text-sm text-muted-foreground">
          Загружаем профили…
        </p>
      ) : items.length === 0 && !error ? (
        <p className="text-sm text-muted-foreground">Учебных профилей пока нет.</p>
      ) : (
        items.map((item) => (
          <div key={item.id} className="grid gap-2 rounded-xl border p-3">
            <h4 className="m-0 break-words font-bold">{item.subject || "Учебный профиль"}</h4>
            <p className="m-0 text-sm font-bold">
              {item.price.amount.replace(".", ",")} ₽ за занятие
            </p>
            {keys
              .filter((key) => key !== "subject" && item[key])
              .map((key) => (
                <p key={key} className="m-0 whitespace-pre-wrap break-words text-sm">
                  <strong>{fields[key]}: </strong>
                  {item[key]}
                </p>
              ))}
            {!archived && (
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  icon={Pencil}
                  disabled={busy || !!editor}
                  onClick={() => setEditor(item)}
                >
                  Изменить
                </Button>
                <Button
                  size="sm"
                  icon={Trash2}
                  disabled={busy || !!editor}
                  onClick={() => {
                    if (window.confirm("Удалить учебный профиль?"))
                      void run(async () => {
                        await profilesApi.remove(cardId, item.id);
                        setItems((previous) =>
                          previous.filter((profile) => profile.id !== item.id),
                        );
                      });
                  }}
                >
                  Удалить
                </Button>
              </div>
            )}
          </div>
        ))
      )}
      {editor && !archived && (
        <ProfileForm
          key={editor === "new" ? "new" : editor.id}
          current={editor === "new" ? null : editor}
          busy={busy}
          onCancel={() => {
            setEditor(null);
            setError(null);
          }}
          onSave={(input) =>
            void run(async () => {
              const result =
                editor === "new"
                  ? await profilesApi.create(cardId, input)
                  : await profilesApi.update(cardId, editor.id, input);
              setItems((previous) => [
                result,
                ...previous.filter((profile) => profile.id !== result.id),
              ]);
              setEditor(null);
            })
          }
        />
      )}
      {error && (
        <div className="grid gap-2">
          <p role="alert" className="m-0 text-sm text-destructive">
            {error}
          </p>
          <div>
            <Button size="sm" disabled={loading || busy} onClick={() => void load()}>
              Обновить профили
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
