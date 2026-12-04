import { useEffect, useId, useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import { navigate } from "../../app/router";
import { routes } from "../../config/routes";
import { CabinetShell } from "../../cabinet/layout/CabinetShell";
import { SessionContext, useSession } from "../../cabinet/session/SessionContext";
import { Button } from "../../cabinet/ui/Button";
import { Card } from "../../cabinet/ui/Card";
import { Chip } from "../../cabinet/ui/Chip";
import { DataTable } from "../../cabinet/ui/DataTable";
import { PageHead } from "../../cabinet/ui/PageHead";
import { Pill } from "../../cabinet/ui/Pill";
import { StatusPanel } from "../../cabinet/ui/StatusPanel";
import { LearnerFrame } from "../../learner/LearnerFrame";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "../ui/kit/dialog";
import { type CabinetKind } from "./navigation";
import { CABINET_UI_PREVIEW_PATH } from "./preview";
import styles from "./preview.module.css";

const access = { teacherEnabled: true, studentAvailable: true, parentAvailable: true };
const roles = [
  { id: "teacher", label: "Репетитор", path: routes.teacherCabinet },
  { id: "student", label: "Ученик", path: routes.studentCabinet },
  { id: "parent", label: "Родитель", path: routes.parentCabinet },
] as const;
const sampleRows = [
  { id: "demo-1", name: "Мария · пример", subject: "Математика", active: true },
  { id: "demo-2", name: "Александр · пример", subject: "Русский язык", active: false },
];
const states = {
  empty: {
    label: "Пусто",
    title: "Пока нет записей",
    text: "Когда появятся данные, они отобразятся здесь.",
  },
  loading: { label: "Загрузка", title: "Загружаем данные…", text: "Пожалуйста, подождите." },
  error: {
    label: "Ошибка",
    title: "Не удалось загрузить данные",
    text: "Попробуйте ещё раз. Введённые данные сохранены.",
  },
  success: {
    label: "Успех",
    title: "Изменения сохранены в демо",
    text: "Это пример состояния, данные на сервер не отправлялись.",
  },
} as const;

/** Изолированный просмотр общей оболочки и состояний: только VITE_DEMO=1, без запросов к API. */
export default function CabinetUiPreview() {
  const [role, setRole] = useState<CabinetKind>("teacher");
  const session = useSession();
  const onNavigate = (path: string) => {
    const next = roles.find((item) => item.path === path);
    if (next) setRole(next.id);
    else navigate(path);
  };
  const content = <Samples role={role} onRoleChange={setRole} />;
  return (
    <SessionContext.Provider value={{ ...session, cabinets: access }}>
      {role === "teacher" ? (
        <CabinetShell pathname={CABINET_UI_PREVIEW_PATH} onCabinetNavigate={onNavigate}>
          {content}
        </CabinetShell>
      ) : (
        <LearnerFrame
          account={{
            profile: { displayName: "Анна · демо", timezone: session.timezone },
            cabinets: access,
          }}
          pathname={role === "student" ? routes.studentCabinet : routes.parentCabinet}
          onCabinetNavigate={onNavigate}
        >
          {content}
        </LearnerFrame>
      )}
    </SessionContext.Provider>
  );
}

function Samples({
  role,
  onRoleChange,
}: {
  role: CabinetKind;
  onRoleChange: (role: CabinetKind) => void;
}) {
  const [tone, setTone] = useState<keyof typeof states>("empty");
  const [name, setName] = useState("");
  const [inputError, setInputError] = useState("");
  const [saving, setSaving] = useState(false);
  const [rows, setRows] = useState(sampleRows);
  const [query, setQuery] = useState("");
  const [activeOnly, setActiveOnly] = useState(false);
  const errorId = useId();
  useEffect(() => {
    if (!saving) return;
    const timer = window.setTimeout(() => {
      setSaving(false);
      setTone("success");
    }, 600);
    return () => window.clearTimeout(timer);
  }, [saving]);
  const current = states[tone];
  const filtered = rows.filter(
    (item) => (!activeOnly || item.active) && item.name.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <div className={styles.page}>
      <PageHead
        title="Компоненты кабинета"
        subtitle="Демо-просмотр оформления. Можно менять значения: после обновления страницы примеры сбросятся."
      />
      <div className={styles.roles} role="group" aria-label="Показать оболочку кабинета">
        {roles.map((item) => (
          <Button
            key={item.id}
            variant={role === item.id ? "primary" : "default"}
            aria-pressed={role === item.id}
            onClick={() => onRoleChange(item.id)}
          >
            {item.label}
          </Button>
        ))}
      </div>
      <div className={styles.grid}>
        <Card title="Формы и действия" subtitle="Обычное, недоступное и выполняющееся действие">
          <form
            className={styles.form}
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              if (saving) return;
              if (!name.trim()) {
                setInputError("Укажите название.");
                return;
              }
              setInputError("");
              setSaving(true);
            }}
          >
            <label className={styles.field}>
              Название
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Например, подготовка к экзамену"
                disabled={saving}
                aria-invalid={!!inputError}
                aria-describedby={inputError ? errorId : undefined}
              />
            </label>
            {inputError && (
              <p id={errorId} role="alert" className={styles.error}>
                {inputError}
              </p>
            )}
            <label className={styles.field}>
              Предмет
              <select disabled={saving} defaultValue="math">
                <option value="math">Математика</option>
                <option value="russian">Русский язык</option>
              </select>
            </label>
            <label className={styles.field}>
              Комментарий
              <textarea rows={3} disabled={saving} placeholder="Необязательная заметка" />
            </label>
            <div className={styles.actions}>
              <Button type="submit" variant="primary" loading={saving}>
                Сохранить в демо
              </Button>
              <Button type="button" disabled>
                Недоступное действие
              </Button>
            </div>
          </form>
        </Card>
        <Card title="Состояния интерфейса" subtitle="Данные, ожидание, ошибка и результат">
          <div className={styles.stateTabs} role="group" aria-label="Состояние интерфейса">
            {Object.entries(states).map(([key, item]) => (
              <Chip
                key={key}
                pressed={key === tone}
                onClick={() => setTone(key as keyof typeof states)}
              >
                {item.label}
              </Chip>
            ))}
          </div>
          <StatusPanel
            tone={tone}
            title={current.title}
            text={current.text}
            action={
              tone === "error" ? (
                <Button onClick={() => setTone("empty")}>Повторить</Button>
              ) : undefined
            }
          />
        </Card>
      </div>
      <Card
        title="Таблица и фильтры"
        subtitle="На узком экране таблица прокручивается внутри карточки"
      >
        <div className={styles.filters}>
          <label className={styles.field}>
            <span>
              <Search size={16} aria-hidden="true" /> Поиск по имени
            </span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Найти пример"
            />
          </label>
          <label className={styles.checkbox}>
            <input
              type="checkbox"
              checked={activeOnly}
              onChange={(event) => setActiveOnly(event.target.checked)}
            />
            Только активные
          </label>
          <Button
            icon={Plus}
            onClick={() => {
              setRows(sampleRows);
              setQuery("");
              setActiveOnly(false);
            }}
          >
            Восстановить примеры
          </Button>
        </div>
        {filtered.length ? (
          <DataTable
            columns={["Ученик", "Предмет", "Состояние"]}
            minWidth={520}
            label="Демонстрационная таблица учеников"
          >
            {filtered.map((item) => (
              <tr key={item.id}>
                <td>{item.name}</td>
                <td>{item.subject}</td>
                <td>
                  <Pill tone={item.active ? "ok" : "grey"}>
                    {item.active ? "Активен" : "В архиве"}
                  </Pill>
                </td>
              </tr>
            ))}
          </DataTable>
        ) : (
          <StatusPanel
            title="Ничего не найдено"
            text="Измените фильтры или восстановите примеры."
          />
        )}
        <div className={styles.actions}>
          <Dialog>
            <DialogTrigger asChild>
              <Button icon={Trash2} disabled={!rows.length}>
                Удалить пример
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogTitle>Удалить пример строки?</DialogTitle>
              <DialogDescription>
                Изменится только демонстрационная таблица. Её можно восстановить кнопкой
                «Восстановить примеры».
              </DialogDescription>
              <div className={styles.actions}>
                <DialogClose asChild>
                  <Button>Отмена</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button
                    variant="primary"
                    onClick={() => setRows((previous) => previous.slice(1))}
                  >
                    Удалить пример
                  </Button>
                </DialogClose>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </Card>
    </div>
  );
}
