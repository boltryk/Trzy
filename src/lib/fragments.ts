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

/** Linie i zdania zrzutu z treścią, w kolejności z tekstu, razem z powtórzeniami. */
const sentences = (text: string) => text.split(BOUNDARY).map(clean).filter(hasContent);

/**
 * Fragmenty zrzutu w kolejności z tekstu: podział na linie i zdania, bez znaczników list
 * i końcowej interpunkcji, bez zbyt krótkich i bez duplikatów, najwyżej 30.
 * Każdy fragment jest dosłownym wycinkiem `text` (obcinamy tylko brzegi).
 */
export function splitFragments(text: string): string[] {
  const seen = new Set<string>();
  const fragments: string[] = [];
  for (const fragment of sentences(text)) {
    const key = normalizeKey(fragment);
    if (seen.has(key)) continue;
    seen.add(key);
    fragments.push(fragment);
    if (fragments.length === MAX_FRAGMENTS) break;
  }
  return fragments;
}

/**
 * Część zaczynająca się od takiego słowa nie jest osobną sprawą („…, bo ma urodziny”), więc przed nim nie tniemy.
 * Słowa bez ogonków, bo na telefonie często pisze się „zeby” i „ktora” (zob. `withoutDiacritics`).
 */
const CONTINUES = new RegExp(
  "^\\s*(?:" +
    // „…, który”, „…, w którym”, „…, dzięki czemu”; sam rzeczownik przed „który” to już osobna sprawa („płyn, który…”)
    "(?:(?:bez|dla|do|dzieki|ku|miedzy|na|nad|o|obok|od|po|pod|podczas|przed|przez|przy|sposrod|u|w|we|wedlug|wsrod|z|za|ze)\\s+)?" +
    "(?:ktor[a-z]*|czego|czemu|czym|co|kogo|kim)|" +
    "(?:aby|gdyby|jakby|zeby)[a-z]*|" +
    "a|albo|ale|az|bo|by|choc|chociaz|czy|czyli|dlatego|dopoki|gdy|gdyz|gdzie|i|ile|iz|jak|jesli|jezeli|kiedy|kto|" +
    "lecz|lub|mimo|oraz|poki|pomimo|poniewaz|skad|to|tylko|wiec|zanim|ze" +
    ")(?![\\p{L}\\p{N}])",
  "iu",
);
/** Do porównania z listą wyżej. „Zęby” bez ogonków wyglądałyby jak „żeby”, więc najpierw znikają. */
const withoutDiacritics = (s: string) =>
  s.replace(/zęby/giu, "zęb").normalize("NFD").replace(/\p{M}/gu, "").replace(/[łŁ]/gu, "l");

/** Nawias otwarty przed przecinkiem i zamknięty za nim. Sam „)” (uśmiech, „2)”) nie liczy się. */
const isInParentheses = (before: string, after: string) =>
  before.lastIndexOf("(") > before.lastIndexOf(")") && /^[^()]*\)/u.test(after);

/** Czy przecinek pod `index` rozdziela rzeczy. Bez lookbehind: starszy Safari nie wczytałby przez niego całej wyspy. */
function isSeparator(fragment: string, index: number): boolean {
  const before = fragment.slice(0, index);
  const after = fragment.slice(index + 1);
  const isDecimal = /\d$/u.test(before) && /^\d/u.test(after);
  // Do rozpoznania słowa wystarczy początek; cały tekst przy każdym przecinku to zbędna praca w przeglądarce.
  return !isDecimal && !isInParentheses(before, after) && !CONTINUES.test(withoutDiacritics(after.slice(0, 40)));
}

/**
 * Części jednego fragmentu po przecinkach (S-14), np. „mleko, karma, spacer”. Pusta lista, gdy nie ma co dzielić,
 * czyli gdy mniej niż dwie części mają treść. Każda część to dosłowny wycinek, tak jak fragment (reguła 4).
 * Po „i” nie tniemy: „do Ani i Tomka” dałoby sprawę „Tomka”.
 */
export function splitParts(fragment: string): string[] {
  const pieces: string[] = [];
  let start = 0;
  for (let index = fragment.indexOf(","); index !== -1; index = fragment.indexOf(",", index + 1)) {
    if (!isSeparator(fragment, index)) continue;
    pieces.push(fragment.slice(start, index));
    start = index + 1;
  }
  pieces.push(fragment.slice(start));
  const parts = pieces.map(clean).filter(hasContent);
  return parts.length > 1 ? parts : [];
}

