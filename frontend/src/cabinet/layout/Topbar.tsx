import { CaretDown, Crown, Lifebuoy, List, SignOut } from "@phosphor-icons/react";
import { navigate } from "../../app/router";
import { env } from "../../config/env";
import { routes, teacherRoutes } from "../../config/routes";
import { BrandMark } from "../../shared/ui/BrandMark";
import { cabinet, type Role } from "../content/cabinet.ru";
import { studentPerson, teacherPerson } from "../mocks/people";
import { initialsOf } from "../model/newStudent";
import { useSession } from "../session/SessionContext";
import { Avatar } from "../ui/Avatar";
import { CabinetLink } from "../ui/CabinetLink";
import { IconButton } from "../ui/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/kit/dropdown-menu";
import styles from "./layout.module.css";
import { CabinetSwitcher } from "../../shared/cabinet/CabinetSwitcher";
import { SheetTrigger } from "../../shared/ui/kit/sheet";

const text = cabinet.shell;
const itemClass = "gap-2.5 rounded-lg px-2.5 py-2 text-sm font-bold";

type Props = {
  role: Role;
  pathname: string;
  menuOpen: boolean;
  onCabinetNavigate?: (path: string) => void;
};

/**
 * Верхняя панель на всю ширину (VIBE-12): слева логотип и меню кабинетов, справа «Помощь»,
 * плашка тарифа (в демо у репетитора) и аватар с меню аккаунта — имя, роль, «Выйти».
 */
export function Topbar({ role, pathname, menuOpen, onCabinetNavigate }: Props) {
  const session = useSession();
  // В рабочей сборке репетитор — вошедший пользователь; ученик в шапке бывает только в демо.
  const person =
    role === "teacher" && !session.demo
      ? {
          name: session.displayName,
          initials: initialsOf(session.displayName),
          color: teacherPerson.color,
          roleLabel: text.teacherRole,
        }
      : role === "teacher"
        ? teacherPerson
        : studentPerson;
  const help = env.supportUrl ?? `${routes.home}#faq`;

  return (
    <header className={styles.top}>
      <div className={styles.topLeft}>
        <SheetTrigger asChild>
          <IconButton
            icon={List}
            label={menuOpen ? text.closeMenu : text.openMenu}
            className={styles.burger}
            aria-expanded={menuOpen}
            aria-controls="cabinet-menu"
          />
        </SheetTrigger>
        <CabinetLink className={styles.logo} href={routes.home} aria-label={text.homeLabel}>
          <BrandMark compactAt={359} />
        </CabinetLink>
        <span className={styles.divider} aria-hidden="true" />
        <CabinetSwitcher
          className={styles.apps}
          pathname={pathname}
          onNavigate={onCabinetNavigate}
          access={
            session.cabinets ?? {
              teacherEnabled: true,
              studentAvailable: session.demo,
              parentAvailable: false,
            }
          }
        />
      </div>

      <div className={styles.me}>
        <a
          className={styles.help}
          href={help}
          aria-label={text.help}
          {...(env.supportUrl ? { target: "_blank", rel: "noreferrer" } : {})}
        >
          <Lifebuoy size={24} aria-hidden="true" />
          <span>{text.help}</span>
        </a>
        {session.demo && role === "teacher" && (
          <span className={styles.plan} title={text.planLabel} aria-label={text.planLabel}>
            <Crown size={20} weight="fill" aria-hidden="true" />
            {text.plan}
          </span>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className={styles.account} aria-label={text.account(person.name)}>
              <CaretDown size={18} weight="bold" className={styles.chevron} aria-hidden="true" />
              <span className={styles.avatarRing}>
                <Avatar initials={person.initials} color={person.color} />
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={8} className="w-60 rounded-xl p-1.5">
            <DropdownMenuLabel className="grid gap-0.5 px-2.5 py-2">
              <b className="text-sm font-extrabold">{person.name}</b>
              <span className="text-xs font-semibold text-muted-foreground">
                {person.roleLabel}
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {!env.demo && (
              <DropdownMenuItem
                className={itemClass}
                onSelect={() => navigate(teacherRoutes.settings)}
              >
                Настройки профиля
              </DropdownMenuItem>
            )}
            <DropdownMenuItem className={itemClass} onSelect={session.logout}>
              <SignOut size={18} aria-hidden="true" />
              {text.logout}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
