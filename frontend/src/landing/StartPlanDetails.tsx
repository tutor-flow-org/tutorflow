import { CalendarDays, Check, Info, X } from "lucide-react";
import { DialogClose, DialogDescription, DialogTitle } from "@/shared/ui/kit/dialog";
import { landingRedesign as text } from "../content/landing-redesign.ru";
import styles from "./StartPlanModal.module.css";

type Props = {
  plan: (typeof text.pricing.plans)[0];
  price: string;
  onSignup: () => void;
};

export function StartPlanDetails({ plan, price, onSignup }: Props) {
  return (
    <>
      <div className={styles.decor} aria-hidden="true">
        <svg className={styles.wave} viewBox="0 0 310 380" fill="none">
          <path
            d="M310 4C206 15 51 98 18 204S95 364 194 316 250 200 310 178V4Z"
            fill="#DCECFF"
            fillOpacity=".7"
          />
        </svg>
        <img
          className={styles.calendar}
          src="/landing/assets/hero-refined/calendar.webp"
          width="384"
          height="352"
          alt=""
          decoding="async"
        />
        <svg className={styles.rays} viewBox="0 0 64 64" fill="none">
          <path
            d="M13 25L19 7M28 34L43 17M38 48L57 43"
            stroke="#DAF05B"
            strokeWidth="6"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <div className={styles.closeRow}>
        <DialogClose className={styles.close} aria-label={text.close}>
          <X size={20} aria-hidden="true" />
        </DialogClose>
      </div>
      <span className={styles.eyebrow} aria-hidden="true">
        Тариф {plan.name}
      </span>
      <DialogTitle className={styles.title}>{plan.name}</DialogTitle>
      <DialogDescription className={styles.description}>{plan.description}</DialogDescription>
      <p className={styles.price}>
        <b>{price}</b>
        <span>{plan.period}</span>
      </p>
      <p className={styles.annualNote}>
        <CalendarDays size={18} aria-hidden="true" />
        <span>{plan.annualNote}</span>
      </p>
      <ul className={styles.features}>
        {plan.points.map((point) => (
          <li key={point}>
            <span className={styles.check} aria-hidden="true">
              <Check size={16} />
            </span>
            <span>{point}</span>
          </li>
        ))}
      </ul>
      <p className={styles.note}>
        <Info size={22} aria-hidden="true" />
        <span>{text.pricing.availability}</span>
      </p>
      <DialogClose asChild>
        <button
          type="button"
          className={styles.cta}
          onClick={() => requestAnimationFrame(onSignup)}
        >
          {plan.cta}
        </button>
      </DialogClose>
    </>
  );
}
