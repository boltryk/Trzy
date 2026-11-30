import { useEffect, useRef, useState } from "react";

import ConsentText from "@/components/consent/ConsentText";
import { CONSENT_REQUIRED_MESSAGE, CONSENT_VERSION } from "@/lib/consent-text";
import type { ProposalItem } from "@/lib/proposal";

// Ścieżka „zrzut → Uporządkuj → propozycja → Biorę to”. Nic nie jest zapisywane przed „Biorę to” (reguła 3),
// a tekst zostaje w polu przy każdym błędzie (reguła 5). Bez liczników i czerwieni (reguła 2).
// Bez zgody na AI (S-09) „Uporządkuj” nie wysyła tekstu, tylko pokazuje kartę zgody nad polem.

interface Proposal {
  today: ProposalItem[];
  later: ProposalItem[];
}

type Status = "idle" | "consenting" | "sorting" | "saving";

const FALLBACK_ERROR = "Coś poszło nie tak. Twój tekst zostaje w polu — spróbuj jeszcze raz.";
const EMPTY_PROPOSAL =
  "Nie udało się wyłowić z tekstu konkretnych spraw. Dopisz coś własnymi słowami i spróbuj jeszcze raz.";
const MAX_CHARS = 5000;

const button =
  "inline-flex min-h-11 w-full items-center justify-center rounded-lg px-4 font-medium transition-colors disabled:opacity-60";

