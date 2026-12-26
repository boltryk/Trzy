import { type RefObject, useEffect } from "react";

/**
 * Etap dnia: na komputerze decyduje o kolorze i treści pola po lewej (S-16, klasy `stage-*` w global.css),
 * a na telefonie tylko o nagłówku przy propozycji (S-24).
 * „start” to plan i wpisywanie, „empty” to dzień bez planu (jedno pole na całą szerokość).
 */
export type Stage = "start" | "empty" | "proposal" | "done";

/** Wyspa React mówi szkieletowi strony (AppPage), na jakim etapie jest użytkownik. Poza szkieletem nic nie robi. */
export function useStage(ref: RefObject<HTMLElement | null>, stage: Stage) {
  useEffect(() => {
    const root = ref.current?.closest<HTMLElement>("[data-stage]");
    if (root) root.dataset.stage = stage;
  }, [ref, stage]);
}

/** Kolor pola na komputerze zależnie od etapu (AppPage i strona stanów /dev/dzisiaj-stany). */
export const STAGE_SURFACE =
  "lg:bg-sky-surface lg:text-sky-ink lg:transition-colors lg:duration-300 lg:stage-proposal:bg-lavender-surface lg:stage-proposal:text-lavender-ink lg:stage-done:bg-mint-surface lg:stage-done:text-mint-ink lg:motion-reduce:transition-none";
