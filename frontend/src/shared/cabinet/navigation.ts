import type { Cabinets } from "../../features/auth/api";
import { routes } from "../../config/routes";

export type CabinetKind = "teacher" | "student" | "parent";

const cabinets = [
  {
    id: "teacher",
    label: "Кабинет репетитора",
    href: routes.teacherCabinet,
    flag: "teacherEnabled",
  },
  {
    id: "student",
    label: "Кабинет ученика",
    href: routes.studentCabinet,
    flag: "studentAvailable",
  },
  { id: "parent", label: "Кабинет родителя", href: routes.parentCabinet, flag: "parentAvailable" },
] as const;

/** Меню показывает только кабинеты, доступные по ответу сервера (BR-071). */
export function availableCabinets(access: Cabinets) {
  return cabinets.filter((item) => access[item.flag]);
}

export function isCabinetActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
