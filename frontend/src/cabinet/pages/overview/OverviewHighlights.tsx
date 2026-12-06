import { CalendarDays, ClipboardCheck, Clock3 } from "lucide-react";
import { teacherRoutes } from "../../../config/routes";
import { cabinet } from "../../content/cabinet.ru";
import type { TeacherOverview } from "../../mocks/types";
import { CabinetLink } from "../../ui/CabinetLink";
import styles from "./overview.module.css";

const text = cabinet.teacher.overview.stats;

export function OverviewHighlights({
  data,
  waiting,
  freeWindowsCount = data.week.freeWindows.length,
}: {
  data: TeacherOverview;
  waiting: number | null;
  freeWindowsCount?: number | null;
}) {
  const left = data.today.filter((row) => !row.past).length;
  const metrics = [
    {
      label: text.today,
      value: data.today.length,
      note: text.todayNote(left),
      icon: CalendarDays,
      href: teacherRoutes.schedule,
    },
    {
      label: text.review,
      value: waiting,
      note: text.reviewNote,
      icon: ClipboardCheck,
      href: teacherRoutes.review,
    },
    {
      label: text.windows,
      value: freeWindowsCount,
      note: text.windowsNote,
      icon: Clock3,
      href: teacherRoutes.schedule,
    },
  ];
  return (
    <div className={styles.metrics}>
      {metrics.map(({ label, value, note, icon: Icon, href }) => (
        <CabinetLink key={label} href={href} className={styles.metric}>
          <span className={styles.metricIcon}>
            <Icon aria-hidden="true" />
          </span>
          <span>
            <span className={styles.metricLabel}>{label}</span>
            <span className={styles.metricValue}>
              <b>{value ?? "—"}</b>
              <small>/ {value === null ? "Данные пока недоступны" : note}</small>
            </span>
          </span>
        </CabinetLink>
      ))}
    </div>
  );
}
