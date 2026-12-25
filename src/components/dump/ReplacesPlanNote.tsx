import { Info } from "lucide-react";

import { REPLACES_PLAN_NOTE } from "@/lib/dump-view";

/** Przycisk zapisu wskazuje to zdanie przez aria-describedby, więc czytnik ekranu czyta je razem z nazwą. */
export const REPLACES_PLAN_ID = "replaces-plan";

/** Zdanie nad „Biorę to”, przyklejone razem z przyciskiem: widać je zawsze, gdy widać przycisk. */
export default function ReplacesPlanNote({ id = REPLACES_PLAN_ID }: { id?: string }) {
  return (
    <p
      id={id}
      className="border-border bg-popover text-popover-foreground mb-2 flex items-start gap-2 rounded-2xl border px-4 py-3 text-sm"
    >
      <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      {REPLACES_PLAN_NOTE}
    </p>
  );
}
