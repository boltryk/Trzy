import { useEffect, useRef, useState } from "react";

import ConsentText from "@/components/consent/ConsentText";
import { CONSENT_REQUIRED_MESSAGE, CONSENT_VERSION } from "@/lib/consent-text";
import { dumpView } from "@/lib/dump-view";
import { clearDraft, createDirtyFlag, type DraftStorage, loadDraft, saveDraft, SIGNOUT_EVENT } from "@/lib/draft";
import { manualItem, splitFragments } from "@/lib/fragments";
import type { ProposalItem } from "@/lib/proposal";

import ManualPick from "./ManualPick";

// Ścieżka „zrzut → Uporządkuj → propozycja → Biorę to”. Nic nie jest zapisywane przed „Biorę to” (reguła 3),
// a tekst zostaje w polu przy każdym błędzie (reguła 5). Bez liczników i czerwieni (reguła 2).
// Bez zgody na AI (S-09) „Uporządkuj” nie wysyła tekstu, tylko pokazuje kartę zgody nad polem.
// Tekst i propozycja są też szkicem w localStorage (S-03, src/lib/draft.ts): wracają po przeładowaniu,
// przejściu pod inny adres i zamknięciu karty; szkic znika po udanym „Biorę to”, „Wyczyść szkic” i „Wyloguj”.
// Tryb bez AI (S-03, FR-009, reguła 5): gdy „Uporządkuj” nie daje propozycji (brak zgody, limit, błąd modelu
// lub sieci), użytkownik może spróbować ponownie albo sam wybrać do 3 fragmentów tekstu (ManualPick).
// Jedna główna akcja naraz (uwagi Karoliny, 1.12, src/lib/dump-view.ts): przy gotowym wyniku pole zwija się
// do ramki z „Popraw tekst”, a przy karcie zgody „Uporządkuj” znika.

interface Proposal {
  today: ProposalItem[];
  later: ProposalItem[];
}

type Status = "idle" | "consenting" | "sorting" | "saving";

const FALLBACK_ERROR = "Coś poszło nie tak. Twój tekst zostaje w polu — spróbuj jeszcze raz.";
const EMPTY_PROPOSAL =
  "Nie udało się wyłowić z tekstu konkretnych spraw. Dopisz coś własnymi słowami i spróbuj jeszcze raz.";
const MAX_CHARS = 5000;
const SAVE_DELAY_MS = 300;
const NO_FRAGMENTS = "W tekście nie ma jeszcze rzeczy do wybrania. Dopisz coś własnymi słowami.";

/**
 * Czy po nieudanym „Uporządkuj” proponować ścieżkę ręczną. Nie przy 400 (zły tekst — trzeba go poprawić)
 * i 401 (sesja wygasła — zapis i tak się nie uda); przy każdym innym błędzie, także sieci (status 0), tak.
 */
const offersManual = (status: number) => status !== 400 && status !== 401;

/** localStorage albo null: w trybie prywatnym lub przy zablokowanych danych sam dostęp może rzucić wyjątek. */
function draftStorage(): DraftStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const button =
  "inline-flex min-h-11 w-full items-center justify-center rounded-lg px-4 font-medium transition-colors disabled:opacity-60";