/**
 * Kawałki zrzutu, których nie użyła żadna sprawa z propozycji (S-25, FR-022): zdania, a w zdaniach z przecinkami ich
 * części. `sources` to cytaty (`source_text`) spraw. Kawałek jest użyty, gdy cytat zachodzi na niego w tekście choć
 * trochę: model cytuje krótko, więc reszta zdania to zwykle jego szczegóły, a nie osobna sprawa. Bez limitu liczby
 * kawałków, bo pominięcie nadmiaru też byłoby zniknięciem bez słowa.
 */
export function leftOut(text: string, sources: string[]): string[] {
  const dump = normalizeKey(text);
  let cursor = 0;
  const pieces = sentences(text)
    .flatMap((sentence) => {
      const parts = splitParts(sentence);
      return parts.length > 0 ? parts : [sentence];
    })
    .map((piece) => {
      const key = normalizeKey(piece);
      const start = dump.indexOf(key, cursor);
      cursor = start + key.length;
      return { text: piece, key, start, end: cursor };
    });

  const used = new Set<string>();
  for (const source of sources) {
    const quote = normalizeKey(source);
    if (quote === "") continue;
    const places: (typeof pieces)[] = [];
    const insideWords: (typeof pieces)[] = [];
    for (let at = dump.indexOf(quote); at !== -1; at = dump.indexOf(quote, at + quote.length)) {
      // „spać” w „wyspać” to nie ten cytat.
      if (/[\p{L}\p{N}]/u.test(dump.charAt(at - 1)) && /^[\p{L}\p{N}]/u.test(quote)) continue;
      // „spa” w „spać” tylko wtedy, gdy nie ma go jako całego słowa: model mógł urwać cytat w środku wyrazu.
      const cut = /[\p{L}\p{N}]$/u.test(quote) && /[\p{L}\p{N}]/u.test(dump.charAt(at + quote.length));
      (cut ? insideWords : places).push(pieces.filter((piece) => piece.start < at + quote.length && piece.end > at));
    }
    if (places.length === 0) places.push(...insideWords);
    // Ten sam cytat w kilku miejscach („mleko” i „odebrać mleko”): cały kawałek przed wyrwanym słowem, a wolny przed
    // użytym. Lepiej pokazać coś drugi raz, niż przemilczeć.
    const whole = normalizeKey(clean(source));
    const place =
      places.find((covered) => covered.some((piece) => piece.key === whole)) ??
      places.find((covered) => covered.some((piece) => !used.has(piece.key))) ??
      [];
    for (const piece of place) used.add(piece.key);
  }

  const left = new Map<string, string>();
  for (const { key, text: piece } of pieces) {
    if (!used.has(key) && !left.has(key)) left.set(key, piece);
  }
  return [...left.values()];
}

/** Pole do zaznaczenia w trybie bez AI: cały fragment albo jego część. */
export interface ManualOption {
  text: string;
  /** Pozycja całego fragmentu na liście, gdy to jego część; null, gdy to cały fragment. */
  partOf: number | null;
}

/**
 * Wszystko, co można zaznaczyć, w kolejności z tekstu: fragment, a zaraz po nim jego części. Całość zostaje do wyboru,
 * więc lista zakupów nie musi się rozpaść. Część o treści innego pola jest pomijana; części najwyżej 30 łącznie.
 */
export function manualOptions(text: string): ManualOption[] {
  const fragments = splitFragments(text);
  const seen = new Set(fragments.map(normalizeKey));
  const options: ManualOption[] = [];
  let left = MAX_FRAGMENTS;
  for (const fragment of fragments) {
    const whole = options.push({ text: fragment, partOf: null }) - 1;
    for (const part of splitParts(fragment)) {
      const key = normalizeKey(part);
      if (left === 0 || seen.has(key)) continue;
      seen.add(key);
      left -= 1;
      options.push({ text: part, partOf: whole });
    }
  }
  return options;
}

/**
 * Wybór po zaznaczeniu albo odznaczeniu pola, w kolejności z tekstu. Całość i jej części się wykluczają (ta sama rzecz
 * dwa razy w planie), więc nowe zaznaczenie zastępuje poprzednie. null: na dziś są już trzy inne (reguła 1).
 */
export function togglePick(options: ManualOption[], selected: number[], index: number): number[] | null {
  if (selected.includes(index)) return selected.filter((other) => other !== index);
  const kept = selected.filter((other) => options[other]?.partOf !== index && options[index]?.partOf !== other);
  return kept.length < MAX_MANUAL ? [...kept, index].sort((a, b) => a - b) : null;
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
