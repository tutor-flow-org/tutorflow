import type { ReactNode } from "react";
import { X } from "lucide-react";
import { SheetClose, SheetContent, SheetTitle } from "../../shared/ui/kit/sheet";
import { cabinet } from "../content/cabinet.ru";
import styles from "./layout.module.css";

/** Один набор ссылок: закреплённая панель на desktop, доступный Radix-диалог на mobile. */
export function NavigationPanel({ mobile, children }: { mobile: boolean; children: ReactNode }) {
  if (!mobile)
    return (
      <aside id="cabinet-menu" className={styles.side} aria-label={cabinet.shell.menuLabel}>
        {children}
      </aside>
    );
  return (
    <SheetContent
      id="cabinet-menu"
      side="left"
      className={styles.navigationPanel}
      showCloseButton={false}
      aria-describedby={undefined}
    >
      <div className={styles.navigationHeading}>
        <SheetTitle>{cabinet.shell.menuLabel}</SheetTitle>
        <SheetClose className={styles.navigationClose} aria-label={cabinet.shell.closeMenu}>
          <X size={21} aria-hidden="true" />
        </SheetClose>
      </div>
      {children}
    </SheetContent>
  );
}
