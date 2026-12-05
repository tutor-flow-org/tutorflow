import type { ReactNode } from "react";
import styles from "./cabinet-theme.module.css";

/** Тема кабинетов и их порталов; лендинг использует собственную палитру. */
export function CabinetSurface({ children }: { children: ReactNode }) {
  return (
    <div className={styles.scope} data-cabinet-theme="true">
      {children}
    </div>
  );
}
