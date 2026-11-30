import { request, requestAll } from "../../shared/api/client";

export type GroupPrice = { amount: string; currency: "RUB" };
export type Group = {
  id: string;
  teacher_id: string;
  name: string;
  notes: string | null;
  archived: boolean;
  total_price: GroupPrice;
};
export type GroupInput = { name: string; notes: string | null };
export type GroupMember = { card_id: string; name: string; price: GroupPrice };
const groupPath = (id: string) => `/groups/${encodeURIComponent(id)}`;
const memberPath = (id: string, cardId: string) =>
  `${groupPath(id)}/members/${encodeURIComponent(cardId)}`;

/** RUB: сохраняем десятичную строку, не переводим цену в float. */
export function rubPrice(value: string): GroupPrice | null {
  const amount = value.trim().replace(",", ".");
  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(amount)) return null;
  const [whole = "0", fraction = ""] = amount.split(".");
  return {
    amount: `${whole.replace(/^0+(?=\d)/, "")}.${fraction.padEnd(2, "0")}`,
    currency: "RUB",
  };
}

export const groupsApi = {
  list: () => requestAll<Group>("/groups", { include_archived: "true" }),
  get: (id: string) => request<Group>(groupPath(id)),
  create: (input: GroupInput) => request<Group>("/groups", "POST", input),
  update: (id: string, input: Partial<GroupInput>) => request<Group>(groupPath(id), "PATCH", input),
  archive: (id: string) => request<Group>(`${groupPath(id)}/archive`, "POST"),
  restore: (id: string) => request<Group>(`${groupPath(id)}/restore`, "POST"),
  remove: (id: string) => request<void>(groupPath(id), "DELETE"),
  members: (id: string) => requestAll<GroupMember>(`${groupPath(id)}/members`),
  addMember: (id: string, cardId: string, price: GroupPrice) =>
    request<GroupMember>(`${groupPath(id)}/members`, "POST", { card_id: cardId, price }),
  updateMember: (id: string, cardId: string, price: GroupPrice) =>
    request<Pick<GroupMember, "card_id" | "price">>(memberPath(id, cardId), "PATCH", { price }),
  removeMember: (id: string, cardId: string) => request<void>(memberPath(id, cardId), "DELETE"),
};
