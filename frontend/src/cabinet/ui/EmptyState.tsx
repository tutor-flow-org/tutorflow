import type { AppIcon } from "@/shared/ui/icon";
import type { ReactNode } from "react";
import { StatusPanel } from "./StatusPanel";

type Props = { title: string; text?: string; action?: ReactNode; icon?: AppIcon };

/** Пустой экран: иконка на пастельном круге задаёт настроение — «всё сделано», «ничего не найдено» (VIBE-9). */
export function EmptyState({ title, text, action, icon: Icon }: Props) {
  return (
    <StatusPanel title={title} text={text} icon={Icon && <Icon size={28} />} action={action} />
  );
}
