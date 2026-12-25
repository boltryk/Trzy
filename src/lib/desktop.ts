import { useSyncExternalStore } from "react";

/** Od tej szerokości działa układ na komputer (S-16). To samo co `lg` w Tailwindzie: zmieniaj razem z klasami `lg:`. */
export const DESKTOP_QUERY = "(min-width: 64rem)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(DESKTOP_QUERY);
  media.addEventListener("change", onChange);
  return () => {
    media.removeEventListener("change", onChange);
  };
}

/** Tylko tam, gdzie nie wystarczą klasy `lg:` (element w innym miejscu strony). Serwer zakłada telefon. */
export function useDesktop(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => false,
  );
}
