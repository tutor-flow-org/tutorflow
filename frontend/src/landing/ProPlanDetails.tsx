import { CalendarDays, X } from "lucide-react";
import { DialogClose, DialogDescription, DialogTitle } from "@/shared/ui/kit/dialog";
import { landingRedesign as text } from "../content/landing-redesign.ru";
import styles from "./ProPlanModal.module.css";

type Props = {
  plan: (typeof text.pricing.plans)[1];
  price: string;
  showAnnualNote: boolean;
  onSignup: () => void;
};

export function ProPlanDetails({ plan, price, showAnnualNote, onSignup }: Props) {
  return (
    <>
      <div className={styles.closeRow}>
        <DialogClose className={styles.close} aria-label={text.close}>
          <X size={21} aria-hidden="true" />
        </DialogClose>
      </div>
      <DialogTitle className={styles.title}>
        {plan.name}
        <svg
          className={styles.titleStars}
          viewBox="0 0 44 44"
          fill="none"
          aria-hidden="true"
          focusable="false"
        >
          <path
            d="M16 3C18 3 18 11 21 13S30 14 30 17 23 19 21 21 18 30 16 30 14 23 12 21 3 19 3 17 10 15 12 13 14 3 16 3Z"
            fill="#0B9BEF"
            stroke="#0788E5"
            strokeWidth=".8"
          />
          <path
            d="M33 21C34.5 21 34.5 25.5 36 27S41 28 41 29.5 37.5 31 36 32.5 34.5 38 33 38 31.5 34 30 32.5 25 31 25 29.5 28.5 28.5 30 27 31.5 21 33 21Z"
            fill="#19ADF9"
          />
        </svg>
        <svg
          className={styles.titleRays}
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
          focusable="false"
        >
          <path
            d="M10 43L28 48M24 22L38 35M45 7L51 25"
            stroke="#DAF05B"
            strokeWidth="6"
            strokeLinecap="round"
          />
        </svg>
      </DialogTitle>
      <div className={styles.intro}>
        <div className={styles.summary}>
          <DialogDescription className={styles.description}>{plan.description}</DialogDescription>
          <p className={styles.price}>
            <b>{price}</b>
            <span>{plan.period}</span>
          </p>
          {showAnnualNote && (
            <p className={styles.annualNote}>
              <CalendarDays size={16} aria-hidden="true" />
              <span>{plan.annualNote}</span>
            </p>
          )}
          <span className={styles.trial}>{plan.badge}</span>
        </div>
        <div className={styles.art} aria-hidden="true">
          <img
            className={styles.robot}
            src="/landing/assets/pricing-refined/pro-robot.webp"
            width="640"
            height="605"
            alt=""
            decoding="async"
          />
          <img
            className={styles.artRays}
            src="/landing/assets/pro-modal/title-rays.svg"
            width="39"
            height="39"
            alt=""
          />
        </div>
      </div>
      <ul className={styles.features}>
        {plan.points.map((point) => (
          <li key={point}>
            <img
              src="/landing/assets/pro-modal/check.svg"
              width="30"
              height="30"
              alt=""
              aria-hidden="true"
            />
            <span>{point}</span>
          </li>
        ))}
      </ul>
      <p className={styles.note}>{text.pricing.availability}</p>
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
