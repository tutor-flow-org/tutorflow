import { ApiError, request, requestAll } from "../../shared/api/client";

export type CardStatus = "active" | "archived";
export type CabinetRole = "student" | "parent";
export type TeacherCard = {
  id: string;
  name: string;
  note: string | null;
  hasStudentAccount: boolean;
  status: CardStatus;
};
export type CabinetCard = {
  id: string;
  name: string;
  teacherName: string | null;
  archived: boolean;
  subject: string | null;
};
export type CardEdit = { name?: string; note?: string | null };
export type Invitation = { id: string; expiresAt: string; welcome: string | null };
export type ParentAccess = { id: string; parentName: string | null };

type CardView = {
  id: string;
  name: string;
  notes: string | null;
  account_id: string | null;
  archived: boolean;
};
type ConnectionView = {
  card_id: string;
  teacher_name: string | null;
  archived: boolean;
  student_name?: string;
};
type InvitationView = { id: string; token: string; expires_at: string };
type PreviewView = {
  teacher_name: string | null;
  welcome: string | null;
  expires_at: string;
  student_name?: string;
};

const toCard = (view: CardView): TeacherCard => ({
  id: view.id,
  name: view.name,
  note: view.notes,
  hasStudentAccount: view.account_id !== null,
  status: view.archived ? "archived" : "active",
});
const cardPath = (id: string) => `/students/cards/${encodeURIComponent(id)}`;
export const ownPath = (role: CabinetRole) => (role === "parent" ? "/me/students" : "/me/teachers");
const invitationPath = (role: CabinetRole) =>
  role === "parent" ? "/adult-invitations" : "/student-invitations";

export function invitationUrl(token: string, kind: "invite" | "parent-invite" = "invite"): string {
  return `${window.location.origin}/${kind}#token=${encodeURIComponent(token)}`;
}
export function tokenFromHash(hash: string): string | null {
  return new URLSearchParams(hash.replace(/^#/, "")).get("token") || null;
}
export function editBody(
  card: TeacherCard,
  edit: CardEdit,
): { name?: string; notes?: string | null } | null {
  const body: { name?: string; notes?: string | null } = {};
  if (edit.name !== undefined && edit.name.trim() !== card.name) body.name = edit.name.trim();
  const notes = edit.note?.trim() || null;
  if (edit.note !== undefined && notes !== card.note) body.notes = notes;
  return Object.keys(body).length ? body : null;
}
export const studentsApi = {
  cards: async () =>
    (await requestAll<CardView>("/students/cards", { include_archived: "true" })).map(toCard),
  card: async (id: string) => toCard(await request<CardView>(cardPath(id))),
  create: async (name: string, note?: string) =>
    toCard(
      await request<CardView>("/students/cards", "POST", {
        name: name.trim(),
        notes: note?.trim() || null,
      }),
    ),
  edit: async (card: TeacherCard, edit: CardEdit) => {
    const body = editBody(card, edit);
    return body ? toCard(await request<CardView>(cardPath(card.id), "PATCH", body)) : card;
  },
  archive: async (card: TeacherCard) =>
    toCard(await request<CardView>(`${cardPath(card.id)}/archive`, "POST")),
  restore: async (card: TeacherCard) =>
    toCard(await request<CardView>(`${cardPath(card.id)}/restore`, "POST")),
  invite: async (id: string, role: CabinetRole) => {
    const view = await request<InvitationView>(
      `${cardPath(id)}/${role === "parent" ? "adult-invitations" : "invitation"}`,
      "POST",
      {},
    );
    return {
      id: view.id,
      expiresAt: view.expires_at,
      url: invitationUrl(view.token, role === "parent" ? "parent-invite" : "invite"),
    };
  },
  revokeStudentInvitation: (id: string) => request<void>(`${cardPath(id)}/invitation`, "DELETE"),
  adultInvitations: async (id: string) =>
    (
      await request<{ id: string; expires_at: string; welcome: string | null }[]>(
        `${cardPath(id)}/adult-invitations`,
      )
    ).map((view): Invitation => ({
      id: view.id,
      expiresAt: view.expires_at,
      welcome: view.welcome,
    })),
  revokeAdultInvitation: (cardId: string, id: string) =>
    request<void>(`${cardPath(cardId)}/adult-invitations/${encodeURIComponent(id)}`, "DELETE"),
  parentAccess: async (id: string) =>
    (
      await request<{ account_id: string; display_name: string | null }[]>(`${cardPath(id)}/adults`)
    ).map((view): ParentAccess => ({ id: view.account_id, parentName: view.display_name })),
  revokeParentAccess: (cardId: string, id: string) =>
    request<void>(`${cardPath(cardId)}/adults/${encodeURIComponent(id)}`, "DELETE"),
  preview: (token: string, role: CabinetRole) =>
    request<PreviewView>(`${invitationPath(role)}/preview`, "POST", { token }),
  accept: async (token: string, role: CabinetRole) => {
    const result = await request<{ card_id: string }>(`${invitationPath(role)}/accept`, "POST", {
      token,
    });
    return { role, cardId: result.card_id };
  },
  myCards: async (role: CabinetRole): Promise<CabinetCard[]> =>
    (await requestAll<ConnectionView>(ownPath(role))).map((view) => ({
      id: view.card_id,
      name: view.student_name ?? view.teacher_name ?? "",
      teacherName: view.teacher_name,
      archived: view.archived,
      subject: null,
    })),
  myCard: async (role: CabinetRole, id: string): Promise<CabinetCard> => {
    const card = (await studentsApi.myCards(role)).find((item) => item.id === id);
    if (!card) throw new ApiError(404, "student_card_not_found");
    if (role === "parent") {
      const profiles = await requestAll<{ subject: string | null }>(
        `${ownPath(role)}/${encodeURIComponent(id)}/profiles`,
      );
      return {
        ...card,
        subject:
          profiles
            .map((profile) => profile.subject)
            .filter(Boolean)
            .join(", ") || null,
      };
    }
    return card;
  },
};
export type StudentsApi = typeof studentsApi;

export type StudentsErrorCode =
  | "invitationUnavailable"
  | "alreadyAccepted"
  | "alreadyLinked"
  | "acceptConflict"
  | "openLessons"
  | "versionConflict"
  | "notFound"
  | "tooManyRequests"
  | "unauthenticated"
  | "validation"
  | "unavailable";
export function studentsErrorCode(error: unknown): StudentsErrorCode {
  if (!(error instanceof ApiError)) return "unavailable";
  switch (error.code) {
    case "invitation_invalid":
      return "invitationUnavailable";
    case "student_already_connected":
    case "adult_already_connected":
      return "alreadyLinked";
    case "authentication_required":
      return "unauthenticated";
  }
  if (error.status === 404) return "notFound";
  if (error.status === 429) return "tooManyRequests";
  if (error.status === 422) return "validation";
  return "unavailable";
}
