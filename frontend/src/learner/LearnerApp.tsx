import { authApi } from "../features/auth/api";
import { CabinetSurface } from "../shared/cabinet/CabinetSurface";
import { CabinetShell } from "../cabinet/layout/CabinetShell";
import { SessionContext } from "../cabinet/session/SessionContext";
import { StudentCabinetPage } from "./StudentCabinetPage";
import { MyCardsPage } from "./MyCardsPage";
import { useEffect } from "react";
import { routes } from "../config/routes";
import { LOGIN_HASH } from "../features/signup/ui/signupStart";
import { InvitePage, ParentInvitePage } from "./InvitePage";
import { LearnerFrame, Panel } from "./LearnerFrame";
import { learner } from "./learner.ru";
import { useAccount } from "./useAccount";
import { Button } from "../cabinet/ui/Button";
import { NotificationsProvider } from "../cabinet/ui/Notifications";

type Page = "invite" | "parentInvite" | "student" | "parent";

/** Страницы рабочей сборки для ученика и родителя; в демо их нет — там кабинет ученика на тестовых данных. */
export function learnerPageOf(pathname: string): Page | null {
  if (pathname === routes.invite) return "invite";
  if (pathname === routes.parentInvite) return "parentInvite";
  if (pathname === routes.studentCabinet || pathname.startsWith(`${routes.studentCabinet}/`))
    return "student";
  if (pathname === routes.parentCabinet) return "parent";
  return null;
}

export function LearnerApp({ pathname, page }: { pathname: string; page: Page }) {
  const { state, reload } = useAccount();
  const cabinetPage = page === "student" || page === "parent";

  useEffect(() => {
    // Кабинету нужна сессия: без неё — на форму входа, как у кабинета репетитора.
    if (cabinetPage && state.kind === "anonymous")
      window.location.assign(`${routes.home}${LOGIN_HASH}`);
  }, [cabinetPage, state.kind]);

  useEffect(() => {
    const previous = document.title;
    document.title = "TutorFlow";
    return () => {
      document.title = previous;
    };
  }, []);

  const account = state.kind === "ready" ? state.account : null;

  const content = () => {
    if (page === "invite") return <InvitePage account={state} reload={reload} />;
    if (page === "parentInvite") return <ParentInvitePage account={state} reload={reload} />;
    if (state.kind === "failed") {
      return (
        <Panel>
          <p className="m-0 text-base font-semibold" role="alert">
            {learner.failed}
          </p>
          <span>
            <Button onClick={() => void reload()}>{learner.retry}</Button>
          </span>
        </Panel>
      );
    }
    if (state.kind !== "ready") {
      return (
        <p className="m-0 py-10 text-center text-sm font-bold text-muted-foreground" role="status">
          {learner.loading}
        </p>
      );
    }
    if (
      !(page === "student"
        ? state.account.cabinets.studentAvailable
        : state.account.cabinets.parentAvailable)
    ) {
      return (
        <Panel>
          <p role="alert">{learner.cards.noRole}</p>
        </Panel>
      );
    }
    if (page === "parent")
      return <MyCardsPage cabinetRole="parent" timezone={state.account.profile.timezone} />;
    return (
      <StudentCabinetPage
        pathname={pathname}
        role={page}
        displayName={state.account.profile.displayName}
        timezone={state.account.profile.timezone}
      />
    );
  };

  if (cabinetPage) {
    if (!account)
      return (
        <NotificationsProvider>
          <CabinetSurface>
            <div className="mx-auto max-w-3xl p-6">{content()}</div>
          </CabinetSurface>
        </NotificationsProvider>
      );
    return (
      <SessionContext.Provider
        value={{
          demo: false,
          displayName: account.profile.displayName || (page === "parent" ? "Родитель" : "Ученик"),
          timezone: account.profile.timezone,
          cabinets: account.cabinets,
          logout: () => {
            void authApi.logout().finally(() => window.location.assign(routes.home));
          },
        }}
      >
        <CabinetSurface>
          <CabinetShell pathname={pathname}>{content()}</CabinetShell>
        </CabinetSurface>
      </SessionContext.Provider>
    );
  }

  return (
    <NotificationsProvider>
      <LearnerFrame account={account} pathname={pathname}>
        {content()}
      </LearnerFrame>
    </NotificationsProvider>
  );
}
