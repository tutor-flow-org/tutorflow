import { request } from "../../shared/api/client";
export type CalendarBlock = {
  id: string;
  starts_at: string;
  timezone: string;
  duration_minutes: number;
};
const path = "/me/calendar-blocks";
export const calendarBlocksApi = {
  list: async () => {
    const result: CalendarBlock[] = [];
    let after: CalendarBlock | undefined;
    for (;;) {
      const query = new URLSearchParams({ limit: "100" });
      if (after) {
        query.set("after_start", after.starts_at);
        query.set("after_id", after.id);
      }
      const page = await request<CalendarBlock[]>(`${path}?${query}`);
      result.push(...page);
      if (page.length < 100) return result;
      after = page.at(-1);
    }
  },
  create: (local_start: string, duration_minutes: number, request_id: string) =>
    request<CalendarBlock>(path, "POST", { local_start, duration_minutes, request_id }),
  update: (id: string, local_start: string, duration_minutes: number) =>
    request<CalendarBlock>(`${path}/${encodeURIComponent(id)}`, "PUT", {
      local_start,
      duration_minutes,
    }),
  remove: (id: string) => request<void>(`${path}/${encodeURIComponent(id)}`, "DELETE"),
};
