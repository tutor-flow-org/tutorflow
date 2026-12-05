import { teacherRoutes } from "../../../config/routes";
import { CabinetLink } from "../../ui/CabinetLink";
import { useCallback, useEffect, useState } from "react";
import { worksApi, type TeacherWork, type WorkDetail, type WorkInput } from "../../api/works";
import { assignmentsApi } from "../../api/assignments";
import { studentsApi } from "../../api/students";
import { describeError } from "../../../shared/api/client";
import { useSession } from "../../session/SessionContext";
import { Button } from "../../ui/Button";
import { WorkForm, section, field, type WorkChoices } from "./works/WorkForm";
import { WorkDetailPanel } from "./works/WorkDetailPanel";
import { localTime, workStatus } from "./works/model";

export function LiveWorksPage() {
  const [now] = useState(() => Date.now());
  const { timezone: zone } = useSession();
  const [choices, setChoices] = useState<WorkChoices | null>(null);
  const [rows, setRows] = useState<TeacherWork[] | null>(null);
  const [detail, setDetail] = useState<WorkDetail | null>(null);
  const [batch, setBatch] = useState<TeacherWork[]>([]);
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [revision, setRevision] = useState(0);

  const load = useCallback(async () => {
    const [materials, tests, cards, groups, works] = await Promise.all([
      assignmentsApi.list(),
      worksApi.tests(),
      studentsApi.cards(),
      worksApi.groups(),
      worksApi.list(),
    ]);
    setChoices({ materials, tests, cards, groups });
    setRows(works);
    return works;
  }, []);
  useEffect(() => {
    let alive = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load().catch((caught) => {
      if (alive) setError(describeError(caught));
    });
    return () => {
      alive = false;
    };
  }, [load, attempt]);

  const open = async (id: string) => {
    const next = await worksApi.detail(id);
    const siblings = await worksApi.list({ batch_id: next.batch_id });
    setDetail(next);
    setBatch(siblings);
    setRevision((n) => n + 1);
  };
  const run = async (operation: () => Promise<void>) => {
    if (busy) return false;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await operation();
      return true;
    } catch (caught) {
      setError(describeError(caught));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const create = (input: WorkInput) =>
    run(async () => {
      const result = await worksApi.create(input);
      setMessage(`Назначено: ${result.works.length}`);
      try {
        await load();
      } catch (caught) {
        setError(describeError(caught));
      }
    });
  const change = async (
    operation: () => Promise<{
      changed?: string[];
      deleted?: string[];
      cancelled?: string[];
      unchanged: string[];
    }>,
  ) => {
    await run(async () => {
      const result = await operation();
      setMessage(
        `Изменено: ${result.changed?.length ?? 0}; удалено: ${result.deleted?.length ?? 0}; отменено: ${result.cancelled?.length ?? 0}; без изменений: ${result.unchanged.length}.`,
      );
      const next = await load();
      if (detail && next.some((item) => item.id === detail.id)) await open(detail.id);
      else setDetail(null);
    });
  };
  return (
    <section className="mx-auto grid w-full max-w-5xl gap-5 p-4 pb-24">
      <h1 className="text-3xl font-black">Назначенные работы</h1>
      <nav aria-label="Учебная мастерская" className="flex flex-wrap gap-3 text-sm font-bold">
        <CabinetLink href={teacherRoutes.tasksBank}>Материалы</CabinetLink>
        <CabinetLink href={teacherRoutes.tests}>Интерактивные тесты</CabinetLink>
        <CabinetLink href={teacherRoutes.works}>Назначенные работы</CabinetLink>
      </nav>
      {error && (
        <div role="alert" className={section}>
          <p>{error}</p>
          <div>
            <Button
              disabled={busy}
              onClick={() => {
                setError("");
                setAttempt((n) => n + 1);
              }}
            >
              Повторить загрузку
            </Button>
          </div>
        </div>
      )}
      {message && <p role="status">{message}</p>}
      {(!rows || !choices) && !error && <p role="status">Загружаем работы…</p>}
      {choices && rows && (
        <>
          <WorkForm choices={choices} zone={zone} busy={busy} onCreate={create} />
          <section className={section}>
            <h2 className="text-xl font-bold">История назначений</h2>
            <label className="grid gap-1">
              Ученик
              <select
                className={field}
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              >
                <option value="">Все ученики</option>
                {choices.cards.map((card) => (
                  <option key={card.id} value={card.id}>
                    {card.name}
                  </option>
                ))}
              </select>
            </label>
            {rows.filter((item) => !filter || item.card_id === filter).length === 0 && (
              <p>Назначений пока нет.</p>
            )}
            <ul className="grid gap-2">
              {rows
                .filter((item) => !filter || item.card_id === filter)
                .map((item) => (
                  <li key={item.id} className="grid gap-1 rounded-xl border p-3">
                    <b>{item.title}</b>
                    <span>
                      {choices.cards.find((card) => card.id === item.card_id)?.name ?? "Ученик"} ·{" "}
                      {workStatus(item, now)}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      Срок: {localTime(item.due_at, zone) || "без срока"}
                    </span>
                    <div>
                      <Button disabled={busy} onClick={() => void run(() => open(item.id))}>
                        Открыть работу
                      </Button>
                    </div>
                  </li>
                ))}
            </ul>
          </section>
          {detail && (
            <WorkDetailPanel
              key={`${detail.id}:${revision}`}
              detail={detail}
              batch={batch}
              choices={choices}
              zone={zone}
              busy={busy}
              onClose={() => setDetail(null)}
              onChange={change}
            />
          )}
        </>
      )}
    </section>
  );
}
