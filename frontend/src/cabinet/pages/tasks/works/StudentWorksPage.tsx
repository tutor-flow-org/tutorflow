import { useEffect, useState } from "react";
import { worksApi, type StudentWork, type StudentWorkDetail } from "../../../api/works";
import { describeError } from "../../../../shared/api/client";
import { Button } from "../../../ui/Button";
import { WorkContent } from "./WorkContent";
import { workStatus } from "./model";

export function StudentWorksPage({ cardId }: { cardId: string }) {
  return <StudentWorks key={cardId} cardId={cardId} />;
}

function StudentWorks({ cardId }: { cardId: string }) {
  const [now] = useState(() => Date.now());
  const [rows, setRows] = useState<StudentWork[] | null>(null);
  const [detail, setDetail] = useState<StudentWorkDetail | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    worksApi.studentList(cardId).then(
      (value) => {
        if (alive) setRows(value);
      },
      (caught) => {
        if (alive) setError(describeError(caught));
      },
    );
    return () => {
      alive = false;
    };
  }, [cardId, attempt]);
  const open = async (id: string) => {
    setBusy(true);
    setError("");
    setDetail(null);
    try {
      setDetail(await worksApi.studentDetail(cardId, id));
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="grid gap-3 rounded-2xl border bg-card p-4">
      <h2 className="text-xl font-bold">Учебные работы</h2>
      {error && (
        <div role="alert">
          <p>{error}</p>
          <Button
            onClick={() => {
              setError("");
              setAttempt((n) => n + 1);
            }}
          >
            Повторить загрузку
          </Button>
        </div>
      )}
      {!rows && !error && <p role="status">Загружаем работы…</p>}
      {rows?.length === 0 && <p>Работ пока нет.</p>}
      {rows?.map((item) => (
        <div key={item.id} className="grid gap-1 rounded-xl border p-3">
          <b>{item.title}</b>
          <span>
            {item.content_visible ? workStatus(item, now) : "Ещё не открыта"}
            {item.archived && " · Карточка в архиве"}
          </span>
          <div>
            <Button disabled={busy} onClick={() => void open(item.id)}>
              Открыть работу
            </Button>
          </div>
        </div>
      ))}
      {busy && <p role="status">Загружаем содержание…</p>}
      {detail && (
        <section className="grid gap-3 rounded-xl border p-3">
          <h3 className="font-bold">{detail.title}</h3>
          <p>
            Открытие: {new Date(detail.opens_at).toLocaleString("ru-RU")} · Срок:{" "}
            {detail.due_at ? new Date(detail.due_at).toLocaleString("ru-RU") : "без срока"}
          </p>
          <p>{detail.allow_late ? "Поздняя сдача разрешена" : "Поздняя сдача запрещена"}</p>
          {!detail.content_visible ? (
            <p>Содержимое ещё недоступно.</p>
          ) : (
            detail.items?.map((item) => (
              <WorkContent
                key={item.id}
                item={item}
                files={detail.files}
                workId={detail.id}
                cardId={cardId}
              />
            ))
          )}
          <div>
            <Button onClick={() => setDetail(null)}>Закрыть</Button>
          </div>
        </section>
      )}
    </section>
  );
}
