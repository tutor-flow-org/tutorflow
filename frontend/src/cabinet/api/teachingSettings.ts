import { request } from "../../shared/api/client";
import type { GroupPrice } from "./groups";

export type TeachingSettings = {
  default_price: GroupPrice | null;
  duration_minutes: number;
};

export const teachingSettingsApi = {
  get: () => request<TeachingSettings>("/me/teaching-settings"),
  update: (input: Partial<TeachingSettings>) =>
    request<TeachingSettings>("/me/teaching-settings", "PATCH", input),
};
