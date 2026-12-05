import type { ReactNode } from "react";
import { AlertCircle, CheckCircle2, LoaderCircle } from "lucide-react";
import styles from "./StatusPanel.module.css";

type Props = {
  tone?: "empty" | "loading" | "error" | "success";
  title: string;
  text?: string;
  icon?: ReactNode;
  action?: ReactNode;
};

/** Состояния интерфейса не подменяют данные и сохраняют переданный обработчик повтора. */
export function StatusPanel({ tone = "empty", title, text, icon, action }: Props) {
  const Icon = tone === "loading" ? LoaderCircle : tone === "error" ? AlertCircle : CheckCircle2;
  return (
    <div
      className={styles.panel}
      data-tone={tone}
      role={tone === "error" ? "alert" : tone === "empty" ? undefined : "status"}
      aria-busy={tone === "loading" || undefined}
    >
      {(icon || tone !== "empty") && (
        <span className={styles.icon} aria-hidden="true">
          {icon ?? <Icon size={25} />}
        </span>
      )}
      <p className={styles.title}>{title}</p>
      {text && <p className={styles.text}>{text}</p>}
      {action && <div className={styles.action}>{action}</div>}
    </div>
  );
}
