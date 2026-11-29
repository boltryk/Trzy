import { useState } from "react";

import { deleteQuestion, formatCreated } from "@/lib/dumps-format";

// Historia zrzutów (S-07): poprawianie tekstu i świadome usuwanie, każda akcja w swojej karcie.
// Zmiany idą tylko przez PATCH/DELETE po kliknięciu (lekcja nr 1). Bez statusów, liczników i czerwieni (reguła 2).

export interface HistoryDump {
  id: string;
  content: string;
  created_at: string;
  updated_at: string | null;
  itemTitles: string[];
}

type Mode = "view" | "editing" | "confirmDelete";

const FALLBACK_ERROR = "Coś poszło nie tak. Spróbuj jeszcze raz.";
const MAX_CHARS = 5000;

const button =
  "inline-flex min-h-11 items-center justify-center rounded-lg px-4 font-medium transition-colors disabled:opacity-60";
const primary = `${button} bg-purple-500 text-white hover:bg-purple-400`;
const secondary = `${button} border border-white/20 text-white hover:bg-white/10`;

async function sendJson(
  method: "PATCH" | "DELETE",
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

function DumpCard({ dump, onDeleted }: { dump: HistoryDump; onDeleted: (id: string) => void }) {
  const [content, setContent] = useState(dump.content);
  const [edited, setEdited] = useState(dump.updated_at !== null);
  const [mode, setMode] = useState<Mode>("view");
  const [draft, setDraft] = useState(dump.content);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const url = `/api/dumps/${encodeURIComponent(dump.id)}`;

  async function save() {
    setBusy(true);
    setMessage("");
    const { ok, data } = await sendJson("PATCH", url, { content: draft });
    setBusy(false);
    if (!ok) {
      // Tekst zostaje w polu, żeby nic nie przepadło.
      setMessage(errorOf(data));
      return;
    }
    // Serwer zapisuje tekst bez skrajnych spacji (trim w schemacie).
    setContent(draft.trim());
    // „edytowano” według bazy: trigger nie ustawia updated_at, gdy tekst się nie zmienił.
    setEdited(typeof data.updated_at === "string");
    setMode("view");
  }

  async function remove() {
    setBusy(true);
    setMessage("");
    const { ok, data } = await sendJson("DELETE", url, {});
    setBusy(false);
    if (!ok) {
      setMessage(errorOf(data));
      return;
    }
    onDeleted(dump.id);
  }

  return (
    <li className="rounded-xl border border-white/10 bg-white/5 p-4" data-testid="dump-item" data-dump-id={dump.id}>
      <p className="text-sm text-blue-100/80">
        <time dateTime={dump.created_at}>{formatCreated(new Date(dump.created_at))}</time>
        {edited ? " · edytowano" : null}
      </p>

      {mode === "editing" ? (
        <div className="mt-3 flex flex-col gap-3">
          <textarea
            aria-label="Tekst zrzutu"
            value={draft}
            maxLength={MAX_CHARS}
            rows={6}
            onChange={(e) => {
              setDraft(e.target.value);
            }}
            className="w-full rounded-xl border border-white/20 bg-white/10 p-3 text-base text-white focus:ring-2 focus:ring-purple-400 focus:outline-none"
          />
          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={busy || draft.trim().length === 0}
              onClick={() => void save()}
              className={primary}
            >
              {busy ? "Zapisuję…" : "Zapisz"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setDraft(content);
                setMessage("");
                setMode("view");
              }}
              className={secondary}
            >
              Anuluj
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-2 whitespace-pre-line">{content}</p>
      )}

      {dump.itemTitles.length > 0 ? (
        <ul className="mt-3 flex list-disc flex-col gap-1 pl-5 text-sm text-blue-100">
          {dump.itemTitles.map((title, index) => (
            <li key={`${String(index)}-${title}`}>{title}</li>
          ))}
        </ul>
      ) : null}

      {mode === "view" ? (
        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              setDraft(content);
              setMessage("");
              setMode("editing");
            }}
            className={secondary}
          >
            Popraw tekst
          </button>
          <button
            type="button"
            onClick={() => {
              setMessage("");
              setMode("confirmDelete");
            }}
            className={secondary}
          >
            Usuń zrzut
          </button>
        </div>
      ) : null}

      {mode === "confirmDelete" ? (
        <div className="mt-4 flex flex-col gap-2">
          <p className="font-medium">{deleteQuestion(dump.itemTitles.length)}</p>
          <button type="button" disabled={busy} onClick={() => void remove()} className={primary}>
            {busy ? "Usuwam…" : "Tak, usuń"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setMessage("");
              setMode("view");
            }}
            className={secondary}
          >
            Zostaw
          </button>
        </div>
      ) : null}

      <p role="status" aria-live="polite" className="mt-2 text-sm text-blue-100">
        {message}
      </p>
    </li>
  );
}

// `onlyPage`: pierwsza strona bez starszych zrzutów. Tylko wtedy pusta lista znaczy „nie masz zrzutów”;
// na stronie z kursorem albo po usunięciu kart przy istniejących starszych byłoby to nieprawdą.
export default function DumpHistory({ dumps, onlyPage }: { dumps: HistoryDump[]; onlyPage: boolean }) {
  const [list, setList] = useState(dumps);

  if (list.length === 0 && !onlyPage) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-blue-100/80">Na tej stronie nie ma już zrzutów.</p>
        <a
          href="/historia"
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-white/20 px-4 font-medium hover:bg-white/10"
        >
          Wróć do najnowszych
        </a>
      </div>
    );
  }

  if (list.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-blue-100/80">Nie masz jeszcze zapisanych zrzutów.</p>
        <a
          href="/"
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-purple-500 px-4 font-medium hover:bg-purple-400"
        >
          Nowy zrzut
        </a>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {list.map((dump) => (
        <DumpCard
          key={dump.id}
          dump={dump}
          onDeleted={(id) => {
            setList((current) => current.filter((d) => d.id !== id));
          }}
        />
      ))}
    </ul>
  );
}
