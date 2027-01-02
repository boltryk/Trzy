import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  Check,
  ChevronDown,
  CircleAlert,
  Info,
  Pencil,
  Sparkles,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import ConsentText from "@/components/consent/ConsentText";
import { Button } from "@/components/ui/button";
import {
  confirmLater,
  isTodayFull,
  isUrgent,
  moveToLater,
  moveToToday,
  swapToday,
  unconfirmedDeadline,
} from "@/lib/adjust-proposal";
import { CONSENT_REQUIRED_MESSAGE, CONSENT_VERSION } from "@/lib/consent-text";
import { dayKey, type DayClock } from "@/lib/day";
import { useDesktop } from "@/lib/desktop";
import {
  contextNote,
  CROWDED_NOTE,
  dumpView,
  laterNote,
  leftOutNote,
  makesRoomNote,
  waitingNote,
} from "@/lib/dump-view";
import { clearDraft, createDirtyFlag, type DraftStorage, loadDraft, saveDraft, SIGNOUT_EVENT } from "@/lib/draft";
import { isManualItem, leftOut, manualItem, manualOptions, MAX_FRAGMENTS, type ManualOption } from "@/lib/fragments";
import {
  type DayItem,
  type DayProposal,
  dayRows,
  doneInPlan,
  hasNew,
  type PlannedItem,
  planRequest,
  readPlanned,
  rejoinPlan,
  rowKey,
  titleKey,
  waitingForPlace,
} from "@/lib/plan-merge";
import type { ProposalItem } from "@/lib/proposal";
import { useStage } from "@/lib/stage";

import AdjustDialog from "./AdjustDialog";
import LeftOut, { type LeftPiece } from "./LeftOut";
import ManualPick from "./ManualPick";
import MovedNote, { type Moved } from "./MovedNote";
import { DESKTOP_PILL, SAVE_BAR } from "./save-bar";
import SaveNote, { SAVE_NOTE_ID } from "./SaveNote";

// Ścieżka „zrzut → Uporządkuj → propozycja → Biorę to”. Nic nie jest zapisywane przed „Biorę to” (reguła 3),
// a tekst zostaje w polu przy każdym błędzie (reguła 5). Bez liczników i czerwieni (reguła 2).
// Bez zgody na AI (S-09) „Uporządkuj” nie wysyła tekstu, tylko pokazuje kartę zgody nad polem.
// Tekst i propozycja są też szkicem w localStorage (S-03, src/lib/draft.ts): wracają po przeładowaniu,
// przejściu pod inny adres i zamknięciu karty; szkic znika po udanym „Biorę to”, „Wyczyść szkic” i „Wyloguj”.
// Tryb bez AI (S-03, FR-009, reguła 5): gdy „Uporządkuj” nie daje propozycji (brak zgody, limit, błąd modelu
// lub sieci), użytkownik może spróbować ponownie albo sam wybrać do 3 fragmentów tekstu (ManualPick).
// Kolejność na telefonie (S-24, raport z 26.12): najpierw wynik i jego zapis, a własny tekst z „Popraw tekst” pod nimi.
// Jedna główna akcja naraz (uwagi Karoliny, 1.12, src/lib/dump-view.ts): przy gotowym wyniku pole zwija się
// do ramki z „Popraw tekst”, a przy karcie zgody „Uporządkuj” znika.
// Poprawianie propozycji (S-02, FR-007, FR-008): „Na później” i „Na dziś” przy sprawach, reguły w src/lib/adjust-proposal.ts.
// Zmiany są tylko w stanie i szkicu; zapis dalej wyłącznie po „Biorę to”.
// Na komputerze (lg, S-16) gotowa propozycja zmienia etap strony: pole koloru robi się lawendowe i pokazuje tekst zrzutu,
// a po prawej zostają same karty i „Biorę to”.

/** Otwarte pytanie: którą sprawę zamienić albo czy odłożyć termin na dziś. */
type Question =
  | { kind: "swap"; incoming: DayItem }
  | { kind: "deadline"; item: DayItem; then: "move" | "save" | { swapFor: DayItem } };

type Status = "idle" | "consenting" | "sorting" | "saving";

const FALLBACK_ERROR = "Coś poszło nie tak. Twój tekst zostaje w polu — spróbuj jeszcze raz.";
const EMPTY_PROPOSAL =
  "Nie udało się wyłowić z tekstu konkretnych spraw. Dopisz coś własnymi słowami i spróbuj jeszcze raz.";
const MAX_CHARS = 5000;
const SAVE_DELAY_MS = 300;
// Prawda także wtedy, gdy model coś pominął: nie mówimy, że w planie jest wszystko z tekstu.
const NOTHING_NEW = "Nie widzę tu nowych spraw. Plan na dziś zostaje bez zmian.";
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

