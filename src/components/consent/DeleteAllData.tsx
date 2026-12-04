import { CircleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { clearAllDrafts } from "@/lib/draft";

// „Usuń wszystkie dane” (S-08): dwa kroki jak przy usuwaniu zrzutu w historii. Usunięcie tylko przez
// DELETE /api/account po kliknięciu człowieka (lekcja nr 1). Bez czerwieni i bez straszenia (reguła 2).

type Mode = "view" | "confirm";

const FALLBACK_ERROR = "Coś poszło nie tak. Spróbuj jeszcze raz.";

// Koncepcja A · Agenda: rose wyłącznie w potwierdzeniu tej operacji usuwającej (reguła 2).
// Wariant destructive dostaje tekst i fokus z tokenów (bez białego i bez przezroczystości).
const destructive =
  "text-destructive-foreground dark:bg-destructive focus-visible:ring-ring dark:focus-visible:ring-ring";

async function sendJson(
  method: "DELETE",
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

export default function DeleteAllData() {
  const [mode, setMode] = useState<Mode>("view");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const question = useRef<HTMLParagraphElement>(null);
  const startButton = useRef<HTMLButtonElement>(null);
  const opened = useRef(false);

  // Fokus idzie za zmianą widoku: na pytanie, gdy się pojawia, i z powrotem na przycisk po „Zostaw”.
  useEffect(() => {
    if (mode === "confirm") {
      opened.current = true;
      question.current?.focus();
    } else if (opened.current) {
      startButton.current?.focus();
    }
  }, [mode]);

  async function remove() {
    setBusy(true);
    setMessage("");
    const { ok, data } = await sendJson("DELETE", "/api/account", {});
    if (!ok) {
      setBusy(false);
      setMessage(errorOf(data));
      return;
    }
    try {
      clearAllDrafts(window.localStorage);
    } catch {
      // Magazyn niedostępny (np. tryb prywatny): konto i dane na serwerze i tak są już usunięte.
    }
    // Stały adres: strona logowania pokazuje własny, stały napis (nic nie przechodzi z adresu na ekran).
    window.location.assign("/auth/signin?deleted=1");
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground">
        Znikną wszystkie Twoje zrzuty i plany, zgoda na AI i konto, a także szkice zapisane w tej przeglądarce.
      </p>

      {mode === "view" ? (
        <Button
          ref={startButton}
          type="button"
          variant="outline"
          onClick={() => {
            setMessage("");
            setMode("confirm");
          }}
          className="w-full"
        >
          Usuń wszystkie dane
        </Button>
      ) : (
        <div className="bg-rose-surface text-rose-ink flex flex-col gap-2 rounded-2xl p-4">
          <p ref={question} tabIndex={-1} className="font-medium focus:outline-none">
            Usunąć wszystkie dane i konto? Tego nie da się cofnąć.
          </p>
          <Button
            type="button"
            variant="destructive"
            disabled={busy}
            onClick={() => void remove()}
            className={destructive}
          >
            {busy ? "Usuwam…" : "Tak, usuń wszystko"}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => {
              setMessage("");
              setMode("view");
            }}
            className="text-foreground"
          >
            Zostaw
          </Button>
        </div>
      )}

      <p role="status" aria-live="polite" className="text-warning flex items-center gap-2 text-sm">
        {message ? <CircleAlert aria-hidden="true" className="size-4 shrink-0" /> : null}
        {message}
      </p>
    </div>
  );
}
