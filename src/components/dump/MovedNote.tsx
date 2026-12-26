import { ArrowDown, ArrowUp } from "lucide-react";

/** Dokąd trafiła sprawa przeniesiona przed chwilą. */
export interface Moved {
  to: "today" | "later";
  title: string;
}

/**
 * Komunikat o zmianie w propozycji (S-24, raport z 26.12): wypełniony i ze strzałką tą samą co na przycisku,
 * żeby nie mylił się ze stałym opisem przy „Później”. Region statusu jest w DOM od początku (czytnik ekranu).
 */
export default function MovedNote({ moved }: { moved: Moved | null }) {
  const Icon = moved?.to === "today" ? ArrowUp : ArrowDown;
  return (
    <div role="status" aria-live="polite" className="not-empty:mt-3">
      {moved ? (
        <p className="bg-lavender-ink text-lavender-surface flex items-start gap-2 rounded-2xl px-4 py-3 text-sm font-medium">
          <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0 wrap-anywhere">
            {moved.to === "today" ? "Przeniesione na dziś" : "Przeniesione do „Później”"}: {moved.title}
          </span>
        </p>
      ) : null}
    </div>
  );
}
