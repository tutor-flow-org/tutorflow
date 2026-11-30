import { ApiError, clearApiContext, request } from "../../../shared/api/client";
import {
  AuthError,
  type AccountRole,
  type AuthApi,
  type AuthErrorCode,
  type InvitationKind,
  type LoginContact,
} from "./types";

const loginContact = (contact: LoginContact) => ({
  login_contact: { type: contact.type, value: contact.value },
});
const registrationPath = (token?: string, kind: InvitationKind = "student") =>
  token ? `/${kind}-invitations/registrations` : "/auth/registrations";

export function toAuthErrorCode(error: unknown): AuthErrorCode {
  if (!(error instanceof ApiError)) return "unknown";
  if (error.code === "challenge_invalid") return "invalidCode";
  if (error.code === "invalid_credentials") return "invalidCredentials";
  if (error.code === "invalid_contact") return "invalidContact";
  if (error.code === "invalid_password") return "weakPassword";
  if (error.code === "authentication_required") return "unauthenticated";
  if (error.status === 429) return "tooManyRequests";
  if (error.status === 0 || error.status >= 500) return "unavailable";
  if (error.status === 422) {
    const fields = error.fields.map((item) => item.field);
    if (fields.some((field) => field.startsWith("login_contact") || field === "contact"))
      return "invalidContact";
    if (fields.includes("password")) return "weakPassword";
    return "validation";
  }
  return "unknown";
}

async function call<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    throw new AuthError(toAuthErrorCode(error));
  }
}

type AccountView = { roles: AccountRole[] };
type ProfileView = { display_name: string | null; timezone: string | null };

const toProfile = (view: ProfileView) => ({
  displayName: view.display_name ?? "",
  timezone: view.timezone ?? "UTC",
});
const resetUnavailable = async (): Promise<never> => {
  throw new AuthError("unavailable");
};

export const httpAuthApi: AuthApi = {
  startRegistration: (contact, token, kind) =>
    call(
      async () =>
        (
          await request<{ challenge_id: string }>(
            registrationPath(token, kind),
            "POST",
            token ? { token, kind: contact.type, contact: contact.value } : loginContact(contact),
          )
        ).challenge_id,
    ),

  completeRegistration: ({ challengeId, code, password, invitationToken, invitationKind }) =>
    call(async () => {
      await request(`${registrationPath(invitationToken, invitationKind)}/complete`, "POST", {
        challenge_id: challengeId,
        code,
        password,
        ...(invitationToken ? { token: invitationToken } : {}),
      });
    }),

  login: (contact, password) =>
    call(async () => {
      await request("/auth/login", "POST", { ...loginContact(contact), password });
    }),

  startPasswordReset: resetUnavailable,
  completePasswordReset: resetUnavailable,

  cabinets: () =>
    call(async () => {
      const { roles } = await request<AccountView>("/me");
      return {
        teacherEnabled: roles.includes("teacher"),
        studentAvailable: roles.includes("student"),
        parentAvailable: roles.includes("adult"),
      };
    }),

  enableTeacherCabinet: () =>
    call(async () => {
      await request("/me/roles/teacher", "POST");
    }),

  profile: () => call(async () => toProfile(await request<ProfileView>("/me/profile"))),

  updateProfile: ({ displayName, timezone }) =>
    call(async () =>
      toProfile(
        await request<ProfileView>("/me/profile", "PATCH", {
          display_name: displayName === "" ? null : displayName,
          timezone: timezone === "" ? null : timezone,
        }),
      ),
    ),

  logout: () =>
    call(async () => {
      await request("/auth/session", "DELETE");
      clearApiContext();
    }),
};
