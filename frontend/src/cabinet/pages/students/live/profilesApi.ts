import { request, requestAll } from "../../../../shared/api/client";
export type ProfileInput = {
  price: { amount: string; currency: "RUB" };
  subject: string | null;
  level: string | null;
  goal: string | null;
  duration: string | null;
  description: string | null;
};
export type LearningProfile = ProfileInput & { id: string; card_id: string };
const cardPath = (id: string) => `/students/cards/${encodeURIComponent(id)}`;
const path = (id: string) => `${cardPath(id)}/profiles`;
export function profilePrice(raw: string): ProfileInput["price"] | null {
  const amount = raw.trim().replace(",", ".");
  return /^\d{1,10}(?:\.\d{1,2})?$/.test(amount) ? { amount, currency: "RUB" } : null;
}
export const profilesApi = {
  list: (id: string) => requestAll<LearningProfile>(path(id)),
  create: (id: string, input: ProfileInput) => request<LearningProfile>(path(id), "POST", input),
  update: (id: string, profileId: string, input: ProfileInput) =>
    request<LearningProfile>(`${path(id)}/${encodeURIComponent(profileId)}`, "PUT", input),
  remove: (id: string, profileId: string) =>
    request<void>(`${path(id)}/${encodeURIComponent(profileId)}`, "DELETE"),
  removeCard: (id: string) => request<void>(cardPath(id), "DELETE"),
};