/** `status` 0 oznacza brak odpowiedzi (błąd sieci); wtedy `data` jest puste. */
async function postJson(
  url: string,
  body: unknown,
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    return { ok: response.ok, status: response.status, data };
  } catch {
    return { ok: false, status: 0, data: {} };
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

export default function DumpFlow({ hasConsent, userId }: { hasConsent: boolean; userId?: string }) {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [consented, setConsented] = useState(hasConsent);
  const [askConsent, setAskConsent] = useState(false);
  const [consentMessage, setConsentMessage] = useState("");
  const consentCard = useRef<HTMLElement>(null);
  // Tryb bez AI: `canManual` pokazuje „Spróbuj ponownie” i „Wybierz sam do 3 rzeczy”,
  // `fragments` (nie null) pokazuje listę do wyboru zbudowaną z bieżącego tekstu.
  const [canManual, setCanManual] = useState(false);
  const [fragments, setFragments] = useState<string[] | null>(null);
  const [restored, setRestored] = useState(false);
  // „Popraw tekst” przy gotowym wyniku: pole wraca, wynik zostaje, dopóki tekst się nie zmieni.
  const [editing, setEditing] = useState(false);
  const textArea = useRef<HTMLTextAreaElement>(null);
  // Po nowym wyniku „Uporządkuj” znika razem z fokusem: przenosimy go na nagłówek wyniku (nie przy odczycie szkicu).
  const focusResult = useRef(false);
  // Zapis szkicu dopiero po odczycie (inaczej pusty stan z serwera nadpisałby szkic) i nie po udanym „Biorę to”.
  const [draftLoaded, setDraftLoaded] = useState(false);
  const draftDone = useRef(false);
  const signedOut = useRef(false);
  const dirty = useRef(createDirtyFlag());
  const latest = useRef({ text, proposal });
  latest.current = { text, proposal };

  // Odczyt szkicu tylko po zamontowaniu: serwer renderuje puste pole, więc odczyt w render rozjechałby hydrację.
  // Celowy setState w efekcie: to jednorazowa synchronizacja z zewnętrznym magazynem po hydracji.
  /* eslint-disable react-hooks/set-state-in-effect -- odczyt localStorage możliwy dopiero po zamontowaniu */
  useEffect(() => {
    const storage = draftStorage();
    const draft = storage && userId ? loadDraft(storage, userId, new Date()) : null;
    if (draft) {
      setText(draft.text);
      setProposal(draft.proposal);
      setRestored(true);
    }
    setDraftLoaded(true);
  }, [userId]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Zapis po każdej zmianie tekstu lub propozycji, z krótkim opóźnieniem (pisanie nie zapisuje co znak).
  useEffect(() => {
    if (!draftLoaded) return;
    dirty.current.markChanged();
    const timer = window.setTimeout(() => {
      dirty.current.flushIfChanged(persistDraft);
    }, SAVE_DELAY_MS);
    return () => {
      window.clearTimeout(timer);
    };
    // persistDraft czyta aktualny stan z `latest`, więc wystarczą tu zmiany tekstu i propozycji.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, proposal, draftLoaded]);

  // System telefonu może zamknąć kartę bez ostrzeżenia: zapis bez czekania na opóźnienie.
  useEffect(() => {
    // Tylko gdy ta karta ma niezapisane zmiany: nieruszana karta nie nadpisze szkicu z innej karty.
    const onPageHide = () => {
      dirty.current.flushIfChanged(persistDraft);
    };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftLoaded]);

  // „Wyloguj” czyści szkice (Topbar); bez tego `pagehide` przy wylogowaniu zapisałby szkic od nowa.
  useEffect(() => {
    const onSignOut = () => {
      signedOut.current = true;
    };
    document.addEventListener(SIGNOUT_EVENT, onSignOut);
    return () => {
      document.removeEventListener(SIGNOUT_EVENT, onSignOut);
    };
  }, []);

  function persistDraft() {
    if (!userId || !draftLoaded || draftDone.current || signedOut.current) return;
    const storage = draftStorage();
    if (!storage) return;
    saveDraft(storage, userId, latest.current, new Date());
  }

  // Karta pojawia się nad polem, a przycisk jest pod nim: fokus przenosi do niej wzrok i czytnik ekranu.
  useEffect(() => {
    if (askConsent) consentCard.current?.focus();
  }, [askConsent]);

  // Po „Popraw tekst” ramka znika razem z przyciskiem, więc fokus idzie do pola, a nie na początek strony.
  useEffect(() => {
    if (editing) textArea.current?.focus();
  }, [editing]);

  useEffect(() => {
    if (!focusResult.current) return;
    focusResult.current = false;
    document.getElementById(proposal ? "proposal-heading" : "manual-pick-heading")?.focus();
  }, [proposal, fragments]);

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
    setCanManual(false);
    setFragments(null);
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
    setCanManual(false);
    setFragments(null);
    const { ok, status: httpStatus, data } = await postJson("/api/proposal", { dumpText: text });
    setStatus("idle");
    if (!ok) {
      if (data.code === "consent_required") {
        // Zgoda wycofana w międzyczasie (np. w innej karcie): pytamy jeszcze raz, tekst zostaje w polu.
        setConsented(false);
        showConsentCard();
        return;
      }
      setMessage(errorOf(data));
      setCanManual(offersManual(httpStatus));
      return;
    }
    const next = { today: (data.today ?? []) as ProposalItem[], later: (data.later ?? []) as ProposalItem[] };
    if (next.today.length + next.later.length === 0) {
      setMessage(EMPTY_PROPOSAL);
      // AI nic nie wyłowiło: tak samo jak przy błędzie można wybrać fragmenty samemu (reguła 5, decyzja autora 30.11).
      setCanManual(true);
      return;
    }
    setEditing(false);
    focusResult.current = true;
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
    // Bez zgody model nie jest wołany, ale aplikacja działa dalej (reguła 5).
    setCanManual(true);
  }

  function pickManually() {
    const next = splitFragments(text);
    if (next.length === 0) {
      setMessage(NO_FRAGMENTS);
      return;
    }
    setEditing(false);
    focusResult.current = true;
    setFragments(next);
  }

  async function accept() {
    if (!proposal) return;
    await savePlan([...proposal.today, ...proposal.later]);
  }

  async function saveManual(selected: string[]) {
    // `source_text` pozycji ręcznej to wybrany fragment, więc serwer sprawdza ją tym samym walidatorem (reguła 4).
    await savePlan(selected.map(manualItem));
  }

  /** Wspólny zapis „Biorę to” i „Biorę te rzeczy”: przy błędzie tekst, propozycja i wybór zostają. */
  async function savePlan(items: ProposalItem[]) {
    setStatus("saving");
    setMessage("");
    const { ok, data } = await postJson("/api/plan", { dumpText: text, items });
    if (ok) {
      // Plan zapisany: szkic jest już niepotrzebny. Przy błędzie zostaje, żeby tekst przetrwał przeładowanie.
      draftDone.current = true;
      const storage = draftStorage();
      if (storage && userId) clearDraft(storage, userId);
      // Stały adres zamiast data.redirect: odpowiedź serwera nie decyduje, dokąd przechodzi przeglądarka.
      window.location.assign("/dzisiaj");
      return;
    }
    setStatus("idle");
    setMessage(errorOf(data));
  }

  function clearAll() {
    const storage = draftStorage();
    if (storage && userId) clearDraft(storage, userId);
    setText("");
    setProposal(null);
    setMessage("");
    setRestored(false);
    setCanManual(false);
    setFragments(null);
    setEditing(false);
  }

  const busy = status !== "idle";
  const view = dumpView({ askConsent, hasProposal: proposal !== null, hasFragments: fragments !== null, editing });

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
      {restored ? (
        <div
          data-testid="draft-restored"
          className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 py-1 pr-1 pl-3 text-sm text-blue-100"
        >
          <p>Wróciliśmy do Twojego szkicu.</p>
          <button
            type="button"
            disabled={busy}
            onClick={clearAll}
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg px-3 font-medium text-white transition-colors hover:bg-white/10 disabled:opacity-60"
          >
            Wyczyść szkic
          </button>
        </div>
      ) : null}
      {view.textCollapsed ? (
        <div
          data-testid="dump-collapsed"
          className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 py-1 pr-1 pl-3"
        >
          <p className="line-clamp-2 text-sm break-words text-blue-100">{text}</p>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setEditing(true);
            }}
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg px-3 text-sm font-medium text-white transition-colors hover:bg-white/10 disabled:opacity-60"
          >
            Popraw tekst
          </button>
        </div>
      ) : (
        <textarea
          ref={textArea}
          aria-labelledby="dump-heading"
          value={text}
          maxLength={MAX_CHARS}
          rows={8}
          placeholder="Wpisz wszystko, co masz w głowie — w dowolnej kolejności."
          onChange={(e) => {
            setText(e.target.value);
            setRestored(false);
            // Po „Wstecz” z /dzisiaj zapisany już zrzut nie wraca jako szkic, dopóki użytkownik go nie zmieni.
            draftDone.current = false;
            // Propozycja i fragmenty dotyczą starego tekstu; po zmianie trzeba je zbudować od nowa.
            setProposal(null);
            setFragments(null);
          }}
          className="w-full rounded-xl border border-white/20 bg-white/10 p-3 text-base text-white placeholder-white/40 focus:ring-2 focus:ring-purple-400 focus:outline-none"
        />
      )}
      {view.sortButton !== "hidden" ? (
        <button
          type="button"
          disabled={busy || text.trim().length === 0}
          onClick={() => void sort()}
          className={`${button} ${
            view.sortButton === "primary"
              ? "bg-purple-500 text-white hover:bg-purple-400"
              : "border border-white/20 text-white hover:bg-white/10"
          }`}
        >
          {status === "sorting" ? "Porządkuję…" : view.sortButton === "primary" ? "Uporządkuj" : "Uporządkuj ponownie"}
        </button>
      ) : null}
      {/* Nowa karta (zgłoszenie autora 30.11): przejście pod /zgoda nie przerywa pracy nad zrzutem.
          Tekst i propozycja i tak przetrwałyby przejście dzięki szkicowi (S-03, FR-004). */}
      {!view.textCollapsed ? (
        <a
          href="/zgoda"
          target="_blank"
          rel="noopener"
          className="-mt-2 inline-flex min-h-11 items-center self-center rounded-lg px-2 text-sm text-blue-100 underline underline-offset-4 hover:bg-white/10"
        >
          Co wysyłamy do AI
        </a>
      ) : null}

      <p role="status" aria-live="polite" className="text-sm text-blue-100">
        {message}
      </p>

      {canManual && !fragments ? (
        <div data-testid="no-ai-options" className="flex flex-col gap-2">
          <button
            type="button"
            disabled={busy || text.trim().length === 0}
            onClick={() => void sort()}
            className={`${button} border border-white/20 text-white hover:bg-white/10`}
          >
            Spróbuj ponownie
          </button>
          <button
            type="button"
            disabled={busy || text.trim().length === 0}
            onClick={pickManually}
            className={`${button} border border-white/20 text-white hover:bg-white/10`}
          >
            Wybierz sam do 3 rzeczy
          </button>
        </div>
      ) : null}

      {fragments ? (
        <ManualPick fragments={fragments} busy={busy} onSave={(selected) => void saveManual(selected)} />
      ) : null}

      {proposal ? (
        <section className="flex flex-col gap-4">
          <h2 id="proposal-heading" tabIndex={-1} className="text-lg font-semibold focus:outline-none">
            Dzisiaj
          </h2>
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
            className={`${button} bg-purple-500 text-white hover:bg-purple-400`}
          >
            {status === "saving" ? "Zapisuję…" : "Biorę to"}
          </button>
        </section>
      ) : null}
    </div>
  );
}