async function postJson(url: string, body: unknown): Promise<{ ok: boolean; data: Record<string, unknown> }> {
  try {
    const response = await fetch(url, {
      method: "POST",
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

function formatDue(dueDate: string): string {
  return new Date(`${dueDate}T12:00:00`).toLocaleDateString("pl-PL", { day: "numeric", month: "long" });
}

function ItemCard({ item }: { item: ProposalItem }) {
  return (
    <li className="rounded-xl border border-white/10 bg-white/5 p-4">
      <p className="font-medium">{item.title}</p>
      <p className="mt-1 text-sm text-blue-100">{item.next_action}</p>
      {item.is_hard && item.due_date ? (
        <p className="mt-2 inline-block rounded-md bg-white/10 px-2 py-0.5 text-xs text-blue-100">
          Termin: {formatDue(item.due_date)}
        </p>
      ) : null}
    </li>
  );
}

export default function DumpFlow({ hasConsent }: { hasConsent: boolean }) {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [consented, setConsented] = useState(hasConsent);
  const [askConsent, setAskConsent] = useState(false);
  const [consentMessage, setConsentMessage] = useState("");
  const consentCard = useRef<HTMLElement>(null);

  // Karta pojawia się nad polem, a przycisk jest pod nim: fokus przenosi do niej wzrok i czytnik ekranu.
  useEffect(() => {
    if (askConsent) consentCard.current?.focus();
  }, [askConsent]);

  // Po „Wstecz” z /dzisiaj przeglądarka może przywrócić stronę z pamięci (bfcache) ze stanem „saving”;
  // bez tego przyciski zostałyby wyłączone do przeładowania (F3 z przeglądu fazy 4).
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setStatus("idle");
    };
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  function showConsentCard() {
    setConsentMessage("");
    setAskConsent(true);
  }

  async function sort() {
    setMessage("");
    setProposal(null);
    if (!consented) {
      showConsentCard();
      return;
    }
    await requestProposal();
  }

  async function requestProposal() {
    setStatus("sorting");
    setMessage("");
    setProposal(null);
    const { ok, data } = await postJson("/api/proposal", { dumpText: text });
    setStatus("idle");
    if (!ok) {
      if (data.code === "consent_required") {
        // Zgoda wycofana w międzyczasie (np. w innej karcie): pytamy jeszcze raz, tekst zostaje w polu.
        setConsented(false);
        showConsentCard();
        return;
      }
      setMessage(errorOf(data));
      return;
    }
    const next = { today: (data.today ?? []) as ProposalItem[], later: (data.later ?? []) as ProposalItem[] };
    if (next.today.length + next.later.length === 0) {
      setMessage(EMPTY_PROPOSAL);
      return;
    }
    setProposal(next);
  }

  async function agreeAndSort() {
    setStatus("consenting");
    setConsentMessage("");
    const { ok, data } = await postJson("/api/consent", { version: CONSENT_VERSION });
    if (!ok) {
      setStatus("idle");
      setConsentMessage(errorOf(data));
      return;
    }
    setConsented(true);
    setAskConsent(false);
    await requestProposal();
  }

  function notNow() {
    setAskConsent(false);
    setConsentMessage("");
    setMessage(CONSENT_REQUIRED_MESSAGE);
  }

  async function accept() {
    if (!proposal) return;
    setStatus("saving");
    setMessage("");
    const { ok, data } = await postJson("/api/plan", {
      dumpText: text,
      items: [...proposal.today, ...proposal.later],
    });
    if (ok) {
      // Stały adres zamiast data.redirect: odpowiedź serwera nie decyduje, dokąd przechodzi przeglądarka.
      window.location.assign("/dzisiaj");
      return;
    }
    setStatus("idle");
    setMessage(errorOf(data));
  }

  const busy = status !== "idle";

  return (
    <div className="flex flex-col gap-4">
      {askConsent ? (
        <section
          ref={consentCard}
          tabIndex={-1}
          aria-labelledby="consent-card-heading"
          data-testid="consent-card"
          className="flex flex-col gap-4 rounded-xl border border-white/20 bg-white/10 p-4 focus:outline-none"
        >
          <ConsentText headingId="consent-card-heading" />
          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void agreeAndSort()}
              className={`${button} bg-purple-500 text-white hover:bg-purple-400`}
            >
              {status === "consenting" ? "Zapisuję zgodę…" : "Zgadzam się i porządkuj"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={notNow}
              className={`${button} border border-white/20 text-white hover:bg-white/10`}
            >
              Nie teraz
            </button>
          </div>
          <p role="status" aria-live="polite" className="text-sm text-blue-100">
            {consentMessage}
          </p>
        </section>
      ) : null}
      <textarea
        aria-labelledby="dump-heading"
        value={text}
        maxLength={MAX_CHARS}
        rows={8}
        placeholder="Wpisz wszystko, co masz w głowie — w dowolnej kolejności."
        onChange={(e) => {
          setText(e.target.value);
          // Propozycja dotyczy starego tekstu; po zmianie trzeba uporządkować od nowa.
          setProposal(null);
        }}
        className="w-full rounded-xl border border-white/20 bg-white/10 p-3 text-base text-white placeholder-white/40 focus:ring-2 focus:ring-purple-400 focus:outline-none"
      />
      <button
        type="button"
        disabled={busy || text.trim().length === 0}
        onClick={() => void sort()}
        className={`${button} bg-purple-500 text-white hover:bg-purple-400`}
      >
        {status === "sorting" ? "Porządkuję…" : "Uporządkuj"}
      </button>
      {/* Nowa karta: tekst i propozycja żyją tylko w stanie tej strony, więc przejście pod /zgoda by je skasowało
          (zgłoszenie autora 30.11). Pełne rozwiązanie dla wszystkich linków: szkic w S-03 (FR-004). */}
      <a
        href="/zgoda"
        target="_blank"
        rel="noopener"
        className="-mt-2 inline-flex min-h-11 items-center self-center rounded-lg px-2 text-sm text-blue-100 underline underline-offset-4 hover:bg-white/10"
      >
        Co wysyłamy do AI
      </a>

      <p role="status" aria-live="polite" className="text-sm text-blue-100">
        {message}
      </p>

      {proposal ? (
        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">Dzisiaj</h2>
          {proposal.today.length > 0 ? (
            <ul className="flex flex-col gap-3">
              {proposal.today.map((item) => (
                <ItemCard key={item.source_text + item.title} item={item} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-blue-100/80">
              Na dziś nic pilnego. Możesz odpocząć albo wybrać coś z „Później”.
            </p>
          )}

          {proposal.later.length > 0 ? (
            <details className="rounded-xl border border-white/10 p-4">
              <summary className="min-h-11 cursor-pointer content-center font-medium">Później</summary>
              <ul className="mt-3 flex flex-col gap-3">
                {proposal.later.map((item) => (
                  <ItemCard key={item.source_text + item.title} item={item} />
                ))}
              </ul>
            </details>
          ) : null}

          <button
            type="button"
            disabled={busy}
            onClick={() => void accept()}
            className={`${button} bg-white text-slate-900 hover:bg-blue-50`}
          >
            {status === "saving" ? "Zapisuję…" : "Biorę to"}
          </button>
        </section>
      ) : null}
    </div>
  );
}
