import { useEffect, useState } from "react";
import { navigate } from "../app/router";
import { routes } from "../config/routes";
import { authApi } from "../features/auth/api";
import { SignupWizard } from "../features/signup/ui/SignupWizard";
import { useSignupWizard } from "../features/signup/ui/useSignupWizard";
import {
  studentsApi,
  studentsErrorCode,
  tokenFromHash,
  type CabinetRole,
} from "../cabinet/api/students";
import { formatInstant } from "../cabinet/model/instant";
import { Button } from "../cabinet/ui/Button";
import { Heading, Panel } from "./LearnerFrame";
import { learner } from "./learner.ru";
import type { AccountState } from "./useAccount";

const text = learner.invite;
type Preview =
  | { kind: "loading" }
  | { kind: "unavailable" }
  | { kind: "ready"; value: Awaited<ReturnType<typeof studentsApi.preview>> };

export function cardPath(role: CabinetRole, cardId: string): string {
  return `${role === "parent" ? routes.parentCabinet : routes.studentCabinet}?card=${encodeURIComponent(cardId)}`;
}

function InviteAuth({
  token,
  role,
  onSignedIn,
}: {
  token: string;
  role: CabinetRole;
  onSignedIn: (registered: boolean) => void;
}) {
  const model = useSignupWizard({
    token,
    kind: role === "parent" ? "adult" : "student",
    onSignedIn,
  });
  return <SignupWizard {...model} />;
}

function InvitationPage({
  account,
  reload,
  cabinetRole: role,
}: {
  account: AccountState;
  reload: () => Promise<void>;
  cabinetRole: CabinetRole;
}) {
  const [token] = useState(() => tokenFromHash(window.location.hash));
  const [preview, setPreview] = useState<Preview>({ kind: "loading" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!token) return;
    let active = true;
    studentsApi.preview(token, role).then(
      (value) => active && setPreview({ kind: "ready", value }),
      () => active && setPreview({ kind: "unavailable" }),
    );
    return () => {
      active = false;
    };
  }, [token, role]);

  if (!token) return <Heading title={text.unavailableTitle} text={text.missingText} />;
  if (preview.kind === "loading" || account.kind === "loading")
    return <p role="status">{learner.loading}</p>;
  if (preview.kind === "unavailable")
    return (
      <div role="alert">
        <Heading title={text.unavailableTitle} text={text.unavailableText} />
      </div>
    );
  const copy = role === "parent" ? text.parent : text.student;
  const timezone =
    account.kind === "ready"
      ? account.account.profile.timezone
      : Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const accept = async () => {
    setBusy(true);
    setError("");
    try {
      const result = await studentsApi.accept(token, role);
      await reload();
      navigate(cardPath(role, result.cardId), { replace: true });
    } catch (caught) {
      setError(learner.errors[studentsErrorCode(caught)]);
      setBusy(false);
    }
  };

  return (
    <>
      <Heading title={copy.title} text={copy.text} />
      {preview.value.teacher_name && (
        <p>
          {learner.cards.teacher}: {preview.value.teacher_name}
        </p>
      )}
      {preview.value.student_name && (
        <p>
          {text.childName}: {preview.value.student_name}
        </p>
      )}
      {preview.value.welcome && <p className="whitespace-pre-wrap">{preview.value.welcome}</p>}
      <p className="m-0 text-sm font-bold text-muted-foreground">
        {text.expires(formatInstant(preview.value.expires_at, timezone))}
      </p>
      {account.kind === "ready" ? (
        <Panel>
          <p>{text.signedInAs(account.account.profile.displayName || learner.cards.notSet)}</p>
          {error && (
            <p className="text-destructive" role="alert">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" disabled={busy} onClick={() => void accept()}>
              {text.accept}
            </Button>
            <Button
              disabled={busy}
              onClick={() =>
                void authApi
                  .logout()
                  .then(reload)
                  .catch(() => setError(learner.failed))
              }
            >
              {text.otherAccount}
            </Button>
          </div>
        </Panel>
      ) : account.kind === "anonymous" ? (
        <InviteAuth
          token={token}
          role={role}
          onSignedIn={(registered) => {
            if (registered)
              void reload().then(() =>
                navigate(role === "parent" ? routes.parentCabinet : routes.studentCabinet, {
                  replace: true,
                }),
              );
            else void reload();
          }}
        />
      ) : (
        <Panel>
          <p role="alert">{learner.failed}</p>
          <Button onClick={() => void reload()}>{learner.retry}</Button>
        </Panel>
      )}
    </>
  );
}

export function InvitePage(props: { account: AccountState; reload: () => Promise<void> }) {
  return <InvitationPage {...props} cabinetRole="student" />;
}
export function ParentInvitePage(props: { account: AccountState; reload: () => Promise<void> }) {
  return <InvitationPage {...props} cabinetRole="parent" />;
}
