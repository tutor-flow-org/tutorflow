import type { ReactNode } from "react";
import { Sheet } from "../../shared/ui/kit/sheet";
import { useCabinetMenu } from "../../shared/cabinet/useCabinetMenu";
import { cabinet } from "../content/cabinet.ru";
import { PrintHost } from "../pages/tasks/PrintSheet";
import { NotificationsProvider } from "../ui/Notifications";
import { studentRoutes, teacherRoutes } from "../../config/routes";
import { cx } from "../ui/cx";
import { roleOfPath } from "./roleOfPath";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import styles from "./layout.module.css";

export function CabinetShell({
  pathname,
  children,
  onCabinetNavigate,
}: {
  pathname: string;
  children: ReactNode;
  onCabinetNavigate?: (path: string) => void;
}) {
  const menu = useCabinetMenu();
  const role = roleOfPath(pathname);
  const isStudentHome = pathname === studentRoutes.home;
  const isStudio = [
    teacherRoutes.tasksCreate,
    teacherRoutes.tasksBank,
    teacherRoutes.tasksMine,
    teacherRoutes.tests,
    teacherRoutes.works,
    teacherRoutes.review,
  ].some((path) => pathname === path);

  return (
    <NotificationsProvider>
      <Sheet open={menu.open} onOpenChange={menu.setOpen}>
        <div
          className={cx(
            styles.app,
            (pathname === teacherRoutes.overview ||
              pathname === teacherRoutes.schedule ||
              pathname === teacherRoutes.students ||
              pathname === teacherRoutes.groups ||
              pathname === teacherRoutes.finance ||
              isStudio) &&
              styles.home,
            pathname === teacherRoutes.schedule && styles.schedule,
            pathname === teacherRoutes.students && styles.students,
            pathname === teacherRoutes.finance && styles.finance,
            isStudio && styles.studio,
            role === "student" && styles.student,
            isStudentHome && styles.studentMain,
          )}
        >
          <a className={styles.skip} href="#cabinet-main">
            {cabinet.shell.skip}
          </a>
          <Topbar
            role={role}
            pathname={pathname}
            onCabinetNavigate={onCabinetNavigate}
            menuOpen={menu.open}
          />
          <Sidebar role={role} pathname={pathname} mobile={menu.mobile} onClose={menu.close} />
          <div className={styles.main}>
            <main id="cabinet-main" tabIndex={-1}>
              {children}
            </main>
          </div>
        </div>
      </Sheet>
      <PrintHost />
    </NotificationsProvider>
  );
}
