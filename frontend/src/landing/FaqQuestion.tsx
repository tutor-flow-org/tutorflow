import { useId, useState } from "react";
import type { LucideIcon } from "lucide-react";
import styles from "./FaqFooterBlock.module.css";

type Props = {
  question: string;
  answer: string;
  icon: LucideIcon;
  defaultOpen?: boolean;
};

export function FaqQuestion({ question, answer, icon: Icon, defaultOpen = false }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  const questionId = `${id}-question`;
  const answerId = `${id}-answer`;

  return (
    <article className={styles.item} data-open={open}>
      <button
        id={questionId}
        type="button"
        className={styles.question}
        aria-expanded={open}
        aria-controls={answerId}
        onClick={() => setOpen((value) => !value)}
      >
        <span className={styles.iconTile}>
          <Icon size={24} aria-hidden="true" />
        </span>
        <span className={styles.questionText}>{question}</span>
        <span className={styles.toggleIcon} aria-hidden="true" />
      </button>
      <div
        id={answerId}
        className={styles.answerGrid}
        data-open={open}
        role="region"
        aria-labelledby={questionId}
        aria-hidden={!open}
        inert={!open}
      >
        <div>
          <p>{answer}</p>
        </div>
      </div>
    </article>
  );
}