// Koncepcja A · Agenda: tylko klasy tokenów. Główna akcja stanu (dump-view.ts) to pełna pigułka przyklejona
// nad dolnym paskiem nawigacji; akcje drugorzędne to pigułki z obrysem albo bez tła.
const stickyAction = "sticky bottom-safe-24 lg:bottom-safe-4 z-10";
const primaryPill = `min-h-12 w-full text-base shadow-lg ${DESKTOP_PILL}`;
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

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

/** Komunikat w regionie `aria-live`: ikona tylko przy treści, kolor ostrzeżenia zamiast czerwieni (reguła 2). */
function StatusText({ text }: { text: string }) {
  return text ? (
    <>
      <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span>{text}</span>
    </>
  ) : null;
}

/** Zrobiona sprawa z planu: zostaje w widoku jak na „Dzisiaj”, ale nic się z nią tu nie robi (S-12). */
function DoneCard({ item, n }: { item: PlannedItem; n: number }) {
  return (
    <li
      data-testid="plan-done"
      className="bg-mint-surface text-mint-ink flex items-center gap-3 rounded-2xl p-4 pl-5 lg:gap-5 lg:rounded-3xl lg:p-6"
    >
      <span
        aria-hidden="true"
        className="flex size-7 shrink-0 items-center justify-center text-xs font-bold lg:h-auto lg:w-9 lg:justify-start lg:text-5xl lg:leading-none lg:tracking-tighter"
      >
        {n}
      </span>
      <p className="min-w-0 flex-1 font-medium wrap-anywhere line-through lg:text-xl">{item.title}</p>
      <span className="flex shrink-0 items-center gap-1.5 text-xs font-medium">
        <Check aria-hidden="true" strokeWidth={3} className="size-4" />
        Zrobione
      </span>
    </li>
  );
}

