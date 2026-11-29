import { useState } from "react";

import { CONSENT_VERSION } from "@/lib/consent-text";
import { formatDay } from "@/lib/dumps-format";

// Stan zgody na AI i jeden przycisk na stronie „Co wysyłamy do AI” (S-09). Zgodę wycofuje się tak samo
// łatwo, jak się ją wyraża: jedno kliknięcie, bez przeładowania. Zmiany tylko przez POST/DELETE (lekcja nr 1).

const FALLBACK_ERROR = "Coś poszło nie tak. Spróbuj jeszcze raz.";

const button =
  "inline-flex min-h-11 w-full items-center justify-center rounded-lg px-4 font-medium transition-colors disabled:opacity-60";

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

  async function agree() {
    setBusy(true);
    setMessage("");
    const { ok, data } = await sendJson("POST", "/api/consent", { version: CONSENT_VERSION });
    setBusy(false);
    if (!ok) {
      setMessage(errorOf(data));
      return;
    }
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
    setDay(null);
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="font-medium" data-testid="consent-state">
        {day ? `Zgoda wyrażona ${day}` : "Nie wyrażono zgody"}
      </p>
      {day ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => void withdraw()}
          className={`${button} border border-white/20 text-white hover:bg-white/10`}
        >
          {busy ? "Wycofuję…" : "Wycofaj zgodę"}
        </button>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => void agree()}
          className={`${button} bg-purple-500 text-white hover:bg-purple-400`}
        >
          {busy ? "Zapisuję zgodę…" : "Zgadzam się"}
        </button>
      )}
      <p role="status" aria-live="polite" className="text-sm text-blue-100">
        {message}
      </p>
    </div>
  );
}
