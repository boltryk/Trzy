import { CircleAlert, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { CONSENT_VERSION } from "@/lib/consent-text";
import { formatDay } from "@/lib/dumps-format";

// Stan zgody na AI i jeden przycisk na stronie „Co wysyłamy do AI” (S-09). Zgodę wycofuje się tak samo
// łatwo, jak się ją wyraża: jedno kliknięcie, bez przeładowania. Zmiany tylko przez POST/DELETE (lekcja nr 1).

const FALLBACK_ERROR = "Coś poszło nie tak. Spróbuj jeszcze raz.";

// Koncepcja A · Agenda: AI = lawenda. Kolory tylko z tokenów, bez czerwieni (reguła 2).

async function sendJson(
  method: "POST" | "DELETE",
  url: string,
  body: unknown,
): Promise<{ ok: boolean; data: Record<string, unknown> }> {
  try {
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    return { ok: response.ok, data };
  } catch {
    return { ok: false, data: {} };
  }
}

const errorOf = (data: Record<string, unknown>) => (typeof data.error === "string" ? data.error : FALLBACK_ERROR);

/** `acceptedDay`: dzień zgody po polsku („29 listopada”), null, gdy zgody w bieżącej wersji nie ma. */
export default function ConsentSettings({ acceptedDay }: { acceptedDay: string | null }) {
  const [day, setDay] = useState(acceptedDay);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const actionButton = useRef<HTMLButtonElement>(null);
  const changed = useRef(false);

  // Po zmianie zgody przycisk podmienia się na drugi; fokus przechodzi na nowy przycisk, zamiast zginąć
  // razem ze starym (WCAG 2.4.3). Nie przy pierwszym renderze.
  useEffect(() => {
    if (changed.current) {
      changed.current = false;
      actionButton.current?.focus();
    }
  }, [day]);

  async function agree() {
    setBusy(true);
    setMessage("");
    const { ok, data } = await sendJson("POST", "/api/consent", { version: CONSENT_VERSION });
    setBusy(false);
    if (!ok) {
      setMessage(errorOf(data));
      return;
    }
    changed.current = true;
    setDay(formatDay(new Date()));
  }

  async function withdraw() {
    setBusy(true);
    setMessage("");
    const { ok, data } = await sendJson("DELETE", "/api/consent", {});
    setBusy(false);
    if (!ok) {
      setMessage(errorOf(data));
      return;
    }
    changed.current = true;
    setDay(null);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="bg-lavender-surface text-lavender-ink flex flex-col gap-3 rounded-2xl p-4">
        <div className="flex items-center gap-2">
          <Sparkles aria-hidden="true" className="size-4 shrink-0" />
          {/* Sam tekst w <p>: smoke czyta stan zgody wyrażeniem `data-testid="consent-state"[^>]*>([^<]*)<`. */}
          <p className="font-semibold" data-testid="consent-state">
            {day ? `Zgoda wyrażona ${day}` : "Nie wyrażono zgody"}
          </p>
        </div>
        {day ? (
          <Button
            ref={actionButton}
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => void withdraw()}
            className="text-foreground w-full"
          >
            {busy ? "Wycofuję…" : "Wycofaj zgodę"}
          </Button>
        ) : (
          <Button ref={actionButton} type="button" disabled={busy} onClick={() => void agree()} className="w-full">
            {busy ? "Zapisuję zgodę…" : "Zgadzam się"}
          </Button>
        )}
      </div>
      <p role="status" aria-live="polite" className="text-warning flex items-center gap-2 text-sm">
        {message ? <CircleAlert aria-hidden="true" className="size-4 shrink-0" /> : null}
        {message}
      </p>
    </div>
  );
}
