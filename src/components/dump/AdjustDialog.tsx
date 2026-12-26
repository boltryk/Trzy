import { type ReactNode, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";

import { Button } from "@/components/ui/button";

// Okno pytania przy poprawianiu propozycji (S-02): <dialog> z przeglądarki, jak przy „Wyloguj” (Topbar.astro).
// Sam blokuje tło, zamyka się klawiszem Esc i oddaje fokus przyciskowi, z którego się otworzył.
// W <body>: ukryty rodzic (display: none) schowałby okno modalne, a ono dalej blokowałoby całą stronę.

export interface DialogAction {
  label: string;
  onClick: () => void;
}

/** Zamontowane = otwarte. `key` w rodzicu zmienia się razem z pytaniem, więc kolejne pytanie to nowe okno. */
export default function AdjustDialog({
  title,
  children,
  actions,
  primary,
  cancelLabel,
  onCancel,
}: {
  title: string;
  children: ReactNode;
  /** Równorzędne wybory (np. trzy sprawy do zamiany) jako obrysy; `primary` to jedna główna akcja. */
  actions?: DialogAction[];
  primary?: DialogAction;
  cancelLabel: string;
  onCancel: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  // Layout: sprzątanie musi zdążyć przed usunięciem okna z DOM, bo close() po usunięciu nie oddaje fokusu.
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    // Fokus na pytaniu, a nie na pierwszym przycisku: przypadkowy Enter niczego nie przeniesie.
    heading.current?.focus();
    return () => {
      element.close();
    };
  }, []);

  return createPortal(
    <dialog
      ref={dialog}
      aria-labelledby="adjust-heading"
      aria-describedby="adjust-text"
      onCancel={(event) => {
        // Esc: zamyka rodzic (odmontowanie), żeby stan ekranu i okna się nie rozjechały.
        event.preventDefault();
        onCancel();
      }}
      className="border-border bg-popover text-popover-foreground backdrop:bg-foreground/40 dark:backdrop:bg-background/80 m-auto w-full max-w-xs rounded-3xl border p-6 shadow-lg"
    >
      <h2 id="adjust-heading" ref={heading} tabIndex={-1} className="text-xl font-bold focus:outline-none">
        {title}
      </h2>
      <div id="adjust-text" className="text-muted-foreground mt-2 text-sm break-words">
        {children}
      </div>
      <div className="mt-5 flex flex-col gap-2">
        {primary ? (
          <Button type="button" onClick={primary.onClick} className="w-full">
            {primary.label}
          </Button>
        ) : null}
        {actions?.map((action, index) => (
          <Button
            // Dwie sprawy mogą mieć ten sam tytuł; lista nie zmienia się, dopóki okno jest otwarte.
            key={`${String(index)}-${action.label}`}
            type="button"
            variant="outline"
            onClick={action.onClick}
            className="w-full justify-start text-left break-words whitespace-normal"
          >
            {action.label}
          </Button>
        ))}
        <Button type="button" variant={actions ? "ghost" : "outline"} onClick={onCancel} className="w-full">
          {cancelLabel}
        </Button>
      </div>
    </dialog>,
    document.body,
  );
}
