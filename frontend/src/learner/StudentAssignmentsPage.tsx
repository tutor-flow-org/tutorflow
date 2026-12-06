import { CabinetLink } from "../cabinet/ui/CabinetLink";
import { CalendarDays, Circle, Zap } from "lucide-react";
import type { CabinetCard } from "../cabinet/api/students";
import type { StudentWork } from "../cabinet/api/works";
import { StudentWorksPage } from "../cabinet/pages/tasks/works/StudentWorksPage";
import { CabinetDetails } from "../shared/cabinet/CabinetDetails";
import styles from "../cabinet/pages/student-tasks/student-tasks.module.css";

export function StudentAssignmentsPage({
  cards,
  works,
}: {
  cards: CabinetCard[];
  works: StudentWork[];
}) {
  return (
    <div className={styles.root}>
      <header className={styles.header}>
        <div className={styles.heading}>
          <h1>Задания</h1>
          <p>Работы, которые выдал преподаватель</p>
        </div>
        <dl className={styles.metrics} aria-label="Сводка заданий">
          {[
            {
              label: "Выдано",
              value: works.filter((work) => !work.cancelled_at).length,
              Icon: Zap,
              tone: styles.activeMetric,
            },
            { label: "На проверке", value: "—", Icon: CalendarDays, tone: styles.deadlineMetric },
            { label: "Проверено", value: "—", Icon: Circle, tone: styles.notStartedMetric },
          ].map(({ label, value, Icon, tone }) => (
            <div key={label} className={`${styles.metric} ${tone}`}>
              <Icon size={21} aria-hidden="true" />
              <dt>{label}</dt>
              <dd data-empty={value === "—" || undefined}>{value}</dd>
            </div>
          ))}
        </dl>
        <picture className={styles.art}>
          <source
            srcSet="/student-tasks/checklist-600.webp 600w, /student-tasks/checklist.webp 1000w"
            sizes="(max-width: 1279px) 260px, 350px"
            type="image/webp"
          />
          <img
            src="/student-tasks/checklist.webp"
            width="1000"
            height="667"
            alt=""
            decoding="async"
          />
        </picture>
      </header>
      {works
        .filter((work) => !work.cancelled_at)
        .map((work) => (
          <section className={styles.card} key={work.id}>
            <div className={styles.cardHead}>
              <h2>{work.title}</h2>
              <p>{work.content_visible ? "Работа доступна" : "Откроется позже"}</p>
            </div>
            <p className={styles.meta}>
              {work.due_at
                ? `Срок: ${new Date(work.due_at).toLocaleDateString("ru-RU")}`
                : "Без срока"}
            </p>
            <CabinetLink
              href={`/student?card=${encodeURIComponent(work.card_id)}`}
              className="text-sm font-bold text-primary"
            >
              Подробнее
            </CabinetLink>
          </section>
        ))}
      {works.length === 0 && (
        <section className={styles.card}>
          <h2>Работ пока нет</h2>
          <p>Здесь появятся задания от преподавателя.</p>
        </section>
      )}
      {cards.map((card) => (
        <CabinetDetails
          key={card.id}
          title={`Подробнее: работы от ${card.teacherName || "преподавателя"}`}
        >
          <StudentWorksPage cardId={card.id} />
        </CabinetDetails>
      ))}
    </div>
  );
}
