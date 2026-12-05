import { useEffect, useState, useSyncExternalStore } from "react";

const MOBILE_MENU_QUERY = "(max-width: 820px)";

function subscribe(listener: () => void) {
  const media = window.matchMedia(MOBILE_MENU_QUERY);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

function isMobile() {
  return window.matchMedia(MOBILE_MENU_QUERY).matches;
}

/** Изменение ширины и переходы закрывают мобильный диалог, не оставляя скрытый фокус. */
export function useCabinetMenu() {
  const mobile = useSyncExternalStore(subscribe, isMobile, () => false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const media = window.matchMedia(MOBILE_MENU_QUERY);
    const close = () => setOpen(false);
    media.addEventListener("change", close);
    window.addEventListener("popstate", close);
    window.addEventListener("app:navigate", close);
    return () => {
      media.removeEventListener("change", close);
      window.removeEventListener("popstate", close);
      window.removeEventListener("app:navigate", close);
    };
  }, []);
  return { mobile, open: open && mobile, setOpen, close: () => setOpen(false) };
}
