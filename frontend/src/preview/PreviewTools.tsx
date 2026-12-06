import { useEffect, useState } from "react";
import "./preview.css";

const endpoint = "/__cabinet_preview__/session";
type Options = { scenario: string; roles: string[] };
export default function PreviewTools() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [options, setOptions] = useState<Options | null>(null);
  useEffect(() => {
    let active = true;
    void fetch(endpoint)
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const current = (await response.json()) as Options;
        if (active) setOptions(current);
      })
      .catch(() => {
        if (active) setError("Не удалось загрузить параметры просмотра.");
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <details className="cabinet-preview-tools">
      <summary>Просмотр · тестовые данные</summary>
      <p>
        Рабочие экраны с имитацией API. Изменения хранятся в памяти Vite. Реальные данные не
        используются.
      </p>
      {options && (
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (busy) return;
            const data = new FormData(event.currentTarget);
            setBusy(true);
            setError("");
            try {
              const response = await fetch(endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  scenario: data.get("scenario"),
                  roles: data.getAll("roles"),
                }),
              });
              if (!response.ok)
                throw new Error("Выберите хотя бы один кабинет и попробуйте ещё раз.");
              window.location.reload();
            } catch (caught) {
              setError(caught instanceof Error ? caught.message : "Не удалось обновить просмотр.");
              setBusy(false);
            }
          }}
        >
          <label htmlFor="cabinet-preview-scenario">Состояние</label>
          <select
            id="cabinet-preview-scenario"
            name="scenario"
            value={options.scenario}
            onChange={(event) => setOptions({ ...options, scenario: event.target.value })}
          >
            <option value="data">С данными</option>
            <option value="empty">Пустые списки</option>
            <option value="error">Ошибка загрузки с повтором</option>
            <option value="slow">Медленная загрузка</option>
          </select>
          <fieldset>
            <legend>Доступные кабинеты</legend>
            {[
              ["teacher", "Преподаватель"],
              ["student", "Ученик"],
              ["adult", "Взрослый"],
            ].map(([value, name]) => (
              <label key={value}>
                <input
                  type="checkbox"
                  name="roles"
                  value={value}
                  checked={options.roles.includes(value!)}
                  onChange={(event) =>
                    setOptions({
                      ...options,
                      roles: event.target.checked
                        ? [...options.roles, value!]
                        : options.roles.filter((role) => role !== value),
                    })
                  }
                />
                {name}
              </label>
            ))}
          </fieldset>
          <button type="submit" disabled={busy}>
            {busy ? "Обновляем…" : "Применить и сбросить данные"}
          </button>
        </form>
      )}
      {options?.scenario === "error" && (
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError("");
            try {
              const response = await fetch(endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ recover: true }),
              });
              if (!response.ok) throw new Error();
              setOptions((await response.json()) as Options);
            } catch {
              setError("Не удалось восстановить API просмотра.");
            } finally {
              setBusy(false);
            }
          }}
        >
          Восстановить API для повтора загрузки
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      <nav aria-label="Кабинеты локального просмотра">
        <a href="/teacher">Преподаватель</a>
        <a href="/student">Ученик</a>
        <a href="/parent">Взрослый</a>
      </nav>
    </details>
  );
}
