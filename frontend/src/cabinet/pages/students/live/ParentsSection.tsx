import { useCallback, useEffect, useState } from "react";
import {
  studentsApi,
  studentsErrorCode,
  type ParentAccess,
  type Invitation,
  type TeacherCard,
  type CabinetRole,
} from "../../../api/students";
import { cabinet } from "../../../content/cabinet.ru";
import { Button } from "../../../ui/Button";
import { useNotifier } from "../../../ui/Notifications";
import { StudentEmpty, StudentSection } from "../StudentSection";
import { LinkField } from "./LinkField";
import { formatInstant } from "../../../model/instant";
import { useSession } from "../../../session/SessionContext";

const text = cabinet.teacher.live;
const parents = text.sheet.parents;
type Data = { access: ParentAccess[]; invitations: Invitation[] };

export function ParentsSection({ card }: { card: TeacherCard }) {
  const { notify } = useNotifier();
  const { timezone } = useSession();
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [link, setLink] = useState<{ role: CabinetRole; url: string; expiresAt: string } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [access, invitations] = await Promise.all([
        studentsApi.parentAccess(card.id),
        studentsApi.adultInvitations(card.id),
      ]);
      setData({ access, invitations });
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [card.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const run = async (operation: () => Promise<unknown>, done?: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await operation();
      if (done) notify(done);
      await load();
    } catch (error) {
      notify(text.errors[studentsErrorCode(error)]);
    } finally {
      setBusy(false);
    }
  };

  const invite = (role: CabinetRole) =>
    run(async () => {
      const result = await studentsApi.invite(card.id, role);
      setLink({ role, url: result.url, expiresAt: result.expiresAt });
    });

  return (
    <StudentSection title={parents.connectionsTitle}>
      {failed ? (
        <p role="alert">
          {text.failed} <Button onClick={() => void load()}>{text.retry}</Button>
        </p>
      ) : !data ? (
        <p role="status">{text.loading}</p>
      ) : (
        <>
          {data.access.length === 0 && <StudentEmpty text={parents.empty} />}
          <ul className="m-0 grid list-none gap-2 p-0">
            {data.access.map((access) => (
              <li
                key={access.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary/60 px-3.5 py-2.5"
              >
                <b>{access.parentName || parents.unnamed}</b>
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    void run(
                      () => studentsApi.revokeParentAccess(card.id, access.id),
                      parents.revoked,
                    )
                  }
                >
                  {parents.revoke}
                </Button>
              </li>
            ))}
            {data.invitations.map((invitation) => (
              <li
                key={invitation.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary/60 px-3.5 py-2.5"
              >
                <span>
                  {parents.unnamedApplication} ·{" "}
                  {text.invite.expires(formatInstant(invitation.expiresAt, timezone))}
                </span>
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await studentsApi.revokeAdultInvitation(card.id, invitation.id);
                      setLink(null);
                    }, text.invitations.revoked)
                  }
                >
                  {parents.revokeLink}
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
      {card.status === "active" && (
        <div className="grid gap-2">
          {!card.hasStudentAccount && (
            <div className="flex flex-wrap gap-2">
              <Button disabled={busy} onClick={() => void invite("student")}>
                {text.inviteStudent}
              </Button>
              <Button
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await studentsApi.revokeStudentInvitation(card.id);
                    setLink(null);
                  }, text.invitations.revoked)
                }
              >
                {text.invitations.revoke}
              </Button>
            </div>
          )}
          <span>
            <Button
              disabled={busy || !data || data.access.length + data.invitations.length >= 2}
              onClick={() => void invite("parent")}
            >
              {text.inviteParent}
            </Button>
          </span>
          {link && (
            <>
              <LinkField
                url={link.url}
                label={link.role === "parent" ? parents.linkLabel : text.invite.linkLabel}
              />
              <p className="text-sm text-muted-foreground">
                {text.invite.expires(formatInstant(link.expiresAt, timezone))}. {text.invite.once}
              </p>
            </>
          )}
        </div>
      )}
    </StudentSection>
  );
}
