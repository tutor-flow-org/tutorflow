import { GraduationCap, LogOut, Menu, Presentation, UsersRound } from "lucide-react";
import type { ReactNode } from "react";
import { routes } from "../config/routes";
import { BrandMark } from "../shared/ui/BrandMark";
import { authApi } from "../features/auth/api";
import { CabinetLink } from "../cabinet/ui/CabinetLink";
import { IconButton } from "../cabinet/ui/Button";
import { cx } from "../cabinet/ui/cx";
import { initialsOf } from "../cabinet/model/newStudent";
import { NavigationPanel } from "../cabinet/layout/NavigationPanel";
import { CabinetSurface } from "../shared/cabinet/CabinetSurface";
import { CabinetSwitcher } from "../shared/cabinet/CabinetSwitcher";
import { availableCabinets, isCabinetActive } from "../shared/cabinet/navigation";
import { useCabinetMenu } from "../shared/cabinet/useCabinetMenu";
import { Sheet, SheetTrigger } from "../shared/ui/kit/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../shared/ui/kit/dropdown-menu";
import layout from "../cabinet/layout/layout.module.css";
import { learner } from "./learner.ru";
import type { Account } from "./useAccount";

async function logout() {
  try {
    await authApi.logout();
  } finally {
    window.location.assign(routes.home);
  }
}

const icons = { teacher: Presentation, student: GraduationCap, parent: UsersRound };

/** Общая навигация использует только разрешённые кабинеты; данные и действия остаются у страниц. */
export function LearnerFrame({
  account,
  pathname,
  children,
  onCabinetNavigate,
}: {
  account: Account | null;
  pathname: string;
  children: ReactNode;
  onCabinetNavigate?: (path: string) => void;
}) {
  const menu = useCabinetMenu();
  const items = account ? availableCabinets(account.cabinets) : [];
  return (
    <CabinetSurface>
      <Sheet open={menu.open} onOpenChange={menu.setOpen}>
        <div className={cx(layout.app, layout.learnerFrame, !items.length && layout.publicFrame)}>
          <a className={layout.skip} href="#cabinet-main">
            Перейти к содержимому
          </a>
          <header className={layout.top}>
            <div className={layout.topLeft}>
              {!!items.length && (
                <SheetTrigger asChild>
                  <IconButton
                    icon={Menu}
                    label="Открыть меню"
                    className={layout.burger}
                    aria-expanded={menu.open}
                    aria-controls="cabinet-menu"
                  />
                </SheetTrigger>
              )}
              <CabinetLink
                className={layout.logo}
                href={routes.home}
                aria-label={learner.homeLabel}
              >
                <BrandMark compactAt={359} />
              </CabinetLink>
              {account && (
                <CabinetSwitcher
                  access={account.cabinets}
                  pathname={pathname}
                  className={layout.apps}
                  onNavigate={onCabinetNavigate}
                />
              )}
            </div>
            {account && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className={layout.account}
                    aria-label={`Аккаунт: ${account.profile.displayName}`}
                  >
                    <span className={layout.accountName}>{account.profile.displayName}</span>
                    <span className={layout.avatarRing} aria-hidden="true">
                      {initialsOf(account.profile.displayName)}
                    </span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60 rounded-2xl p-2">
                  <DropdownMenuLabel>{account.profile.displayName}</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="min-h-11 gap-2 rounded-xl"
                    onSelect={() => void logout()}
                  >
                    <LogOut size={18} aria-hidden="true" />
                    {learner.logout}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </header>
          {!!items.length && (
            <NavigationPanel mobile={menu.mobile}>
              <span className={layout.navigationCaption}>{learner.nav.label}</span>
              <nav className={layout.nav} aria-label={learner.nav.label}>
                {items.map((item) => {
                  const Icon = icons[item.id];
                  return (
                    <CabinetLink
                      key={item.id}
                      href={item.href}
                      aria-current={isCabinetActive(pathname, item.href) ? "page" : undefined}
                      onClick={(event) => {
                        menu.close();
                        if (onCabinetNavigate) {
                          event.preventDefault();
                          onCabinetNavigate(item.href);
                        }
                      }}
                    >
                      <Icon size={20} aria-hidden="true" />
                      {item.label}
                    </CabinetLink>
                  );
                })}
                <CabinetLink href={routes.home} onClick={menu.close}>
                  На сайт
                </CabinetLink>
              </nav>
            </NavigationPanel>
          )}
          <div className={layout.main}>
            <main id="cabinet-main" tabIndex={-1}>
              {children}
            </main>
          </div>
        </div>
      </Sheet>
    </CabinetSurface>
  );
}

export function Heading({ title, text }: { title: string; text?: string }) {
  return (
    <div className="grid gap-2">
      <h1 className="m-0 font-[family-name:var(--font-display)] text-3xl leading-tight font-black tracking-tight text-balance max-[520px]:text-2xl">
        {title}
      </h1>
      {text && <p className="m-0 max-w-xl text-base font-semibold text-muted-foreground">{text}</p>}
    </div>
  );
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section className={cx("grid gap-4 rounded-2xl border bg-card p-5 sm:p-6", className)}>
      {children}
    </section>
  );
}
