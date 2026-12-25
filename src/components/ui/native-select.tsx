import * as React from "react";
import { ChevronDownIcon } from "lucide-react";

import { cn } from "@/lib/utils";

// Odstępstwa od upstream shadcn to standard Trzy (jak w button.tsx): pigułka, cel dotyku 44 px, fokus w pełnym
// kolorze ring; tekst 16 px, bo mniejszy powiększa stronę na iPhonie po dotknięciu pola. `cn` z @/lib/utils,
// a nie z paczki `cn`, którą dokłada generator.
function NativeSelect({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <div className="relative w-full" data-slot="native-select-wrapper">
      <select
        data-slot="native-select"
        className={cn(
          "border-input bg-card text-foreground focus-visible:border-ring focus-visible:ring-ring disabled:border-border disabled:bg-muted disabled:text-muted-foreground min-h-11 w-full min-w-0 appearance-none rounded-full border px-5 py-2 pr-11 text-base shadow-xs transition-all outline-none focus-visible:ring-[3px]",
          className,
        )}
        {...props}
      />
      <ChevronDownIcon
        className="text-muted-foreground pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2"
        aria-hidden="true"
        data-slot="native-select-icon"
      />
    </div>
  );
}

function NativeSelectOption({ className, ...props }: React.ComponentProps<"option">) {
  return (
    <option data-slot="native-select-option" className={cn("bg-[Canvas] text-[CanvasText]", className)} {...props} />
  );
}

export { NativeSelect, NativeSelectOption };
