import { type RefObject, useEffect } from "react";

/**
 * Etap dnia: na komputerze decyduje o kolorze i treści pola po lewej (S-16, klasy `stage-*` w global.css).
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
