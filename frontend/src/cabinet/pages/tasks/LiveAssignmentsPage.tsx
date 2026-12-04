import {
  BookOpen,
  Download,
  FolderPlus,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  assignmentsApi,
  type Assignment,
  type AssignmentInput,
  type Collection,
} from "../../api/assignments";
import { describeError } from "../../../shared/api/client";
import { teacherRoutes } from "../../../config/routes";
import { navigate } from "../../../app/router";
import { CabinetLink } from "../../ui/CabinetLink";
import { Button } from "../../ui/Button";

const blank = (): AssignmentInput => ({
  title: null,
  description: null,
  text: "",
  links: [],
  tags: [],
  collection_ids: [],
  file_ids: [],
});
const inputClass =
  "w-full rounded-xl border border-input bg-card px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const labelClass = "grid gap-1 text-sm font-bold text-foreground";
const buttonLinks = [
  { href: teacherRoutes.tasksCreate, title: "Создать материал" },
  { href: teacherRoutes.tasksBank, title: "Мои материалы" },
  { href: teacherRoutes.tasksMine, title: "Коллекции" },
  { href: teacherRoutes.tests, title: "Интерактивные тесты" },
  { href: teacherRoutes.works, title: "Назначенные работы" },
];

function MaterialEditor({
  current,
  collections,
  busy,
  error,
  onCancel,
  onSave,
}: {
  current: Assignment | null;
  collections: Collection[];
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onSave: (input: AssignmentInput, files: File[]) => Promise<void>;
}) {
  const [draft, setDraft] = useState<AssignmentInput>(() =>
    current
      ? {
          title: current.title,
          description: current.description,
          text: current.text,
          links: current.links,
          tags: current.tags,
          collection_ids: current.collection_ids,
          file_ids: current.files.map((file) => file.id),
        }
      : blank(),
  );
  const [linkText, setLinkText] = useState(draft.links.join("\n"));
  const [tagsText, setTagsText] = useState(draft.tags.join(", "));
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void onSave(
      {
        ...draft,
        title: draft.title?.trim() || null,
        description: draft.description?.trim() || null,
        text: draft.text.trim(),
        links: linkText
          .split("\n")
          .map((item) => item.trim())
          .filter(Boolean),
        tags: [
          ...new Set(
            tagsText
              .split(",")
              .map((item) => item.trim())
              .filter(Boolean),
          ),
        ],
      },
      newFiles,
    );
  };
  const hasContent = Boolean(
    draft.text.trim() || linkText.trim() || draft.file_ids.length || newFiles.length,
  );
  return (
    <form
      onSubmit={submit}
      className="grid gap-4 rounded-3xl border border-border bg-card p-5 shadow-sm"
      aria-label={current ? "Изменить учебный материал" : "Новый учебный материал"}
    >
      <div className="flex items-center justify-between gap-4">
        <h2 className="m-0 text-xl font-extrabold">
          {current ? "Редактировать материал" : "Новый материал"}
        </h2>
        <Button type="button" onClick={onCancel}>
          Закрыть
        </Button>
      </div>
      <p className="m-0 text-sm text-muted-foreground">
        Достаточно условия задания или ссылки. Название и классификация необязательны.
      </p>
      <label className={labelClass}>
        Название <span className="font-normal text-muted-foreground">(необязательно)</span>
        <input
          className={inputClass}
          maxLength={160}
          value={draft.title ?? ""}
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          placeholder="Например, Уравнения с одной переменной"
        />
      </label>
      <label className={labelClass}>
        Условие задания
        <textarea
          className={inputClass}
          rows={6}
          value={draft.text}
          onChange={(e) => setDraft({ ...draft, text: e.target.value })}
          placeholder="Запишите условие или описание материала"
        />
      </label>
      <label className={labelClass}>
        Краткое описание <span className="font-normal text-muted-foreground">(необязательно)</span>
        <textarea
          className={inputClass}
          rows={2}
          value={draft.description ?? ""}
          onChange={(e) => setDraft({ ...draft, description: e.target.value })}
        />
      </label>
      <label className={labelClass}>
        Ссылки <span className="font-normal text-muted-foreground">(по одной на строку)</span>
        <textarea
          className={inputClass}
          rows={2}
          value={linkText}
          onChange={(e) => setLinkText(e.target.value)}
          placeholder="https://…"
        />
      </label>
      <label className={labelClass}>
        Теги <span className="font-normal text-muted-foreground">(через запятую)</span>
        <input
          className={inputClass}
          value={tagsText}
          onChange={(e) => setTagsText(e.target.value)}
          placeholder="алгебра, 7 класс"
        />
      </label>
      <label className={labelClass}>
        Добавить файлы{" "}
        <span className="font-normal text-muted-foreground">
          (условия, изображения или конспекты)
        </span>
        <input
          className={inputClass}
          type="file"
          multiple
          onChange={(event) => setNewFiles(Array.from(event.target.files ?? []))}
        />
        {newFiles.length > 0 && (
          <span className="text-xs font-normal text-muted-foreground">
            Выбрано файлов: {newFiles.length}. Загрузятся при сохранении.
          </span>
        )}
      </label>
      {collections.length > 0 && (
        <fieldset className="grid gap-2 rounded-xl border p-3">
          <legend className="px-1 text-sm font-bold">Коллекции</legend>
          <div className="flex flex-wrap gap-3">
            {collections.map((collection) => (
              <label className="flex items-center gap-2 text-sm" key={collection.id}>
                <input
                  type="checkbox"
                  checked={draft.collection_ids.includes(collection.id)}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      collection_ids: event.target.checked
                        ? [...draft.collection_ids, collection.id]
                        : draft.collection_ids.filter((id) => id !== collection.id),
                    })
                  }
                />
                {collection.title}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {current && current.files.length > 0 && (
        <fieldset className="grid gap-2 rounded-xl border p-3">
          <legend className="px-1 text-sm font-bold">Приложенные файлы</legend>
          {current.files.map((file) => (
            <label key={file.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={draft.file_ids.includes(file.id)}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    file_ids: event.target.checked
                      ? [...draft.file_ids, file.id]
                      : draft.file_ids.filter((id) => id !== file.id),
                  })
                }
              />
              {file.filename}
            </label>
          ))}
        </fieldset>
      )}
      {error && (
        <p role="alert" className="m-0 text-sm font-bold text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" type="submit" disabled={busy || !hasContent}>
          {busy ? "Сохраняем…" : "Сохранить материал"}
        </Button>
        <Button type="button" onClick={onCancel} disabled={busy}>
          Отмена
        </Button>
      </div>
    </form>
  );
}

/** Рабочий личный банк UC-011. Состояния и данные получает только из API владельца. */
export function LiveAssignmentsPage({ tab }: { tab: "create" | "bank" | "mine" }) {
  const [items, setItems] = useState<Assignment[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [query, setQuery] = useState("");
  const [collectionId, setCollectionId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Assignment | null | "new">(
    tab === "create" ? "new" : null,
  );
  const [busy, setBusy] = useState(false);
  const [collectionName, setCollectionName] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [materials, folders] = await Promise.all([
        assignmentsApi.list(query, collectionId),
        assignmentsApi.collections(),
      ]);
      setItems(materials);
      setCollections(folders);
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      setLoading(false);
    }
  }, [query, collectionId]);
  useEffect(() => {
    // Запрос обновляет внешние данные при изменении фильтра.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);
  const save = async (input: AssignmentInput, files: File[]) => {
    setBusy(true);
    setEditorError(null);
    try {
      const uploaded = await Promise.all(files.map((file) => assignmentsApi.uploadFile(file)));
      const data = { ...input, file_ids: [...input.file_ids, ...uploaded.map((file) => file.id)] };
      if (editing === "new") await assignmentsApi.create(data);
      else if (editing) await assignmentsApi.update(editing.id, data);
      setEditing(null);
      await refresh();
    } catch (reason) {
      setEditorError(describeError(reason));
    } finally {
      setBusy(false);
    }
  };
  const deleteMaterial = async (id: string) => {
    setBusy(true);
    setError(null);
    try {
      await assignmentsApi.remove(id);
      setConfirmDelete(null);
      await refresh();
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      setBusy(false);
    }
  };
  const createCollection = async (event: FormEvent) => {
    event.preventDefault();
    if (!collectionName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await assignmentsApi.createCollection(collectionName.trim());
      setCollectionName("");
      await refresh();
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      setBusy(false);
    }
  };
  const deleteCollection = async (id: string) => {
    if (!window.confirm("Удалить коллекцию? Материалы останутся в банке.")) return;
    setBusy(true);
    setError(null);
    try {
      await assignmentsApi.removeCollection(id);
      if (collectionId === id) setCollectionId("");
      await refresh();
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      setBusy(false);
    }
  };
  const download = async (assignment: Assignment, file: Assignment["files"][number]) => {
    setError(null);
    try {
      const blob = await assignmentsApi.downloadFile(assignment.id, file.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.filename;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (reason) {
      setError(describeError(reason));
    }
  };
  return (
    <section className="mx-auto grid w-full max-w-6xl gap-6 p-4 pb-24 sm:p-7">
      <div className="grid gap-2">
        <span className="text-xs font-black tracking-[.16em] text-primary uppercase">
          УЧЕБНАЯ МАСТЕРСКАЯ
        </span>
        <h1 className="m-0 font-[family-name:var(--font-display)] text-3xl font-black">
          Материалы и задания
        </h1>
        <p className="m-0 text-sm text-muted-foreground">
          Ваш личный банк: сохраняйте, находите и переиспользуйте задания.
        </p>
      </div>
      <nav aria-label="Разделы банка" className="flex flex-wrap gap-2">
        {buttonLinks.map((link) => (
          <CabinetLink
            key={link.href}
            href={link.href}
            className={`rounded-xl border px-4 py-2 text-sm font-bold no-underline ${link.href === (tab === "create" ? teacherRoutes.tasksCreate : tab === "mine" ? teacherRoutes.tasksMine : teacherRoutes.tasksBank) ? "border-primary bg-primary text-primary-foreground" : "bg-card text-foreground hover:bg-secondary"}`}
          >
            {link.title}
          </CabinetLink>
        ))}
      </nav>
      {editing && (
        <MaterialEditor
          key={editing === "new" ? "new" : editing.id}
          current={editing === "new" ? null : editing}
          collections={collections}
          busy={busy}
          error={editorError}
          onCancel={() => {
            setEditing(null);
            if (tab === "create") navigate(teacherRoutes.tasksBank);
          }}
          onSave={save}
        />
      )}
      {tab === "mine" && (
        <section className="grid gap-4 rounded-3xl border bg-card p-5">
          <h2 className="m-0 text-xl font-extrabold">Коллекции</h2>
          <form onSubmit={(event) => void createCollection(event)} className="flex flex-wrap gap-2">
            <input
              aria-label="Название новой коллекции"
              className={`${inputClass} min-w-48 flex-1`}
              value={collectionName}
              onChange={(event) => setCollectionName(event.target.value)}
              placeholder="Новая коллекция"
            />
            <Button
              icon={FolderPlus}
              variant="primary"
              disabled={busy || !collectionName.trim()}
              type="submit"
            >
              Создать коллекцию
            </Button>
          </form>
          {collections.length === 0 ? (
            <p className="m-0 text-sm text-muted-foreground">
              Коллекций пока нет. Они помогают группировать материалы без вложенных папок.
            </p>
          ) : (
            <ul className="m-0 grid list-none gap-2 p-0">
              {collections.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-4 rounded-xl bg-secondary/50 px-3 py-2"
                >
                  <button
                    className="text-left text-sm font-bold text-foreground underline"
                    onClick={() => {
                      setCollectionId(item.id);
                    }}
                    type="button"
                  >
                    {item.title}
                  </button>
                  <Button
                    icon={Trash2}
                    size="sm"
                    onClick={() => void deleteCollection(item.id)}
                    disabled={busy}
                    aria-label={`Удалить коллекцию ${item.title}`}
                  >
                    Удалить
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      <section className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="m-0 text-xl font-extrabold">Личный банк</h2>
          {!editing && (
            <Button
              icon={Plus}
              variant="primary"
              onClick={() => {
                setEditorError(null);
                setEditing("new");
              }}
            >
              Новый материал
            </Button>
          )}
        </div>
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
          <label className="relative">
            <Search
              size={18}
              aria-hidden="true"
              className="absolute top-3 left-3 text-muted-foreground"
            />
            <span className="sr-only">Поиск по названию</span>
            <input
              className={`${inputClass} pl-10`}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск по названию…"
            />
          </label>
          <select
            aria-label="Фильтр по коллекции"
            className={inputClass}
            value={collectionId}
            onChange={(event) => setCollectionId(event.target.value)}
          >
            <option value="">Все коллекции</option>
            {collections.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </div>
        {error && (
          <div className="grid gap-2 rounded-xl border border-destructive bg-card p-4">
            <p className="m-0 text-sm text-destructive" role="alert">
              {error}
            </p>
            <div>
              <Button onClick={() => void refresh()}>Повторить</Button>
            </div>
          </div>
        )}
        {loading ? (
          <p role="status" className="text-sm text-muted-foreground">
            Загружаем материалы…
          </p>
        ) : items.length === 0 && !error ? (
          <div className="rounded-3xl border border-dashed bg-card p-8 text-center">
            <BookOpen className="mx-auto mb-3 text-primary" size={32} />
            <h3 className="m-0 text-lg font-extrabold">
              {query || collectionId ? "Ничего не найдено" : "Пока нет материалов"}
            </h3>
            <p className="text-sm text-muted-foreground">
              {query || collectionId
                ? "Измените запрос или фильтр."
                : "Создайте первое задание: достаточно записать условие."}
            </p>
            {!query && !collectionId && (
              <Button icon={Plus} variant="primary" onClick={() => setEditing("new")}>
                Создать материал
              </Button>
            )}
          </div>
        ) : (
          <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2">
            {items.map((item) => (
              <li
                key={item.id}
                className="grid content-between gap-4 rounded-2xl border bg-card p-5 shadow-sm"
              >
                <div className="grid gap-2">
                  <h3 className="m-0 font-[family-name:var(--font-display)] text-lg font-bold">
                    {item.title}
                  </h3>
                  {item.description && (
                    <p className="m-0 text-sm text-muted-foreground">{item.description}</p>
                  )}
                  <p className="m-0 whitespace-pre-wrap break-words text-sm">
                    {item.text.slice(0, 400)}
                    {item.text.length > 400 ? "…" : ""}
                  </p>
                  {item.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {item.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-secondary px-2 py-1 text-xs font-semibold"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                  {item.links.map((link) => (
                    <a
                      key={link}
                      href={link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="max-w-full truncate text-xs font-bold text-primary underline"
                    >
                      {link}
                    </a>
                  ))}
                  {item.files.length > 0 && (
                    <div className="grid gap-1.5">
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Paperclip size={13} aria-hidden="true" />
                        Файлы
                      </span>
                      {item.files.map((file) => (
                        <button
                          type="button"
                          key={file.id}
                          className="flex max-w-full items-center gap-1.5 truncate text-left text-xs font-semibold text-primary underline"
                          onClick={() => void download(item, file)}
                        >
                          <Download size={14} aria-hidden="true" />
                          {file.filename}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 border-t pt-3">
                  <Button
                    icon={Pencil}
                    size="sm"
                    disabled={busy}
                    onClick={() => {
                      setEditorError(null);
                      setEditing(item);
                    }}
                  >
                    Изменить
                  </Button>
                  {confirmDelete === item.id ? (
                    <>
                      <span className="self-center text-xs font-bold text-destructive">
                        Удалить окончательно?
                      </span>
                      <Button
                        size="sm"
                        disabled={busy}
                        onClick={() => void deleteMaterial(item.id)}
                      >
                        Да, удалить
                      </Button>
                      <Button size="sm" onClick={() => setConfirmDelete(null)}>
                        Нет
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
    </section>
  );
}
