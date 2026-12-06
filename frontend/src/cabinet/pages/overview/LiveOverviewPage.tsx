import { useMemo, useState } from "react";
import { toScheduleLesson } from "../../api/lessons";
import { cabinet } from "../../content/cabinet.ru";
import { overviewRange, liveOverview } from "../../model/liveOverview";
import { overviewPresentation } from "../../model/overviewPresentation";
import { nowIn } from "../../model/zoned";
import { useSession } from "../../session/SessionContext";
import { StatusPanel } from "../../ui/StatusPanel";
import { Button } from "../../ui/Button";
import { useLiveSchedule } from "../schedule/live/useLiveSchedule";
import { LiveLessonSheet } from "../schedule/live/LiveLessonSheet";
import { livePeople } from "../schedule/live/livePeople";
import { MainHeading } from "./MainHeading";
import { OverviewHighlights } from "./OverviewHighlights";
import { TodayCard } from "./TodayCard";
import { AttentionCard } from "./AttentionCard";
import { WeekCard } from "./WeekCard";
import styles from "./overview.module.css";

/** Прежняя композиция кабинета; данные и действия — через рабочие адаптеры. */
export function LiveOverviewPage() {
  const { timezone, displayName } = useSession();
  const { today, now } = nowIn(timezone);
  const { state, retry, reload, apply } = useLiveSchedule(overviewRange(today), timezone);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const ready = state.kind === "ready" ? state : null;
  const lessons = useMemo(
    () => new Map((ready?.lessons ?? []).map((lesson) => [lesson.id, lesson])),
    [ready?.lessons],
  );
  const cards = useMemo(
    () => new Map((ready?.cards ?? []).map((card) => [card.id, card])),
    [ready?.cards],
  );
  const people = useMemo(() => livePeople(lessons, cards), [lessons, cards]);
  const scheduled = useMemo(
    () => (ready?.lessons ?? []).map((lesson) => toScheduleLesson(lesson, timezone)),
    [ready?.lessons, timezone],
  );
  const data = overviewPresentation(scheduled, today, now, displayName);
  const pending = liveOverview(scheduled, today, now).toMark;
  const selected = selectedId ? (lessons.get(selectedId) ?? null) : null;
  return (
    <>
      <div className={styles.page}>
        <MainHeading today={today} />
        {state.kind === "loading" ? (
          <StatusPanel tone="loading" title={cabinet.teacher.schedule.live.loading} />
        ) : state.kind === "failed" ? (
          <StatusPanel
            tone="error"
            title={cabinet.teacher.schedule.live.failed}
            action={<Button onClick={retry}>Повторить</Button>}
          />
        ) : (
          <>
            <OverviewHighlights data={data} waiting={null} freeWindowsCount={null} />
            <div className={styles.columns}>
              <TodayCard
                lessons={{ today: data.today, tomorrow: data.tomorrow }}
                today={today}
                freeWindows={[]}
                markedIds={(ready?.lessons ?? [])
                  .filter((lesson) => lesson.status === "completed" || lesson.status === "no_show")
                  .map((lesson) => lesson.id)}
                joinLabel="Подробнее"
                onOpen={setSelectedId}
                onMark={setSelectedId}
                onJoin={setSelectedId}
                personOf={(row) => {
                  const lesson = scheduled.find((lesson) => lesson.id === row.id)!;
                  return people.personOf(lesson);
                }}
              />
              <div className={styles.right}>
                <AttentionCard
                  items={data.attention}
                  onAction={() => setSelectedId(pending[0]?.id ?? null)}
                />
                <WeekCard week={data.week} today={today} showCapacity={false} />
              </div>
            </div>
            <details className="mt-5 rounded-2xl border bg-card p-4">
              <summary className="cursor-pointer font-bold">Подробнее</summary>
              <p>
                Показаны занятия из расписания. Проверка работ, финансовые показатели и
                опубликованные свободные окна подключаются отдельно.
              </p>
              {pending.map((lesson) => (
                <Button key={lesson.id} onClick={() => setSelectedId(lesson.id)}>
                  {people.personOf(lesson).name} · {lesson.date} · {lesson.start}
                </Button>
              ))}
            </details>
          </>
        )}
      </div>
      <LiveLessonSheet
        lesson={selected}
        card={selected ? (cards.get(selected.cardId) ?? null) : null}
        timeZone={timezone}
        onClose={() => setSelectedId(null)}
        onChanged={(lesson) => apply([lesson])}
        onConflict={() => void reload()}
      />
    </>
  );
}
