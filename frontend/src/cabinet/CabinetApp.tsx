import { useEffect, type ReactNode } from "react";
import { env } from "../config/env";
import { teacherRoutes, studentRoutes } from "../config/routes";
import { CabinetShell } from "./layout/CabinetShell";
import { ExamPage } from "./pages/ExamPage";
import { FinancePage } from "./pages/finance/FinancePage";
import { LiveGroupsPage } from "./pages/groups/LiveGroupsPage";
import { HomeworkPage } from "./pages/HomeworkPage";
import { MaterialsPage } from "./pages/learn/MaterialsPage";
import { LiveOverviewPage } from "./pages/overview/LiveOverviewPage";
import { OverviewPage } from "./pages/overview/OverviewPage";
import { ProgressPage } from "./pages/ProgressPage";
import { ReviewPage } from "./pages/ReviewPage";
import { LiveSchedulePage } from "./pages/schedule/live/LiveSchedulePage";
import { SchedulePage } from "./pages/schedule/SchedulePage";
import { StudentHomePage } from "./pages/StudentHomePage";
import { LiveStudentsPage } from "./pages/students/live/LiveStudentsPage";
import { StudentsPage } from "./pages/students/StudentsPage";
import { TasksPage } from "./pages/TasksPage";
import { LiveTestsPage } from "./pages/tasks/LiveTestsPage";
import { LiveWorksPage } from "./pages/tasks/LiveWorksPage";
import { LiveAssignmentsPage } from "./pages/tasks/LiveAssignmentsPage";
import { TrainerPage } from "./pages/TrainerPage";
import { LiveSettingsPage } from "./pages/settings/LiveSettingsPage";
import { SessionGate } from "./session/SessionGate";
import { WorkingSectionPlaceholder } from "./pages/WorkingSectionPlaceholder";
import { SoonPage } from "./session/SoonPage";
import { CabinetSurface } from "../shared/cabinet/CabinetSurface";

// Разделы без маршрутов API: в демо-сборке — тестовые данные, в рабочей — «скоро» (INF-7.2, ADR интерфейса).
const demoOnly = (screen: ReactNode, section: "finance" | "tasks" | "review" | "student") => () =>
  env.demo ? screen : <SoonPage section={section} />;

const screens: Record<string, () => ReactNode> = {
  [teacherRoutes.tests]: () => (env.demo ? <TasksPage tab="mine" /> : <LiveTestsPage />),
  [teacherRoutes.works]: () => (env.demo ? <TasksPage tab="mine" /> : <LiveWorksPage />),
  [teacherRoutes.settings]: () => <LiveSettingsPage />,
  [teacherRoutes.overview]: () => (env.demo ? <OverviewPage /> : <LiveOverviewPage />),
  [teacherRoutes.schedule]: () => (env.demo ? <SchedulePage /> : <LiveSchedulePage />),
  [teacherRoutes.students]: () => (env.demo ? <StudentsPage /> : <LiveStudentsPage />),
  [teacherRoutes.groups]: () => (env.demo ? <StudentsPage /> : <LiveGroupsPage />),
  [teacherRoutes.tasksCreate]: () =>
    env.demo ? <TasksPage tab="create" /> : <LiveAssignmentsPage tab="create" />,
  [teacherRoutes.tasksBank]: () =>
    env.demo ? <TasksPage tab="bank" /> : <LiveAssignmentsPage tab="bank" />,
  [teacherRoutes.tasksMine]: () =>
    env.demo ? <TasksPage tab="mine" /> : <LiveAssignmentsPage tab="mine" />,
  [teacherRoutes.review]: () =>
    env.demo ? <ReviewPage /> : <WorkingSectionPlaceholder section="review" />,
  [teacherRoutes.finance]: () =>
    env.demo ? <FinancePage /> : <WorkingSectionPlaceholder section="finance" />,
  [studentRoutes.home]: demoOnly(<StudentHomePage />, "student"),
  [studentRoutes.tasks]: demoOnly(<HomeworkPage />, "student"),
  [studentRoutes.materials]: demoOnly(<MaterialsPage />, "student"),
  [studentRoutes.trainer]: demoOnly(<TrainerPage />, "student"),
  [studentRoutes.exam]: demoOnly(<ExamPage />, "student"),
  [studentRoutes.progress]: demoOnly(<ProgressPage />, "student"),
};

export function isCabinetPath(pathname: string) {
  return pathname in screens;
}

export function CabinetApp({ pathname }: { pathname: string }) {
  useEffect(() => {
    const previous = document.title;
    document.title = "TutorFlow — кабинет";
    return () => {
      document.title = previous;
    };
  }, []);

  const screen = screens[pathname];
  return (
    <CabinetSurface>
      <SessionGate>
        <CabinetShell pathname={pathname}>{screen?.()}</CabinetShell>
      </SessionGate>
    </CabinetSurface>
  );
}
