import { CircleAlert, PencilLine, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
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

// Koncepcja A · Agenda: kolory tylko z tokenów (oba motywy). Rose wyłącznie w potwierdzeniu usuwania (reguła 2).
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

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
  const textArea = useRef<HTMLTextAreaElement>(null);
  const question = useRef<HTMLParagraphElement>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const deleteButton = useRef<HTMLButtonElement>(null);
  const previousMode = useRef<Mode>("view");

  // Fokus idzie za zmianą trybu karty (WCAG 2.4.3, wzorzec z DeleteAllData): na pole albo pytanie, gdy się
  // pojawia, i z powrotem na przycisk, który tryb otworzył (po „Anuluj”, „Zapisz” i „Zostaw”).
  useEffect(() => {
    const from = previousMode.current;
    previousMode.current = mode;
    if (mode === "editing") {
      textArea.current?.focus();
    } else if (mode === "confirmDelete") {
      question.current?.focus();
    } else if (from === "editing") {
      editButton.current?.focus();
    } else if (from === "confirmDelete") {
      deleteButton.current?.focus();
    }
  }, [mode]);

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
    <li
      className="border-border bg-card text-card-foreground rounded-2xl border p-4 shadow-sm"
      data-testid="dump-item"
      data-dump-id={dump.id}
    >
      <p className="text-muted-foreground text-sm">
        <time dateTime={dump.created_at}>{formatCreated(new Date(dump.created_at))}</time>
        {edited ? " · edytowano" : null}
      </p>

      {mode === "editing" ? (
        <div className="mt-3 flex flex-col gap-3">
          <textarea
            ref={textArea}
            aria-label="Tekst zrzutu"
            value={draft}
            maxLength={MAX_CHARS}
            rows={6}
            onChange={(e) => {
              setDraft(e.target.value);
            }}
            className={`border-input bg-background text-foreground w-full rounded-2xl border p-3 text-base ${focus}`}
          />
          <div className="flex flex-col gap-2">
            <Button type="button" disabled={busy || draft.trim().length === 0} onClick={() => void save()}>
              {busy ? "Zapisuję…" : "Zapisz"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => {
                setDraft(content);
                setMessage("");
                setMode("view");
              }}
            >
              Anuluj
            </Button>
          </div>
        </div>
      ) : (
        <p className="mt-2 whitespace-pre-line">{content}</p>
      )}

      {dump.itemTitles.length > 0 ? (
        <ul className="text-muted-foreground mt-3 flex list-disc flex-col gap-1 pl-5 text-sm">
          {dump.itemTitles.map((title, index) => (
            <li key={`${String(index)}-${title}`}>{title}</li>
          ))}
        </ul>
      ) : null}

      {mode === "view" ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            ref={editButton}
            type="button"
            variant="outline"
            onClick={() => {
              setDraft(content);
              setMessage("");
              setMode("editing");
            }}
          >
            <PencilLine aria-hidden="true" />
            Popraw tekst
          </Button>
          <Button
            ref={deleteButton}
            type="button"
            variant="ghost"
            onClick={() => {
              setMessage("");
              setMode("confirmDelete");
            }}
          >
            <Trash2 aria-hidden="true" />
            Usuń zrzut
          </Button>
        </div>
      ) : null}

      {mode === "confirmDelete" ? (
        <div className="bg-rose-surface text-rose-ink mt-4 flex flex-col gap-2 rounded-2xl p-4">
          <p ref={question} tabIndex={-1} className="font-medium focus:outline-none">
            {deleteQuestion(dump.itemTitles.length)}
          </p>
          <Button type="button" variant="destructive" disabled={busy} onClick={() => void remove()}>
            {busy ? "Usuwam…" : "Tak, usuń"}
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
      ) : null}

      <p role="status" aria-live="polite" className="text-warning mt-2 flex items-center gap-2 text-sm">
        {message ? <CircleAlert aria-hidden="true" className="size-4 shrink-0" /> : null}
        {message}
      </p>
    </li>
  );
}

// `onlyPage`: pierwsza strona bez starszych zrzutów. Tylko wtedy pusta lista znaczy „nie masz zrzutów”;
// na stronie z kursorem albo po usunięciu kart przy istniejących starszych byłoby to nieprawdą.
export default function DumpHistory({ dumps, onlyPage }: { dumps: HistoryDump[]; onlyPage: boolean }) {
  const [list, setList] = useState(dumps);
  // Po usunięciu karty fokus nie ginie razem z nią: idzie na następną kartę, a gdy jej nie ma, na nagłówek strony.
  // undefined = nic do zrobienia, null = następnej karty nie ma.
  const focusAfterDelete = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    if (focusAfterDelete.current === undefined) return;
    const nextId = focusAfterDelete.current;
    focusAfterDelete.current = undefined;
    const next =
      nextId === null ? null : document.querySelector<HTMLElement>(`[data-dump-id="${CSS.escape(nextId)}"] button`);
    (next ?? document.getElementById("tresc"))?.focus();
  }, [list]);

  if (list.length === 0 && !onlyPage) {
    return (
      <div className="bg-sky-surface text-sky-ink flex flex-col gap-4 rounded-2xl p-6">
        <p>Na tej stronie nie ma już zrzutów.</p>
        <a href="/historia" className={`${buttonVariants({ variant: "outline" })} text-foreground`}>
          Wróć do najnowszych
        </a>
      </div>
    );
  }

  if (list.length === 0) {
    return (
      <div className="bg-sky-surface text-sky-ink flex flex-col gap-4 rounded-2xl p-6">
        <p>Nie masz jeszcze zapisanych zrzutów.</p>
        <a href="/" className={buttonVariants({ variant: "default" })}>
          Wpisz, co masz w głowie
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
            const index = list.findIndex((d) => d.id === id);
            focusAfterDelete.current = list[index + 1]?.id ?? null;
            setList((current) => current.filter((d) => d.id !== id));
          }}
        />
      ))}
    </ul>
  );
}
