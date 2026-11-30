import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { type CabinetCard, type CabinetRole } from "../cabinet/api/students";
import {
  participantSchedule,
  type OwnLesson,
  type LessonState,
} from "../cabinet/api/participantSchedule";
import { LessonActions } from "./schedule/LessonActions";
import { AvailabilityPanel } from "./schedule/AvailabilityPanel";
import { lessonsText } from "../cabinet/content/lessons.ru";
import { addDays, formatLongDay } from "../cabinet/model/dates";
import { nowIn, zonedParts, zonedToUtc } from "../cabinet/model/zoned";
import { Button } from "../cabinet/ui/Button";
import { learner } from "./learner.ru";

const text = lessonsText;
export function mondayOf(date: string): string {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, day === 0 ? -6 : 1 - day);
}
export function familyState(lesson: LessonState, nowMs: number): string {
  if (lesson.cancelled || lesson.participation_cancelled) return text.outcome.cancelled;
  if (lesson.outcome === "held") return text.outcome.completed;
  if (lesson.outcome === "not_held") return learner.schedule.notHeld;
  return Date.parse(lesson.starts_at) + lesson.duration_minutes * 60_000 <= nowMs
    ? text.noMarkYet
    : text.outcome.scheduled;
}
export async function listOwnLessons(
  role: CabinetRole,
  cardIds: string[],
  from: string,
  to: string,
) {
  const pages = await Promise.all(
    cardIds.map((id) => participantSchedule.lessons(role, id, from, to)),
  );
  return pages.flat().sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
}

type Load = { kind: "loading" } | { kind: "failed" } | { kind: "ready"; lessons: OwnLesson[] };
export function LearnerSchedule({
  role,
  cards,
  timezone,
}: {
  role: CabinetRole;
  cards: CabinetCard[];
  timezone: string;
}) {
  const [nowMs] = useState(() => Date.now());
  const today = nowIn(timezone, nowMs).today;
  const [week, setWeek] = useState(() => mondayOf(today));
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let active = true;
    void participantSchedule.account().then(
      (account) => {
        if (active) setAccountId(account.id);
      },
      () => {},
    );
    return () => {
      active = false;
    };
  }, [role]);
  const ids = JSON.stringify(cards.map((card) => card.id));
  const names = new Map(cards.map((card) => [card.id, card.name]));
  useEffect(() => {
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoad((current) => (current.kind === "ready" && refresh > 0 ? current : { kind: "loading" }));
    void listOwnLessons(
      role,
      JSON.parse(ids) as string[],
      zonedToUtc(week, "00:00", timezone),
      zonedToUtc(addDays(week, 7), "00:00", timezone),
    ).then(
      (lessons) => active && setLoad({ kind: "ready", lessons }),
      () => active && setLoad({ kind: "failed" }),
    );
    return () => {
      active = false;
    };
  }, [role, ids, week, timezone, attempt, refresh]);

  return (
    <section className="grid gap-3" aria-label={text.family.title}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 font-[family-name:var(--font-display)] text-lg font-black">
          {text.family.title}
        </h2>
        <div className="flex items-center gap-1">
          <Button
            aria-label={text.family.prev}
            onClick={() => {
              setRefresh(0);
              setWeek(addDays(week, -7));
            }}
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </Button>
          <Button
            onClick={() => {
              setRefresh(0);
              setWeek(mondayOf(today));
            }}
          >
            {text.family.current}
          </Button>
          <Button
            aria-label={text.family.next}
            onClick={() => {
              setRefresh(0);
              setWeek(addDays(week, 7));
            }}
          >
            <ChevronRight size={16} aria-hidden="true" />
          </Button>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        {formatLongDay(week)} — {formatLongDay(addDays(week, 6))} · {timezone}
      </p>
      {load.kind === "loading" && <p role="status">{learner.loading}</p>}
      {load.kind === "failed" && (
        <div>
          <p role="alert">{learner.failed}</p>
          <Button onClick={() => setAttempt((n) => n + 1)}>{learner.retry}</Button>
        </div>
      )}
      {load.kind === "ready" &&
        (load.lessons.length === 0 ? (
          <p>{text.family.empty}</p>
        ) : (
          <ol className="m-0 grid list-none gap-2 p-0">
            {load.lessons.map((lesson) => {
              const start = zonedParts(lesson.starts_at, timezone);
              return (
                <li
                  key={`${lesson.card_id}:${lesson.id}`}
                  className="grid gap-1 rounded-2xl border bg-card p-4"
                >
                  <b>
                    {formatLongDay(start.date)} · {start.time}
                  </b>
                  <span>
                    {lesson.title || lesson.subject || learner.schedule.lesson} ·{" "}
                    {names.get(lesson.card_id)} ·{" "}
                    {learner.schedule.duration(lesson.duration_minutes)}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {familyState(lesson, nowMs)}
                  </span>
                  <LessonActions
                    role={role}
                    lesson={lesson}
                    zone={timezone}
                    accountId={accountId}
                    onChanged={() => setRefresh((n) => n + 1)}
                  />
                </li>
              );
            })}
          </ol>
        ))}
      {cards.map((card) => (
        <div
          key={`${role}:${card.id}:${week}`}
          className="grid gap-2 rounded-2xl border bg-card p-4"
        >
          <b>{card.name}</b>
          <AvailabilityPanel
            role={role}
            cardId={card.id}
            zone={timezone}
            from={zonedToUtc(week, "00:00", timezone)}
            to={zonedToUtc(addDays(week, 7), "00:00", timezone)}
            onChanged={() => setRefresh((n) => n + 1)}
          />
        </div>
      ))}
    </section>
  );
}
