import { useEffect, useState, type FormEvent } from "react";
import { authApi, type Profile } from "../../../features/auth/api";
import { describeError } from "../../../shared/api/client";
import { useSession } from "../../session/SessionContext";
import { Button } from "../../ui/Button";
import { env } from "../../../config/env";
import { TeachingSettingsSection } from "./TeachingSettingsSection";
const field = "grid gap-2 text-sm font-bold";
const input = "w-full rounded-xl border bg-card px-3 py-2 text-sm";
export function LiveSettingsPage() {
  const session = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const load = () =>
    authApi.profile().then(setProfile, () => setError("Не удалось загрузить профиль."));
  useEffect(() => {
    void load();
  }, []);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const name = String(fields.get("name")).trim();
      const timezone = String(fields.get("timezone"));
      const change = {
        ...(name !== profile?.displayName ? { displayName: name } : {}),
        ...(timezone !== profile?.timezone ? { timezone } : {}),
      };
      const next = await authApi.updateProfile(change);
      setProfile(next);
      session.updateProfile?.(next);
      setEditing(false);
      setStatus("Профиль сохранён.");
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      setBusy(false);
    }
  }
  const zones = [
    ...new Set(["UTC", profile?.timezone ?? "UTC", ...Intl.supportedValuesOf("timeZone")]),
  ];
  return (
    <section className="mx-auto grid max-w-2xl gap-5 p-5">
      <h1 className="text-2xl font-black">Настройки профиля</h1>
      {error && <p role="alert">{error}</p>}
      {status && <p role="status">{status}</p>}
      {!profile ? (
        <Button onClick={() => void load()}>Загрузить профиль</Button>
      ) : (
        <div className="grid gap-4 rounded-3xl border bg-card p-5">
          {editing ? (
            <form onSubmit={(event) => void save(event)} className="grid gap-4">
              <label className={field}>
                Отображаемое имя
                <input
                  name="name"
                  className={input}
                  maxLength={120}
                  defaultValue={profile.displayName}
                />
              </label>
              <label className={field}>
                Часовой пояс
                <select name="timezone" className={input} defaultValue={profile.timezone}>
                  {zones.map((zone) => (
                    <option key={zone}>{zone}</option>
                  ))}
                </select>
              </label>
              <div className="flex gap-2">
                <Button type="submit" variant="primary" disabled={busy}>
                  Сохранить профиль
                </Button>
                <Button type="button" onClick={() => setEditing(false)}>
                  Отмена
                </Button>
              </div>
            </form>
          ) : (
            <>
              <h2 className="text-xl font-bold">{profile.displayName || "Репетитор"}</h2>
              <p>{profile.timezone}</p>
              <Button onClick={() => setEditing(true)}>Настроить профиль</Button>
            </>
          )}
        </div>
      )}
      {!env.demo && <TeachingSettingsSection />}
    </section>
  );
}
