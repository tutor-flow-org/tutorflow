import { useEffect, useState, type FormEvent } from "react";
import { describeError } from "../../../shared/api/client";
import { rubPrice } from "../../api/groups";
import { teachingSettingsApi, type TeachingSettings } from "../../api/teachingSettings";
import { Button } from "../../ui/Button";

export function TeachingSettingsSection() {
  const [settings, setSettings] = useState<TeachingSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const load = async () => {
    setBusy(true);
    setError("");
    try {
      setSettings(await teachingSettingsApi.get());
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!settings || busy) return;
    const fields = new FormData(event.currentTarget);
    const raw = String(fields.get("price")).trim();
    const price = raw ? rubPrice(raw) : null;
    const duration = Number(fields.get("duration"));
    if ((raw && !price) || !Number.isInteger(duration) || duration < 5 || duration > 480) {
      setError("Введите корректную цену и длительность от 5 до 480 минут.");
      return;
    }
    setBusy(true);
    setError("");
    setStatus("");
    try {
      setSettings(
        await teachingSettingsApi.update({
          ...(price?.amount !== settings.default_price?.amount ? { default_price: price } : {}),
          ...(duration !== settings.duration_minutes ? { duration_minutes: duration } : {}),
        }),
      );
      setStatus("Настройки занятий сохранены.");
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section aria-label="Настройки занятий" className="grid gap-4 rounded-3xl border bg-card p-5">
      <h2 className="text-xl font-bold">Настройки занятий</h2>
      {error && <p role="alert">{error}</p>}
      {status && <p role="status">{status}</p>}
      {!settings ? (
        <Button disabled={busy} onClick={() => void load()}>
          {busy ? "Загрузка…" : "Загрузить настройки занятий"}
        </Button>
      ) : (
        <form
          key={JSON.stringify(settings)}
          className="grid gap-3"
          onSubmit={(event) => void save(event)}
        >
          <label className="grid gap-1 text-sm font-bold">
            Стоимость по умолчанию, ₽
            <input
              name="price"
              inputMode="decimal"
              className="rounded-xl border bg-card p-2"
              defaultValue={settings.default_price?.amount ?? ""}
            />
            <span className="font-normal text-muted-foreground">
              Пустое поле — без цены по умолчанию. 0 — бесплатное занятие.
            </span>
          </label>
          <label className="grid gap-1 text-sm font-bold">
            Длительность по умолчанию, мин
            <input
              name="duration"
              type="number"
              min={5}
              max={480}
              step={1}
              required
              className="rounded-xl border bg-card p-2"
              defaultValue={settings.duration_minutes}
            />
          </label>
          <Button type="submit" disabled={busy} variant="primary">
            Сохранить настройки занятий
          </Button>
        </form>
      )}
    </section>
  );
}