/** Blok propozycji z lawendową krawędzią, sprawa z planu i wybrana ręcznie z błękitną; numer 1–3 tylko dla pozycji „Dzisiaj”. */
function ItemCard({ item, n, children }: { item: DayItem; n?: number; children?: ReactNode }) {
  const planned = item.plan_id !== undefined;
  // Błękit: sprawa z planu albo wybrana ręcznie; lawenda tylko dla propozycji AI.
  const calm = planned || isManualItem(item);
  return (
    <li className="border-border bg-card relative flex items-start gap-3 overflow-hidden rounded-2xl border p-4 pl-5 lg:gap-5 lg:rounded-3xl lg:p-6 lg:shadow-sm">
      <span
        aria-hidden="true"
        className={`absolute inset-y-3 left-0 w-1.5 rounded-r-full lg:hidden ${calm ? "bg-sky-ink" : "bg-lavender-ink"}`}
      />
      {n ? (
        <span
          aria-hidden="true"
          className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold lg:h-auto lg:w-9 lg:justify-start lg:bg-transparent lg:text-5xl lg:leading-none lg:tracking-tighter ${calm ? "bg-sky-surface text-sky-ink" : "bg-lavender-surface text-lavender-ink"}`}
        >
          {n}
        </span>
      ) : null}
      <div className="min-w-0 lg:flex lg:flex-1 lg:items-start lg:justify-between lg:gap-5">
        <div className="contents lg:block lg:min-w-0">
          <p className="font-semibold break-words lg:text-xl lg:tracking-tight lg:text-pretty 2xl:text-2xl">
            {item.title}
          </p>
          {/* Sprawę z planu użytkownik już zna: krótsza karta zostawia miejsce nowej, żeby było ją widać od razu. */}
          {planned ? (
            <p className="text-sky-ink mt-1 text-sm font-medium lg:text-base">Już w planie</p>
          ) : (
            <p className="text-muted-foreground mt-1 text-sm break-words lg:text-base">{item.next_action}</p>
          )}
          {item.is_hard && item.due_date ? (
            <p className="bg-peach-surface text-peach-ink ring-peach-ink/20 mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ring-1">
              <CalendarDays aria-hidden="true" className="size-3.5 shrink-0" />
              Termin: {formatDue(item.due_date)}
            </p>
          ) : null}
        </div>
        {children}
      </div>
    </li>
  );
}

/** Przycisk przeniesienia; tytuł sprawy jest w nazwie dla czytnika ekranu, bo takich przycisków jest kilka. */
function MoveButton({
  to,
  item,
  disabled,
  onClick,
}: {
  to: "today" | "later";
  item: DayItem;
  disabled: boolean;
  onClick: () => void;
}) {
  const Icon = to === "today" ? ArrowUp : ArrowDown;
  const label = to === "today" ? "Na dziś" : "Na później";
  return (
    <Button
      type="button"
      variant="outline"
      disabled={disabled}
      onClick={onClick}
      aria-label={`${label}: ${item.title}`}
      // Zapas na przyklejony pasek z dwoma zdaniami: przycisk z fokusem klawiatury nie chowa się pod nim.
      className="mt-3 scroll-mb-28 lg:mt-0"
    >
      <Icon aria-hidden="true" />
      {label}
    </Button>
  );
}

interface DumpFlowProps {
  hasConsent: boolean;
  userId?: string;
  /** Początek dnia użytkownika (Ustawienia): decyduje, czy szkic propozycji i termin są z dzisiaj. */
  clock: DayClock;
  /** Plan na dziś, do którego dołączą nowe sprawy (S-12). Pusty także, gdy nie udało się go odczytać. */
  plan: PlannedItem[];
  /** Dzień tego planu: w karcie otwartej od wczoraj plan z wczoraj nie jest już planem na dziś. */
  planDay: string;
}

export default function DumpFlow({ hasConsent, userId, clock, plan: planOnLoad, planDay }: DumpFlowProps) {
  // Od wczytania strony plan mógł się zmienić gdzie indziej (telefon): serwer odmawia zapisu i oddaje bieżący.
  const [saved, setSaved] = useState({ plan: planOnLoad, day: planDay });
  const plan = saved.plan;
  const [text, setText] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [proposal, setProposal] = useState<DayProposal | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  // Ostatnio przeniesiona sprawa: widoczny komunikat, ten sam dla czytnika ekranu (MovedNote).
  const [moved, setMoved] = useState<Moved | null>(null);
  // Nowa sprawa nie zmieściła się obok planu: „Później” jest od razu otwarte i mówi, jak ją zamienić.
  const [laterOpen, setLaterOpen] = useState(false);
  const [consented, setConsented] = useState(hasConsent);
  const [askConsent, setAskConsent] = useState(false);
  const [consentMessage, setConsentMessage] = useState("");
  const consentCard = useRef<HTMLElement>(null);
  // Tryb bez AI: `canManual` pokazuje „Spróbuj ponownie” i „Wybierz sam do 3 rzeczy”,
  // `options` (nie null) pokazuje listę do wyboru zbudowaną z bieżącego tekstu.
  const [canManual, setCanManual] = useState(false);
  const [options, setOptions] = useState<ManualOption[] | null>(null);
  // Kawałki tekstu, których nie użyła żadna sprawa (S-25), i ten dodany przed chwilą.
  const [missing, setMissing] = useState<string[]>([]);
  // Kawałki, które są nastrojem albo tłem (S-26): zdanie z cytatem zamiast miejsca na liście.
  const [context, setContext] = useState<string[]>([]);
  const [added, setAdded] = useState<string | null>(null);
  const addedRow = useRef<HTMLLIElement>(null);
  const focusMissing = useRef(false);
  const [restored, setRestored] = useState(false);
  // „Popraw tekst” przy gotowym wyniku: pole wraca, wynik zostaje, dopóki tekst się nie zmieni.
  const [editing, setEditing] = useState(false);
  const textArea = useRef<HTMLTextAreaElement>(null);
  // Po nowym wyniku „Uporządkuj” znika razem z fokusem: przenosimy go na nagłówek wyniku (nie przy odczycie szkicu).
  const focusResult = useRef(false);
  // To samo po przeniesieniu sprawy, ale bez przewijania strony.
  const focusMoved = useRef(false);
  // Po odmowie zapisu: przewinięcie i fokus na komunikat.
  const focusMessage = useRef(false);
  const messageLine = useRef<HTMLParagraphElement>(null);
  // Zapis szkicu dopiero po odczycie (inaczej pusty stan z serwera nadpisałby szkic) i nie po udanym „Biorę to”.
  const [draftLoaded, setDraftLoaded] = useState(false);
  const draftDone = useRef(false);
  const signedOut = useRef(false);
  const dirty = useRef(createDirtyFlag());
  const latest = useRef({ text, proposal, leftOut: missing, context });
  latest.current = { text, proposal, leftOut: missing, context };

  // Odczyt szkicu tylko po zamontowaniu: serwer renderuje puste pole, więc odczyt w render rozjechałby hydrację.
  // Celowy setState w efekcie: to jednorazowa synchronizacja z zewnętrznym magazynem po hydracji.
  /* eslint-disable react-hooks/set-state-in-effect -- odczyt localStorage możliwy dopiero po zamontowaniu */
  useEffect(() => {
    const storage = draftStorage();
    const draft = storage && userId ? loadDraft(storage, userId, new Date(), clock) : null;
    if (draft) {
      setText(draft.text);
      const joined = draft.proposal && rejoinPlan(draft.proposal, planOnLoad, dayKey(new Date(), clock));
      setProposal(joined && hasNew(joined) ? joined : null);
      setLaterOpen(joined !== null && waitingForPlace(joined).length > 0);
      setMissing(draft.leftOut ?? []);
      setContext(draft.context ?? []);
      setRestored(true);
    }
    setDraftLoaded(true);
  }, [userId, clock, planOnLoad]);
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
    // persistDraft czyta aktualny stan z `latest`, więc wystarczą tu zmiany tekstu i wyniku.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, proposal, missing, context, draftLoaded]);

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
    saveDraft(storage, userId, latest.current, new Date(), clock);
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
  }, [proposal, options]);

  useEffect(() => {
    if (!focusMoved.current) return;
    focusMoved.current = false;
    document.getElementById("proposal-heading")?.focus({ preventScroll: true });
  }, [proposal]);

  // Po „Dodaj” przycisk znika: fokus zostaje w tym samym wierszu, więc Tab prowadzi do następnego.
  useEffect(() => {
    if (!focusMissing.current) return;
    focusMissing.current = false;
    addedRow.current?.focus({ preventScroll: true });
  }, [added]);

  useEffect(() => {
    if (!focusMessage.current || !message) return;
    focusMessage.current = false;
    messageLine.current?.focus({ preventScroll: true });
    messageLine.current?.scrollIntoView({ block: "center" });
  }, [message]);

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

  function clearMissing() {
    setMissing([]);
    setContext([]);
    setAdded(null);
  }

  async function sort() {
    setMessage("");
    setProposal(null);
    clearMissing();
    setCanManual(false);
    setOptions(null);
    if (!consented) {
      showConsentCard();
      return;
    }
    await requestProposal();
  }

  /** Nowe sprawy dołączają do planu na dziś; te, które się nie mieszczą, czekają w otwartym „Później”. */
  function showWithPlan(next: DayProposal, given = saved) {
    const day = dayKey(new Date(), clock);
    // Karta otwarta od wczoraj: tamten plan już nie jest na dziś. Jeśli dzisiaj powstał inny, odmówi serwer.
    const current = given.day === day ? given : { plan: [], day };
    setSaved(current);
    const merged = rejoinPlan(next, current.plan, day);
    if (!hasNew(merged)) {
      setProposal(null);
      setMessage(NOTHING_NEW);
      return false;
    }
    setLaterOpen(waitingForPlace(merged).length > 0);
    setProposal(merged);
    return true;
  }

  async function requestProposal() {
    setStatus("sorting");
    setMessage("");
    setProposal(null);
    clearMissing();
    setMoved(null);
    setCanManual(false);
    setOptions(null);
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
    // Liczone z odpowiedzi, a nie z tego, co widać: sprawa, którą plan już ma, znika z propozycji, ale nie zginęła.
    const unused = leftOut(
      text,
      [...next.today, ...next.later].map((item) => item.source_text),
    );
    const judged = Array.isArray(data.context) ? (data.context as unknown[]) : [];
    const mood = unused.filter((piece) => judged.includes(piece));
    setMissing(unused.filter((piece) => !mood.includes(piece)));
    setContext(mood);
    setEditing(false);
    focusResult.current = true;
    showWithPlan(next);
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
    const next = manualOptions(text);
    if (next.length === 0) {
      setMessage(NO_FRAGMENTS);
      return;
    }
    setEditing(false);
    clearMissing();
    focusResult.current = true;
    setOptions(next);
  }

  /** Każda zmiana propozycji: stan, komunikat o skutku i fokus na „Dzisiaj”, bo kliknięty przycisk zniknął. */
  function applyMove(next: DayProposal, change: Moved) {
    setProposal(next);
    setMoved(change);
    setAdded(null);
    setMessage("");
    setQuestion(null);
    focusMoved.current = true;
  }

  /** Pominięty kawałek tekstu staje się sprawą w „Później” (decyzja autora 2.01.2027); na dziś bierze go „Na dziś”. */
  function addMissing(piece: string) {
    const item: DayItem = { ...manualItem(piece), bucket: "later" };
    setMessage("");
    setMoved(null);
    setAdded(piece);
    if (proposal) {
      setProposal({ ...proposal, later: [...proposal.later, item] });
      focusMissing.current = true;
    } else if (showWithPlan({ today: [], later: [item] })) {
      // Dotąd nie było czego zatwierdzać: wynik pojawia się nad listą, więc pokazujemy go razem z tą sprawą.
      setLaterOpen(true);
      setEditing(false);
      focusResult.current = true;
    }
  }

  const waits = (item: DayItem): Moved => ({ to: "later", title: item.title });

  function putLater(item: DayItem) {
    if (!proposal) return;
    if (isUrgent(item, dayKey(new Date(), clock))) setQuestion({ kind: "deadline", item, then: "move" });
    else applyMove(moveToLater(proposal, item, false), waits(item));
  }

  function putToday(item: DayItem) {
    if (!proposal) return;
    if (isTodayFull(proposal)) setQuestion({ kind: "swap", incoming: item });
    else applyMove(moveToToday(proposal, item), { to: "today", title: item.title });
  }

  function chooseSwap(outgoing: DayItem, incoming: DayItem) {
    if (!proposal) return;
    if (isUrgent(outgoing, dayKey(new Date(), clock))) {
      setQuestion({ kind: "deadline", item: outgoing, then: { swapFor: incoming } });
    } else applyMove(swapToday(proposal, outgoing, incoming, false), waits(outgoing));
  }

  function confirmDeadline({ item, then }: Extract<Question, { kind: "deadline" }>) {
    if (!proposal) return;
    if (then === "save") {
      const next = confirmLater(proposal, item);
      setProposal(next);
      setQuestion(null);
      void accept(next);
    } else if (then === "move") applyMove(moveToLater(proposal, item, true), waits(item));
    else applyMove(swapToday(proposal, item, then.swapFor, true), waits(item));
  }

  async function accept(day: DayProposal) {
    // Termin na dziś w „Później” bez potwierdzenia: nadmiar pilnych po zamianie albo propozycja sprzed początku dnia (reguła 7).
    const pending = unconfirmedDeadline(day, dayKey(new Date(), clock));
    if (pending) {
      setQuestion({ kind: "deadline", item: pending, then: "save" });
      return;
    }
    await savePlan(day);
  }

  async function saveManual(selected: string[]) {
    // `source_text` pozycji ręcznej to wybrany fragment, więc serwer sprawdza ją tym samym walidatorem (reguła 4).
    const picked = { today: selected.map(manualItem), later: [] };
    if (plan.length === 0) {
      await savePlan(picked);
      return;
    }
    // Na dziś jest już plan: przed zapisem widać go razem z wyborem, tak jak przy propozycji (reguła 3).
    setMessage("");
    setMoved(null);
    setCanManual(false);
    setOptions(null);
    focusResult.current = true;
    showWithPlan(picked);
  }

  /** Wspólny zapis „Biorę to” i „Biorę te rzeczy”: przy błędzie tekst, propozycja i wybór zostają. */
  async function savePlan(day: DayProposal) {
    setStatus("saving");
    setMessage("");
    const { ok, data } = await postJson("/api/plan", { dumpText: text, ...planRequest(plan, day) });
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
    // Komunikat jest nad kartami, a przycisk pod nimi: bez tego na telefonie nie widać, dlaczego nic się nie zapisało.
    focusMessage.current = true;
    const current = data.code === "plan_changed" ? readPlanned(data.plan) : null;
    if (current) {
      // Bez zapisu: pokazujemy bieżący plan z tymi samymi nowymi sprawami, a zatwierdza znowu użytkownik.
      const next = { plan: current, day: dayKey(new Date(), clock) };
      setSaved(next);
      setMoved(null);
      // Te same sprawy zapisane już gdzie indziej: nie ma czego zatwierdzać, więc zostaje komunikat o tym.
      if (proposal && !showWithPlan(day, next)) return;
    }
    // Godzina początku dnia zmieniona w innej karcie: dla serwera termin jest już na dziś, a tu jeszcze nie.
    // Pytamy z dniem serwera, bo sam komunikat zostawiłby użytkownika bez sposobu na potwierdzenie.
    const pending =
      data.code === "deadline_unconfirmed" && typeof data.day === "string" ? unconfirmedDeadline(day, data.day) : null;
    if (pending) {
      focusMessage.current = false;
      setQuestion({ kind: "deadline", item: pending, then: "save" });
    } else setMessage(errorOf(data));
  }

  function clearAll() {
    const storage = draftStorage();
    if (storage && userId) clearDraft(storage, userId);
    setText("");
    setProposal(null);
    clearMissing();
    setMessage("");
    setRestored(false);
    setCanManual(false);
    setOptions(null);
    setEditing(false);
  }

  const closeQuestion = () => {
    setQuestion(null);
  };

  const busy = status !== "idle";
  const rows = proposal ? dayRows(plan, proposal.today) : [];
  const waiting = proposal ? waitingForPlace(proposal) : [];
  const note = !proposal ? "" : waiting.length > 0 ? CROWDED_NOTE : laterNote(rows.length, proposal.later.length);
  // Kawałek, który plan już ma do zrobienia, nie jest pominięty: widać go wyżej albo na „Dzisiaj”.
  const planTitles = new Set(plan.filter((item) => item.status === "active").map((item) => titleKey(item.title)));
  const addedTo = (piece: string): LeftPiece["addedTo"] => {
    const isIt = (item: DayItem) => isManualItem(item) && item.source_text === piece;
    if (proposal?.today.some(isIt)) return "today";
    return proposal?.later.some(isIt) ? "later" : null;
  };
  const pieces = missing
    .filter((piece) => !planTitles.has(titleKey(manualItem(piece).title)))
    .map((piece): LeftPiece => ({ text: piece, addedTo: addedTo(piece) }));
  const saveNotes = proposal
    ? [
        makesRoomNote(doneInPlan(plan, proposal.today.length).leaving.map((item) => item.title)),
        waitingNote(waiting.map((item) => item.title)),
        leftOutNote(pieces.filter((piece) => piece.addedTo === null).map((piece) => piece.text)),
      ].filter(Boolean)
    : [];
  // Własny wybór dołączony do planu wygląda tak samo, ale to nie propozycja AI: bez lawendy i jej nagłówka.
  const byHand =
    proposal !== null &&
    [...proposal.today, ...proposal.later].every((item) => item.plan_id !== undefined || isManualItem(item));
  // Serwer przyjmuje najwyżej tyle nowych spraw naraz; następna zablokowałaby zapis całej propozycji.
  const tooMany =
    proposal !== null &&
    [...proposal.today, ...proposal.later].filter((item) => item.plan_id === undefined).length >= MAX_FRAGMENTS;
  const missingList =
    pieces.length > 0 ? (
      <LeftOut
        pieces={pieces}
        announcement={added ? `Dodane do „Później”: ${added}` : ""}
        where={proposal && !byHand ? "propozycji" : "planie"}
        disabled={busy}
        full={tooMany}
        onAdd={addMissing}
        rowToFocus={added}
        rowRef={addedRow}
      />
    ) : null;
  const view = dumpView({ askConsent, hasProposal: proposal !== null, hasFragments: options !== null, editing });

  // Na komputerze zwinięty tekst idzie do pola koloru po lewej (AppPage), poza drzewo tej wyspy.
  const root = useRef<HTMLDivElement>(null);
  const desktop = useDesktop();
  const [panel, setPanel] = useState<Element | null>(null);
  useEffect(() => {
    setPanel(root.current?.closest("[data-stage]")?.querySelector("[data-stage-slot]") ?? null);
  }, []);
  const inPanel = desktop && panel !== null;
  // Lawenda tylko przy propozycji AI (nie przy ręcznym wyborze) i nie podczas „Popraw tekst”.
  useStage(root, proposal && view.textCollapsed && !byHand ? "proposal" : "start");

  const collapsedText = (
    <div data-testid="dump-collapsed" className={inPanel ? "mt-6" : "bg-muted rounded-2xl p-4"}>
      {/* Margines wewnętrzny na zewnątrz akapitu: line-clamp odsłoniłby w nim kawałek następnego wiersza. */}
      <div className={inPanel ? "bg-card text-foreground rounded-2xl px-5 py-4" : "text-muted-foreground text-sm"}>
        <p className="line-clamp-8 break-words whitespace-pre-line">{text}</p>
      </div>
      <Button
        type="button"
        variant={inPanel ? "outline" : "ghost"}
        disabled={busy}
        onClick={() => {
          setEditing(true);
        }}
        className={inPanel ? "text-foreground mt-4" : "hover:bg-card mt-1 -ml-3"}
      >
        <Pencil aria-hidden="true" />
        Popraw tekst
      </Button>
    </div>
  );

  return (
    <div ref={root} className="flex flex-col gap-4">
      {askConsent ? (
        <section
          ref={consentCard}
          tabIndex={-1}
          aria-labelledby="consent-card-heading"
          data-testid="consent-card"
          className="bg-lavender-surface flex flex-col gap-4 rounded-3xl p-4 focus:outline-none"
        >
          <ConsentText headingId="consent-card-heading" />
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
            <div className={stickyAction}>
              <Button type="button" disabled={busy} onClick={() => void agreeAndSort()} className={primaryPill}>
                {status === "consenting" ? "Zapisuję zgodę…" : "Zgadzam się i porządkuj"}
              </Button>
            </div>
            <Button type="button" variant="outline" disabled={busy} onClick={notNow} className="w-full lg:w-auto">
              Nie teraz
            </Button>
          </div>
          <p role="status" aria-live="polite" className="text-warning flex items-start gap-2 text-sm">
            <StatusText text={consentMessage} />
          </p>
        </section>
      ) : null}
      {restored ? (
        <div
          data-testid="draft-restored"
          className="bg-sky-surface text-sky-ink flex items-center justify-between gap-3 rounded-2xl py-1 pr-1 pl-4 text-sm"
        >
          <p>Wróciliśmy do Twojego szkicu.</p>
          <Button type="button" variant="ghost" disabled={busy} onClick={clearAll} className="hover:bg-card shrink-0">
            Wyczyść szkic
          </Button>
        </div>
      ) : null}
      {view.textCollapsed ? null : (
        <textarea
          ref={textArea}
          aria-labelledby="tresc"
          value={text}
          // Zmiana w trakcie porządkowania zostawiłaby wynik niepasujący do tekstu.
          readOnly={busy}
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
            clearMissing();
            setOptions(null);
          }}
          className="border-input bg-card placeholder:text-muted-foreground focus:outline-ring w-full rounded-2xl border p-4 text-base focus:outline-2 focus:outline-offset-2 lg:min-h-96 lg:rounded-3xl lg:p-7 lg:text-xl lg:leading-relaxed"
        />
      )}
      {/* „Uporządkuj” jako główna akcja jest przyklejone nad paskiem; „Uporządkuj ponownie” (obrys) zostaje w treści,
          bo wtedy główną akcją jest zapis wyniku (dump-view.ts, jedna główna akcja naraz). */}
      <div className="contents">
        {view.sortButton !== "hidden" ? (
          <div className={`lg:self-end ${view.sortButton === "primary" ? stickyAction : ""}`}>
            <Button
              type="button"
              variant={view.sortButton === "primary" ? "default" : "outline"}
              disabled={busy || text.trim().length === 0}
              onClick={() => void sort()}
              className={view.sortButton === "primary" ? primaryPill : "w-full lg:w-auto"}
            >
              {status === "sorting"
                ? "Porządkuję…"
                : view.sortButton === "primary"
                  ? "Uporządkuj"
                  : "Uporządkuj ponownie"}
            </Button>
          </div>
        ) : null}
        {/* Nowa karta (zgłoszenie autora 30.11): przejście pod /zgoda nie przerywa pracy nad zrzutem.
          Tekst i propozycja i tak przetrwałyby przejście dzięki szkicowi (S-03, FR-004). */}
        {!view.textCollapsed ? (
          <a
            href="/zgoda"
            target="_blank"
            rel="noopener"
            className={`text-link -mt-2 inline-flex min-h-11 items-center gap-2 self-start rounded-full text-sm underline underline-offset-4 lg:self-end ${focus}`}
          >
            <Info aria-hidden="true" className="size-4 shrink-0" />
            Co wysyłamy do AI
          </a>
        ) : null}
      </div>

      {/* Pusty region zostaje w DOM (czytnik ekranu), ale nie odsuwa wyniku od góry, gdy nie ma nad nim pola. */}
      <p
        ref={messageLine}
        tabIndex={-1}
        role="status"
        aria-live="polite"
        className={`text-warning flex items-start gap-2 text-sm focus:outline-none lg:empty:-mt-4 ${view.textCollapsed ? "empty:-mt-4" : ""}`}
      >
        <StatusText text={message} />
      </p>

      {canManual && !options ? (
        <div data-testid="no-ai-options" className="flex flex-col gap-2 lg:flex-row">
          <Button
            type="button"
            variant="outline"
            disabled={busy || text.trim().length === 0}
            onClick={() => void sort()}
            className="w-full lg:w-auto"
          >
            Spróbuj ponownie
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={busy || text.trim().length === 0}
            onClick={pickManually}
            className="w-full lg:w-auto"
          >
            Wybierz sam do 3 rzeczy
          </Button>
        </div>
      ) : null}

      {options ? (
        <ManualPick
          options={options}
          busy={busy}
          joinsPlan={plan.length > 0}
          onSave={(selected) => void saveManual(selected)}
        />
      ) : null}

      {/* Nad propozycją: niżej na telefonie chowałoby się pod krawędzią, a to jedyne miejsce, gdzie widać pomyłkę. */}
      {context.length > 0 ? (
        <p id="context-note" className="text-muted-foreground text-sm wrap-anywhere">
          {contextNote(context)}
        </p>
      ) : null}

      {proposal ? (
        /* Na komputerze o propozycji mówi nagłówek w polu koloru, więc tu zostają same karty. */
        <section
          className={`${byHand ? "bg-sky-surface" : "bg-lavender-surface"} rounded-3xl p-4 ${editing ? "" : "lg:bg-transparent lg:p-0"}`}
        >
          {/* Nagłówek strony mówi wtedy „Propozycja na dziś”; po „Popraw tekst” wraca pytanie, więc etykieta jest tu. */}
          {editing && !byHand ? (
            <p className="text-lavender-ink flex items-center gap-2 text-sm font-semibold">
              <Sparkles aria-hidden="true" className="size-4 shrink-0" />
              Propozycja
            </p>
          ) : null}
          <h2
            id="proposal-heading"
            tabIndex={-1}
            // Fokus po wyniku omija zdanie stojące wyżej, więc czytnik ekranu dostaje je razem z nagłówkiem.
            aria-describedby={context.length > 0 ? "context-note" : undefined}
            className={`mt-1 text-xl font-bold tracking-tight focus:outline-none ${editing || byHand ? "" : "lg:sr-only"}`}
          >
            Dzisiaj
          </h2>
          {rows.length > 0 ? (
            <ul className={`mt-3 flex flex-col gap-2 lg:gap-3 ${editing || byHand ? "" : "lg:mt-0"}`}>
              {rows.map((row, index) =>
                row.done ? (
                  <DoneCard key={row.item.id} item={row.item} n={index + 1} />
                ) : (
                  <ItemCard key={rowKey(row.item)} item={row.item} n={index + 1}>
                    <MoveButton
                      to="later"
                      item={row.item}
                      disabled={busy}
                      onClick={() => {
                        putLater(row.item);
                      }}
                    />
                  </ItemCard>
                ),
              )}
            </ul>
          ) : (
            <p className="text-muted-foreground mt-3 text-sm">
              Na dziś nic pilnego. Możesz odpocząć albo wybrać coś z „Później”.
            </p>
          )}

          <MovedNote moved={moved} />

          {/* „Później” bez licznika pozycji (reguła 2): zwijany wiersz ze stałym opisem. */}
          {proposal.later.length > 0 ? (
            <details
              open={laterOpen}
              onToggle={(e) => {
                setLaterOpen(e.currentTarget.open);
              }}
              className="group bg-card lg:bg-muted mt-3 rounded-2xl px-4 lg:px-6"
            >
              <summary
                className={`flex min-h-12 cursor-pointer scroll-mb-28 list-none items-center justify-between gap-3 rounded-2xl py-3 lg:min-h-14 ${focus}`}
              >
                <span className="min-w-0">
                  <span className="block font-medium lg:font-semibold">Później</span>
                  {note ? <span className="text-muted-foreground block text-sm">{note}</span> : null}
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className="text-muted-foreground size-5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                />
              </summary>
              <ul className="flex flex-col gap-2 pb-4">
                {proposal.later.map((item) => (
                  <ItemCard key={rowKey(item)} item={item}>
                    <MoveButton
                      to="today"
                      item={item}
                      disabled={busy}
                      onClick={() => {
                        putToday(item);
                      }}
                    />
                  </ItemCard>
                ))}
              </ul>
            </details>
          ) : null}
        </section>
      ) : null}

      {/* Jedno miejsce w drzewie, z propozycją i bez niej: inaczej region dla czytnika ekranu powstawałby od nowa. */}
      {missingList}

      {proposal ? (
        <>
          <div className={SAVE_BAR}>
            {saveNotes.length > 0 ? <SaveNote lines={saveNotes} /> : null}
            <Button
              type="button"
              disabled={busy}
              aria-describedby={saveNotes.length > 0 ? SAVE_NOTE_ID : undefined}
              onClick={() => void accept(proposal)}
              className={primaryPill}
            >
              <Check aria-hidden="true" className="size-5" strokeWidth={2.5} />
              {status === "saving" ? "Zapisuję…" : "Biorę to"}
            </Button>
          </div>

          {question?.kind === "swap" ? (
            <AdjustDialog
              key="swap"
              title="Którą sprawę odłożyć?"
              actions={proposal.today.map((item) => ({
                label: item.title,
                onClick: () => {
                  chooseSwap(item, question.incoming);
                },
              }))}
              cancelLabel="Wróć"
              onCancel={closeQuestion}
            >
              Na dziś są już trzy. Wybierz, która zrobi miejsce dla „{question.incoming.title}”.
            </AdjustDialog>
          ) : null}
          {question?.kind === "deadline" ? (
            <AdjustDialog
              key={`deadline-${rowKey(question.item)}`}
              title="Odłożyć mimo terminu?"
              primary={{
                label: "Odłóż",
                onClick: () => {
                  confirmDeadline(question);
                },
              }}
              cancelLabel={question.then === "move" ? "Zostaw na dziś" : "Wróć"}
              onCancel={closeQuestion}
            >
              „{question.item.title}” ma termin {formatDue(question.item.due_date ?? "")}. Po „Biorę to” znajdziesz ją
              pod planem, w „Z terminem na dziś”.
            </AdjustDialog>
          ) : null}
        </>
      ) : null}

      {view.textCollapsed ? (inPanel ? createPortal(collapsedText, panel) : collapsedText) : null}
    </div>
  );
}
