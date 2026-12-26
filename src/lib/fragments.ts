import type { ProposalItem } from "./proposal";

// Tryb bez AI (FR-009, reguła 5): kandydaci na pozycje ręczne to dosłowne fragmenty zrzutu,
// więc `source_text` pozycji ręcznej ma pokrycie w tekście i przechodzi ten sam walidator co
// propozycja modelu (reguła 4). Moduł trafia do przeglądarki: bez zod i bez wartościowych
// importów z proposal.ts (tylko `import type`).

/** Ile fragmentów można wybrać: ten sam limit co `MAX_TODAY` w proposal.ts (reguła 1, pilnuje test). */
export const MAX_MANUAL = 3;
/** Najwyżej tyle fragmentów do wyboru (tyle samo pozycji przyjmuje /api/plan). */
export const MAX_FRAGMENTS = 30;
/** Limit tytułu w walidatorze (proposal.ts, `title.max(200)`). */
const MAX_TITLE = 200;
/** Ten sam próg co `MIN_SOURCE_CHARS` w proposal.ts: krótsze fragmenty walidator i tak odrzuci. */
const MIN_CONTENT_CHARS = 3;

export const MANUAL_NEXT_ACTION = "Zacznij od najmniejszego kroku.";

/** Kopia `hasContent` z proposal.ts (ten sam wzorzec i próg); spójność pilnuje test kontraktu. */
const hasContent = (s: string) => (s.match(/[\p{L}\p{N}]/gu) ?? []).length >= MIN_CONTENT_CHARS;

/** Jak `normalize` w proposal.ts: do wykrywania duplikatów. */
const normalizeKey = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

// Granice: nowa linia, „;”, „!”, „?” oraz kropka przed białym znakiem lub końcem tekstu
// (kropka w „5.12” czy „12.30” nie dzieli zdania).
const BOUNDARY = /\r?\n|[;!?]+|\.+(?=\s|$)/u;
const LEADING_MARKER = /^(?:[-*•–—]+|\d+[.)])\s+/u;
const TRAILING_PUNCTUATION = /[\s.,:;!?…\-–—]+$/u;

function clean(piece: string): string {
  return piece.trim().replace(LEADING_MARKER, "").replace(TRAILING_PUNCTUATION, "").trim();
}

/**
 * Fragmenty zrzutu w kolejności z tekstu: podział na linie i zdania, bez znaczników list
 * i końcowej interpunkcji, bez zbyt krótkich i bez duplikatów, najwyżej 30.
 * Każdy fragment jest dosłownym wycinkiem `text` (obcinamy tylko brzegi).
 */
export function splitFragments(text: string): string[] {
  const seen = new Set<string>();
  const fragments: string[] = [];
  for (const piece of text.split(BOUNDARY)) {
    const fragment = clean(piece);
    if (!hasContent(fragment)) continue;
    const key = normalizeKey(fragment);
    if (seen.has(key)) continue;
    seen.add(key);
    fragments.push(fragment);
    if (fragments.length === MAX_FRAGMENTS) break;
  }
  return fragments;
}

/** Przycięcie do `max` jednostek UTF-16 bez rozcinania pary zastępczej (emoji). */
export function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const last = cut.charCodeAt(cut.length - 1);
  return (last >= 0xd800 && last <= 0xdbff ? cut.slice(0, -1) : cut).trim();
}

/** Pozycja ręczna z wybranego fragmentu: `source_text` to ten sam fragment (reguła 4). */
export function manualItem(fragment: string): ProposalItem {
  return {
    title: truncate(fragment, MAX_TITLE),
    next_action: MANUAL_NEXT_ACTION,
    source_text: fragment,
    bucket: "today",
    is_hard: false,
    due_date: null,
  };
}

/** Czy sprawa pochodzi z ręcznego wyboru, a nie od AI (ekran nie daje jej koloru propozycji). */
export const isManualItem = (item: { next_action: string }) => item.next_action === MANUAL_NEXT_ACTION;
