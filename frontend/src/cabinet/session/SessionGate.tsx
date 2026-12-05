import { CloudSlash as PhCloudSlash } from "@phosphor-icons/react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { env } from "../../config/env";
import { routes } from "../../config/routes";
import { authApi, AuthError, type Cabinets, type Profile } from "../../features/auth/api";
import { LOGIN_HASH } from "../../features/signup/ui/signupStart";
import { cabinet } from "../content/cabinet.ru";
import { teacherPerson } from "../mocks/people";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { StatusPanel } from "../ui/StatusPanel";
import { SessionContext, type CabinetSession } from "./SessionContext";

const text = cabinet.session;

type State =
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "noTeacher"; profile: Profile; cabinets: Cabinets }
  | { kind: "ready"; profile: Profile; cabinets: Cabinets };

const toLogin = () => window.location.assign(`${routes.home}${LOGIN_HASH}`);

async function logout() {
  try {
    await authApi.logout();
  } finally {
    window.location.assign(routes.home);
  }
}

function Centered({ children }: { children: ReactNode }) {
  return <div className="grid min-h-screen place-items-center bg-background p-6">{children}</div>;
}

/**
 * Рабочая сборка: кабинет только с сессией и включённым кабинетом репетитора (WEB-1, IDN-15);
 * без сессии — на форму входа. Демо-сборка открывается сразу с тестовым профилем.
 */
export function SessionGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [enabling, setEnabling] = useState(false);
  const [enableFailed, setEnableFailed] = useState(false);

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      const [profile, cabinets] = await Promise.all([authApi.profile(), authApi.cabinets()]);
      setState(
        cabinets.teacherEnabled
          ? { kind: "ready", profile, cabinets }
          : { kind: "noTeacher", profile, cabinets },
      );
    } catch (error) {
      if (error instanceof AuthError && error.code === "unauthenticated") toLogin();
      else setState({ kind: "failed" });
    }
  }, []);

  useEffect(() => {
    if (env.demo) return;
    // Загрузка сессии — внешний источник; состояние выставляется после ответа сервера.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  if (env.demo) {
    const session: CabinetSession = {
      demo: true,
      displayName: teacherPerson.name,
      timezone: "Asia/Novosibirsk",
      cabinets: { teacherEnabled: true, studentAvailable: true, parentAvailable: false },
      logout: () => window.location.assign(routes.home),
    };
    return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
  }

  if (state.kind === "loading") {
    return (
      <Centered>
        <StatusPanel tone="loading" title={text.loading} />
      </Centered>
    );
  }
  if (state.kind === "failed") {
    return (
      <Centered>
        <StatusPanel
          tone="error"
          icon={<PhCloudSlash size={28} />}
          title={text.failed}
          action={<Button onClick={() => void load()}>{text.retry}</Button>}
        />
      </Centered>
    );
  }
  if (state.kind === "noTeacher") {
    const enable = async () => {
      setEnabling(true);
      setEnableFailed(false);
      try {
        await authApi.enableTeacherCabinet();
        setState({
          kind: "ready",
          profile: state.profile,
          cabinets: { ...state.cabinets, teacherEnabled: true },
        });
      } catch (error) {
        if (error instanceof AuthError && error.code === "unauthenticated") toLogin();
        else setEnableFailed(true);
      } finally {
        setEnabling(false);
      }
    };
    return (
      <Centered>
        <EmptyState
          title={text.enableTitle}
          text={text.enableText}
          action={
            <div className="grid gap-2">
              {enableFailed && (
                <p role="alert" className="text-sm text-destructive">
                  Не удалось включить кабинет. Проверьте доступ к роли репетитора.
                </p>
              )}
              <Button variant="primary" loading={enabling} onClick={() => void enable()}>
                {text.enable}
              </Button>
              {state.cabinets.studentAvailable && (
                <Button onClick={() => window.location.assign(routes.studentCabinet)}>
                  Кабинет ученика
                </Button>
              )}
              {state.cabinets.parentAvailable && (
                <Button onClick={() => window.location.assign(routes.parentCabinet)}>
                  Кабинет взрослого
                </Button>
              )}
              <Button onClick={() => void logout()}>{cabinet.shell.logout}</Button>
            </div>
          }
        />
      </Centered>
    );
  }

  const session: CabinetSession = {
    demo: false,
    displayName: state.profile.displayName || "Репетитор",
    timezone: state.profile.timezone,
    cabinets: state.cabinets,
    logout: () => void logout(),
    updateProfile: (profile) =>
      setState((current) => (current.kind === "ready" ? { ...current, profile } : current)),
  };
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}
