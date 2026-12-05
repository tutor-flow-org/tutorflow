import {
  ChalkboardTeacher,
  Check,
  Globe,
  GraduationCap,
  SquaresFour,
  Users,
} from "@phosphor-icons/react";
import { navigate } from "../../app/router";
import { routes } from "../../config/routes";
import type { Cabinets } from "../../features/auth/api";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/kit/dropdown-menu";
import { availableCabinets, isCabinetActive } from "./navigation";
import styles from "./cabinet-theme.module.css";

const icons = { teacher: ChalkboardTeacher, student: GraduationCap, parent: Users };

export function CabinetSwitcher({
  access,
  pathname,
  className = "",
}: {
  access: Cabinets;
  pathname: string;
  className?: string;
}) {
  const items = availableCabinets(access);
  if (!items.length) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={`${styles.switcher} ${className}`}
          aria-label="Кабинеты и сайт"
        >
          <SquaresFour size={24} aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={8} className="w-60 rounded-xl p-1.5">
        <DropdownMenuLabel className="px-2.5 text-xs font-bold text-muted-foreground">
          Кабинеты
        </DropdownMenuLabel>
        {items.map((item) => {
          const Icon = icons[item.id];
          const active = isCabinetActive(pathname, item.href);
          return (
            <DropdownMenuItem
              key={item.id}
              className="gap-2.5 rounded-lg px-2.5 py-2 text-sm font-bold"
              aria-current={active ? "page" : undefined}
              onSelect={() => navigate(item.href)}
            >
              <Icon size={18} aria-hidden="true" />
              {item.label}
              {active && <Check size={16} className="ml-auto text-primary" aria-hidden="true" />}
            </DropdownMenuItem>
          );
        })}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="gap-2.5 rounded-lg px-2.5 py-2 text-sm font-bold"
          onSelect={() => navigate(routes.home)}
        >
          <Globe size={18} aria-hidden="true" />
          На сайт
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
