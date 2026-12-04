import { Check, Globe, GraduationCap, LayoutGrid, Presentation, UsersRound } from "lucide-react";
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

const icons = { teacher: Presentation, student: GraduationCap, parent: UsersRound };

export function CabinetSwitcher({
  access,
  pathname,
  className = "",
  onNavigate = navigate,
}: {
  access: Cabinets;
  pathname: string;
  className?: string;
  onNavigate?: (path: string) => void;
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
          <LayoutGrid size={21} aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={8} className="w-64 rounded-2xl p-2">
        <DropdownMenuLabel>Мои кабинеты</DropdownMenuLabel>
        {items.map((item) => {
          const Icon = icons[item.id];
          const active = isCabinetActive(pathname, item.href);
          return (
            <DropdownMenuItem
              key={item.id}
              className="min-h-11 gap-2 rounded-xl"
              aria-current={active ? "page" : undefined}
              onSelect={() => onNavigate(item.href)}
            >
              <Icon size={18} aria-hidden="true" />
              {item.label}
              {active && <Check size={16} className="ml-auto text-primary" aria-hidden="true" />}
            </DropdownMenuItem>
          );
        })}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="min-h-11 gap-2 rounded-xl"
          onSelect={() => onNavigate(routes.home)}
        >
          <Globe size={18} aria-hidden="true" />
          На сайт
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
