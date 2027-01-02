// Smoke test: proves the built app, the Cloudflare adapter and the Supabase magic-link flow still work together.
// Zero dependencies on purpose. Run against a live server with local Supabase (Mailpit included):
//   BASE_URL=http://localhost:4321 MAILPIT_URL=http://127.0.0.1:54324 node scripts/smoke.mjs

import { Buffer } from "node:buffer";
import { execFileSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:4321";
const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const email = `smoke-${Date.now()}@example.com`;
// Drugi użytkownik z osobnym słoikiem cookies: sprawdza RLS od strony użytkownika (FR-002, kryterium 5.7).
const emailB = `smoke-b-${Date.now()}@example.com`;
const jarA = new Map();
const jarB = new Map();
// S-08: trzeci użytkownik C usuwa wszystkie dane; osobny słoik, żeby A i B zostały nietknięte.
const emailC = `smoke-c-${Date.now()}@example.com`;
const jarC = new Map();
let tokenHashC = "";
let jar = jarA;
let tokenHash = "";
let tokenHashB = "";
// Surowe nagłówki Set-Cookie ostatniej odpowiedzi: do sprawdzenia flag ciasteczka sesji po logowaniu.
let lastSetCookies = [];

function cookieHeader() {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

function storeCookies(response) {
  lastSetCookies = response.headers.getSetCookie();
  for (const raw of lastSetCookies) {
    const [pair, ...attrs] = raw.split(";");
    const [name, ...rest] = pair.split("=");
    const expired = attrs.some((a) => /max-age=0/i.test(a.trim()));
    if (expired) jar.delete(name.trim());
    else jar.set(name.trim(), rest.join("="));
  }
}

async function request(path, { method = "GET", form, json } = {}) {
  const contentType = form ? "application/x-www-form-urlencoded" : json ? "application/json" : undefined;
  const response = await fetch(BASE_URL + path, {
    method,
    redirect: "manual",
    headers: {
      Cookie: cookieHeader(),
      Origin: BASE_URL,
      ...(contentType ? { "Content-Type": contentType } : {}),
    },
    body: form ? new URLSearchParams(form).toString() : json ? JSON.stringify(json) : undefined,
  });
  storeCookies(response);
  const body = json ? await response.json().catch(() => null) : null;
  return { status: response.status, location: response.headers.get("location") ?? "", body };
}

// Reads the newest mail sent to `address` from Mailpit and pulls token_hash out of the magic link.
// Mail delivery is asynchronous, so poll for up to ~10 s.
async function readMagicLink(address = email, store = (token) => (tokenHash = token)) {
  const query = encodeURIComponent(`to:"${address}"`);
  for (let attempt = 0; attempt < 20; attempt++) {
    const list = await fetch(`${MAILPIT_URL}/api/v1/search?query=${query}`).then((r) => r.json());
    const id = list.messages?.[0]?.ID;
    if (id) {
      const message = await fetch(`${MAILPIT_URL}/api/v1/message/${id}`).then((r) => r.json());
      const match = /token_hash=([^&"\s]+)/.exec(message.HTML ?? "");
      if (match) {
        store(match[1]);
        return { status: 200, location: "" };
      }
      return { status: 0, location: "mail without token_hash" };
    }
    await sleep(500);
  }
  return { status: 0, location: "no mail in Mailpit" };
}

const confirmForm = () => ({ token_hash: tokenHash, type: "email" });

// Kopia SAMPLE_DUMP z src/lib/ai/mock-provider.ts (smoke celowo nie importuje kodu aplikacji).
// Rozjazd nie przejdzie po cichu: pozycje mocka przestaną mieć pokrycie i krok „proposal” dostanie rejected > 0.
const SAMPLE_DUMP = [
  "Jutro do 12 wysłać raport kwartalny do Marty.",
  "Odpisać Michałowi w sprawie weekendu.",
  "Kupić karmę dla Sadika.",
  "Umówić przegląd auta.",
  "Przeczytać artykuł o śnie.",
  ...Array.from({ length: 15 }, (_, i) => `Drobna sprawa numer ${String(i + 1)}.`),
].join("\n");
let proposal = null;

// „Uporządkuj” z AI_PROVIDER=mock (scenariusz valid): 3 pozycje na dziś, nic odrzuconego.
async function requestProposal() {
  const result = await request("/api/proposal", { method: "POST", json: { dumpText: SAMPLE_DUMP } });
  proposal = result.body;
  const ok = result.status === 200 && proposal?.today?.length === 3 && proposal?.rejected === 0;
  return { status: ok ? 200 : result.status || 0, location: ok ? "" : JSON.stringify(proposal) };
}

// Plan, który widzi ekran „Wpisz” (S-12): id spraw z „Dzisiaj” bieżącego użytkownika i które z nich są zrobione.
async function seenPlan() {
  const { cards } = await todayCardTags();
  return { seen: cards.map((card) => card.id), done: cards.filter((c) => c.status === "done").map((c) => c.id) };
}

// „Biorę to”: zapis przez change_plan na prawdziwym Supabase (adapter plan-store.ts, RLS). Cały dotychczasowy plan
// jest odkładany (z potwierdzeniem terminu), więc drugi zapis daje znowu trzy sprawy, a pierwsze są w „Później”.
async function savePlan() {
  const items = [...(proposal?.today ?? []), ...(proposal?.later ?? [])];
  const shown = await seenPlan();
  const plan = { ...shown, keep: [], confirmed: shown.seen };
  const result = await request("/api/plan", { method: "POST", json: { dumpText: SAMPLE_DUMP, items, plan } });
  const ok = result.status === 200 && result.body?.redirect === "/dzisiaj";
  return { status: ok ? 200 : result.status || 0, location: ok ? "" : JSON.stringify(result.body) };
}

// S-02: podział ustala użytkownik, ale serwer nie wpuszcza 4 spraw na dziś (reguła 1) ani odłożonego terminu
// na dziś bez potwierdzenia (reguła 7). Raport z mocka ma twardy termin 29.11.2026, więc jest miniony.
// Strażnik: ten sam plan bez zmian zapisuje się w kroku „plan is saved”.
const planRefused =
  (change, status, code, extra = {}) =>
  async () => {
    const items = [...(proposal?.today ?? []), ...(proposal?.later ?? [])].map(change);
    const result = await request("/api/plan", { method: "POST", json: { dumpText: SAMPLE_DUMP, items, ...extra } });
    const ok = items.length === 5 && result.status === status && result.body?.code === code;
    return { status: ok ? status : result.status || 0, location: ok ? "" : JSON.stringify(result.body) };
  };

// Treść kart planu: <li data-testid="today-item" …>…</li>. Wyspa TodayList powtarza tytuły w atrybucie
// `props` elementu <astro-island>, więc tytuły liczymy tylko w kartach (karta nie zawiera zagnieżdżonych <li>).
const todayCards = (html) =>
  [...html.matchAll(/<li\b[^>]*data-testid="today-item"[^>]*>([\s\S]*?)<\/li>/g)].map((m) => m[1]);

// Reguła 1: po dwóch „Biorę to” jednego dnia /dzisiaj pokazuje 3 pozycje, nie 6, bo pierwsze zostały odłożone.
async function todayShowsLatestPlan() {
  const response = await fetch(BASE_URL + "/dzisiaj", { redirect: "manual", headers: { Cookie: cookieHeader() } });
  const html = await response.text();
  const cards = html.split('data-testid="today-item"').length - 1;
  const cardsHtml = todayCards(html).join("\n");
  const titles = (proposal?.today ?? []).map((item) => item.title);
  const eachOnce = titles.length > 0 && titles.every((title) => cardsHtml.split(title).length - 1 === 1);
  const ok = response.status === 200 && cards === 3 && todayCards(html).length === 3 && eachOnce;
  return {
    status: ok ? 200 : response.status,
    location: ok ? "" : `cards=${String(cards)} eachOnce=${String(eachOnce)}`,
  };
}

// S-06: zwinięte „Później”. Scenariusz valid daje dwie sprawy na później, a A zapisał ten sam plan dwa razy:
// każda ma być widoczna raz (starsza kopia ukryta), sekcja zwinięta i bez liczby spraw (reguła 2).
let laterItemId = "";

async function laterSection() {
  const response = await fetch(BASE_URL + "/dzisiaj", { redirect: "manual", headers: { Cookie: cookieHeader() } });
  const html = await response.text();
  const tag = /<details\b[^>]*data-testid="later-section"[^>]*>/.exec(html)?.[0] ?? "";
  const summary = /data-testid="later-section"[^>]*>\s*<summary\b[^>]*>([\s\S]*?)<\/summary>/.exec(html)?.[1] ?? "";
  const cards = [...html.matchAll(/<li\b[^>]*data-testid="later-item"[^>]*>([\s\S]*?)<\/li>/g)].map((m) => ({
    id: /\bdata-item-id="([^"]+)"/.exec(m[0])?.[1] ?? "",
    html: m[1],
  }));
  const label = summary
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return { status: response.status, collapsed: tag !== "" && !/\sopen\b/.test(tag), label, cards };
}

async function laterShowsEachItemOnce() {
  const page = await laterSection();
  const titles = (proposal?.later ?? []).map((item) => item.title);
  const cardsHtml = page.cards.map((card) => card.html).join("\n");
  const eachOnce = titles.length > 0 && titles.every((title) => cardsHtml.split(title).length - 1 === 1);
  laterItemId = page.cards[0]?.id ?? "";
  const ok =
    page.status === 200 &&
    page.collapsed &&
    page.label === "Później To nie na dziś. Może poczekać." &&
    page.cards.length === titles.length &&
    eachOnce &&
    laterItemId !== "";
  return {
    status: ok ? 200 : page.status || 0,
    location: ok
      ? ""
      : `cards=${String(page.cards.length)} collapsed=${String(page.collapsed)} label=${page.label} eachOnce=${String(eachOnce)}`,
  };
}

const patchLaterItem = (status) => async () =>
  laterItemId ? patchItem(laterItemId, status) : { status: 0, location: "no later item id" };

// Po odhaczeniu sprawa znika z „Później” po przeładowaniu, a jej starsza kopia nie wraca; po cofnięciu jest znowu.
const laterHasItem = (expected) => async () => {
  const page = await laterSection();
  const total = (proposal?.later ?? []).length;
  const found = page.cards.some((card) => card.id === laterItemId);
  const ok =
    page.status === 200 &&
    laterItemId !== "" &&
    found === expected &&
    page.cards.length === (expected ? total : total - 1);
  return {
    status: ok ? 200 : page.status || 0,
    location: ok ? "" : `cards=${String(page.cards.length)} found=${String(found)}`,
  };
};

// Kroki użytkownika B działają na jego słoiku cookies; słoik A zostaje nietknięty.
const asB = (run) => async () => {
  jar = jarB;
  try {
    return await run();
  } finally {
    jar = jarA;
  }
};

// Kroki użytkownika C na jego słoiku; anonimowe kroki na świeżym, pustym słoiku (bez żadnej sesji).
const withJar = (target) => (run) => async () => {
  jar = target;
  try {
    return await run();
  } finally {
    jar = jarA;
  }
};
const asC = withJar(jarC);
const asAnonymous = (run) => withJar(new Map())(run);

// B po zalogowaniu ma pusty „Dzisiaj”: zero kart i żaden tytuł z planu ani z „Później” A (RLS, nie filtr w UI).
async function todayOfBHasNothingOfA() {
  const response = await fetch(BASE_URL + "/dzisiaj", { redirect: "manual", headers: { Cookie: cookieHeader() } });
  const html = await response.text();
  const cards = html.split(/data-testid="(?:today|later)-item"/).length - 1;
  const titlesOfA = [...(proposal?.today ?? []), ...(proposal?.later ?? [])].map((item) => item.title);
  const leaked = titlesOfA.filter((title) => html.includes(title));
  const ok = response.status === 200 && titlesOfA.length > 0 && cards === 0 && leaked.length === 0;
  return {
    status: ok ? 200 : response.status,
    location: ok ? "" : `cards=${String(cards)} leaked=${JSON.stringify(leaked)}`,
  };
}

// S-07: historia zrzutów. Smoke nie importuje kodu aplikacji, więc karty czyta z HTML-a (data-dump-id i <time datetime>),
// a kursor `?before=` składa sam w formacie encodeCursor z src/lib/dumps.ts (base64url z JSON-a {createdAt, id}).
const EDITED_TEXT = "Poprawiony tekst zrzutu ze smoke.";
let dumpsOfA = [];

async function historyPage(path = "/historia") {
  const response = await fetch(BASE_URL + path, { redirect: "manual", headers: { Cookie: cookieHeader() } });
  const html = await response.text();
  const cards = [...html.matchAll(/data-dump-id="([^"]+)"[\s\S]*?datetime="([^"]+)"/gi)].map((m) => ({
    id: m[1],
    createdAt: m[2],
  }));
  return { status: response.status, html, cards };
}

const cursorOf = (card) =>
  Buffer.from(JSON.stringify({ createdAt: card.createdAt, id: card.id })).toString("base64url");
const newestOfA = () => dumpsOfA[0]?.id ?? "brak";

// A widzi oba swoje zrzuty z dwóch „Biorę to”, od najnowszego.
async function historyListsDumpsOfA() {
  const page = await historyPage();
  dumpsOfA = page.cards;
  const ok = page.status === 200 && dumpsOfA.length === 2;
  return { status: ok ? 200 : page.status, location: ok ? "" : `cards=${String(dumpsOfA.length)}` };
}

// Kursor złożony na prawdziwym PostgREST: strona „starsze niż najnowszy” ma tylko drugi zrzut.
async function olderPageSkipsNewest() {
  const [newest, older] = dumpsOfA;
  const page = await historyPage(`/historia?before=${cursorOf(newest)}`);
  const ids = page.cards.map((card) => card.id);
  const ok = page.status === 200 && ids.length === 1 && ids[0] === older?.id;
  return { status: ok ? 200 : page.status, location: ok ? "" : `ids=${JSON.stringify(ids)}` };
}

// Nowy tekst i „edytowano” na karcie najnowszego zrzutu A.
async function historyShowsEdit() {
  const page = await historyPage();
  const ok = page.status === 200 && page.html.includes(EDITED_TEXT) && page.html.includes("edytowano");
  return { status: ok ? 200 : page.status, location: ok ? "" : "brak nowego tekstu albo „edytowano”" };
}

// B nie widzi w swojej historii niczego z A. Strażnik: id A musi istnieć, inaczej test przechodziłby pusto.
async function historyOfBHasNothingOfA() {
  const page = await historyPage();
  const leaked = dumpsOfA.some((card) => page.html.includes(card.id)) || page.html.includes(EDITED_TEXT);
  const ok = page.status === 200 && dumpsOfA.length > 0 && page.cards.length === 0 && !leaked;
  return {
    status: ok ? 200 : page.status,
    location: ok ? "" : `cards=${String(page.cards.length)} leaked=${String(leaked)}`,
  };
}

// Po usunięciu obu zrzutów A: pusta historia i pusty „Dzisiaj” razem z „Później” (kaskada items → dumps).
async function nothingLeftAfterDelete() {
  const history = await historyPage();
  const response = await fetch(BASE_URL + "/dzisiaj", { redirect: "manual", headers: { Cookie: cookieHeader() } });
  const today = await response.text();
  const todayCards = today.split(/data-testid="(?:today|later)-item"/).length - 1;
  const ok = history.status === 200 && history.cards.length === 0 && response.status === 200 && todayCards === 0;
  return {
    status: ok ? 200 : history.status,
    location: ok ? "" : `history=${String(history.cards.length)} today=${String(todayCards)}`,
  };
}

const patchDump = (id, content) => request(`/api/dumps/${id}`, { method: "PATCH", json: { content } });
const deleteDump = (id) => request(`/api/dumps/${id}`, { method: "DELETE", json: {} });

// Bieżąca wersja zgody (src/lib/consent-text.ts); smoke celowo nie importuje kodu aplikacji.
const CONSENT_VERSION = 3;

// S-09: zgoda na AI. Odmowa ma być 403 z kodem consent_required (nie inny błąd), a stan zgody czytamy
// z /zgoda (data-testid="consent-state"). Każda odmowa ma wcześniej pozytywnego strażnika (lekcja nr 7).
async function proposalRefusedForConsent() {
  const result = await request("/api/proposal", { method: "POST", json: { dumpText: SAMPLE_DUMP } });
  const ok = result.status === 403 && result.body?.code === "consent_required";
  return { status: ok ? 403 : result.status || 0, location: ok ? "" : JSON.stringify(result.body) };
}

const consentState = (expected) => async () => {
  const response = await fetch(BASE_URL + "/zgoda", { redirect: "manual", headers: { Cookie: cookieHeader() } });
  const html = await response.text();
  const state = /data-testid="consent-state"[^>]*>([^<]*)</.exec(html)?.[1] ?? "brak";
  const ok = response.status === 200 && state.startsWith(expected);
  return { status: ok ? 200 : response.status, location: ok ? "" : `state=${state}` };
};

// G-2: politykę prywatności da się przeczytać przed podaniem e-maila, więc strona i link do niej działają bez sesji.
// Kontakt sprawdzamy w treści: 200 z pustym adresem to też porażka (lekcja nr 12).
async function privacyPageForAnonymous() {
  const response = await fetch(BASE_URL + "/prywatnosc", { redirect: "manual" });
  const html = await response.text();
  const problems = [
    /<h1[^>]*>\s*Polityka prywatności\s*</.test(html) ? "" : "brak nagłówka",
    /href="mailto:[^"@\s]+@[^"\s]+"/.test(html) ? "" : "brak adresu kontaktowego",
  ].filter(Boolean);
  return { status: response.status, location: problems.join(", ") };
}

async function signinLinksToPrivacy() {
  const response = await fetch(BASE_URL + "/auth/signin", { redirect: "manual" });
  const ok = (await response.text()).includes('href="/prywatnosc"');
  return { status: response.status, location: ok ? "" : "brak linku do /prywatnosc" };
}

const withdrawConsent = () => request("/api/consent", { method: "DELETE", json: {} });

// S-03 (FR-009, reguła 5): ręczny plan bez AI. Pozycja ma kształt manualItem z src/lib/fragments.ts
// (smoke celowo nie importuje kodu aplikacji): fragment tekstu jako tytuł i jako source_text.
const MANUAL_FRAGMENT = "Kupić karmę dla Sadika";
const [SECOND_FRAGMENT, THIRD_FRAGMENT, FOURTH_FRAGMENT] = [
  "Umówić przegląd auta",
  "Przeczytać artykuł o śnie",
  "Odpisać Michałowi w sprawie weekendu",
];
const manualItem = (fragment) => ({
  title: fragment,
  next_action: "Zacznij od najmniejszego kroku.",
  source_text: fragment,
  bucket: "today",
  is_hard: false,
  due_date: null,
});

// S-08: historia C ma dokładnie `expected` kart (1 przed usunięciem konta, 0 po ponownym logowaniu).
const historyOfCHasCards = (expected) =>
  asC(async () => {
    const page = await historyPage();
    const ok = page.status === 200 && page.cards.length === expected;
    return { status: ok ? 200 : page.status, location: ok ? "" : `cards=${String(page.cards.length)}` };
  });

// Drugi magic link C po usunięciu konta: najnowszy mail musi mieć INNY token niż pierwszy (zużyty),
// inaczej krok logowania wysłałby stary kod i test sprawdzałby nie to, co trzeba.
async function readNewMagicLinkOfC() {
  const previous = tokenHashC;
  for (let attempt = 0; attempt < 20; attempt++) {
    let token = "";
    const result = await readMagicLink(emailC, (t) => (token = t));
    if (result.status !== 200) return result;
    if (token !== previous) {
      tokenHashC = token;
      return result;
    }
    await sleep(500);
  }
  return { status: 0, location: "no new mail for user C" };
}

const signInC = asC(() =>
  request("/api/auth/confirm", { method: "POST", form: { token_hash: tokenHashC, type: "email" } }),
);
const requestLinkC = asC(() => request("/api/auth/signin", { method: "POST", form: { email: emailC } }));

const saveManualPlan = (items, plan) =>
  request("/api/plan", { method: "POST", json: { dumpText: SAMPLE_DUMP, items, plan } });

// S-12 (FR-021): kolejny zrzut tego dnia. `change` decyduje, co z planem widzianym na stronie; brak planu to porażka,
// bo krok miał dokładać do czegoś.
const addToPlan = (fragment, change) => async () => {
  const shown = await seenPlan();
  if (shown.seen.length === 0) return { status: 0, location: "no plan to add to" };
  return saveManualPlan([manualItem(fragment)], { ...shown, confirmed: [], ...change(shown.seen) });
};
const keepAll = (seen) => ({ keep: seen.map((id, position) => ({ id, position })) });
const keepNothing = () => ({ keep: [] });

// S-12 cz. 2: przyciski na „Dzisiaj”. `target` dostaje id z planu i z „Później” bieżącego użytkownika.
const movePlan =
  (target, extra = {}) =>
  async () => {
    const shown = await seenPlan();
    const later = (await laterSection()).cards.map((card) => card.id);
    if (shown.seen.length === 0) return { status: 0, location: "no plan to change" };
    const plan = target(shown.seen, later);
    if (plan.some((id) => !id)) return { status: 0, location: "no later item to move" };
    return request("/api/items/move", { method: "POST", json: { ...shown, plan, confirmed: shown.seen, ...extra } });
  };
let planOfA = [];
async function rememberPlanOfA() {
  planOfA = (await seenPlan()).seen;
  const ok = planOfA.length === 3;
  return { status: ok ? 200 : 0, location: ok ? "" : `cards=${String(planOfA.length)}` };
}

// Tytuły w kartach planu, dokładnie te i w tej kolejności; w diagnostyce sama liczba kart (reguła 6).
const todayShows = (titles) => async () => {
  const response = await fetch(BASE_URL + "/dzisiaj", { redirect: "manual", headers: { Cookie: cookieHeader() } });
  const cards = todayCards(await response.text());
  const ok =
    response.status === 200 && cards.length === titles.length && titles.every((title, n) => cards[n].includes(title));
  return { status: ok ? 200 : response.status, location: ok ? "" : `cards=${String(cards.length)}` };
};

// Pozytywny strażnik wcześniejszego „0 kart” B: po ręcznym planie B widzi dokładnie 1 kartę z tym fragmentem.
async function todayOfBShowsManualItem() {
  const response = await fetch(BASE_URL + "/dzisiaj", { redirect: "manual", headers: { Cookie: cookieHeader() } });
  const html = await response.text();
  const cards = html.split('data-testid="today-item"').length - 1;
  const ok = response.status === 200 && cards === 1 && html.includes(MANUAL_FRAGMENT);
  return { status: ok ? 200 : response.status, location: ok ? "" : `cards=${String(cards)}` };
}

// Ciasteczko sesji (przegląd PR S-03): po logowaniu każde ciasteczko sb-*-auth-token ma HttpOnly i Secure
// (smoke działa na buildzie produkcyjnym). Strażnik (lekcja nr 7): najpierw ciasteczko sesji w ogóle jest.
// Przy porażce zwracamy nazwę i brakujące flagi, nigdy wartość ciasteczka (to sekret sesji).
function sessionCookieHasFlags() {
  const session = lastSetCookies
    .map((raw) => raw.split(";").map((part) => part.trim()))
    .filter(([pair]) => /^sb-.+-auth-token(\.\d+)?=/.test(pair))
    .filter((parts) => !parts.some((a) => /^max-age=0$/i.test(a)));
  if (session.length === 0) return { status: 0, location: "no session cookie" };
  for (const [pair, ...attrs] of session) {
    const missing = ["HttpOnly", "Secure"].filter((flag) => !attrs.some((a) => a.toLowerCase() === flag.toLowerCase()));
    if (missing.length > 0) return { status: 0, location: `${pair.split("=")[0]} missing ${missing.join(", ")}` };
  }
  return { status: 200, location: "" };
}

// S-04: odhaczanie pozycji. Id i status czytamy z otwierającego tagu karty (kolejność atrybutów w SSR może się zmieniać).
// Diagnostyka podaje tylko liczby, id i statusy, nigdy tytułów (reguła 6).
let tickedItemId = "";

async function todayCardTags() {
  const response = await fetch(BASE_URL + "/dzisiaj", { redirect: "manual", headers: { Cookie: cookieHeader() } });
  const html = await response.text();
  const cards = [...html.matchAll(/<li\b[^>]*data-testid="today-item"[^>]*>/g)].map((m) => ({
    id: /\bdata-item-id="([^"]+)"/.exec(m[0])?.[1] ?? "",
    status: /\bdata-status="([^"]+)"/.exec(m[0])?.[1] ?? "",
  }));
  return { status: response.status, cards };
}

const patchItem = (id, status) => request(`/api/items/${id}`, { method: "PATCH", json: { status } });

// Pozytywny strażnik dla kroków odhaczania: A ma pierwszą kartę z id, inaczej kolejne kroki nie miałyby celu.
async function pickFirstTodayItem() {
  const page = await todayCardTags();
  tickedItemId = page.cards[0]?.id ?? "";
  const ok = page.status === 200 && page.cards.length === 3 && tickedItemId !== "";
  return {
    status: ok ? 200 : page.status,
    location: ok ? "" : `cards=${String(page.cards.length)} id=${tickedItemId}`,
  };
}

// PATCH na zapamiętanej pozycji; bez id krok nie może przejść (404 dla „brak” byłoby fałszywym sukcesem).
const patchTickedItem = (status) => async () => {
  if (!tickedItemId) return { status: 0, location: "no ticked item id" };
  const result = await patchItem(tickedItemId, status);
  const ok = result.status !== 200 || (result.body?.id === tickedItemId && result.body?.status === status);
  return { status: ok ? result.status : 0, location: ok ? "" : JSON.stringify(result.body) };
};

// „Dzisiaj” ma dokładnie 3 karty, a zapamiętana pozycja ma oczekiwany data-status.
const todayItemHasStatus = (expected) => async () => {
  const page = await todayCardTags();
  const card = page.cards.find((c) => c.id === tickedItemId);
  const ok = page.status === 200 && tickedItemId !== "" && page.cards.length === 3 && card?.status === expected;
  return {
    status: ok ? 200 : page.status,
    location: ok
      ? ""
      : `cards=${String(page.cards.length)} found=${String(Boolean(card))} status=${card?.status ?? "brak"}`,
  };
};

// S-05: „Weź na dziś”. Nowy dzień w smoke to przesunięcie planu C o dzień wstecz bezpośrednio w bazie (psql,
// rola postgres, z pominięciem RLS); adres bazy z `supabase status` (DB_URL) przekazuje CI jako SMOKE_DB_URL.
// psql bez powłoki; SQL przez stdin, bo `-c` nie podstawia zmiennych `:'email'`. Diagnostyka bez tytułów (reguła 6).
const SMOKE_DB_URL = process.env.SMOKE_DB_URL ?? "";
let continuationItemId = "";

function moveCPlanToYesterday() {
  if (!SMOKE_DB_URL) return { status: 0, location: "SMOKE_DB_URL is not set (DB_URL from supabase status)" };
  const sql =
    "update public.items set day_key = day_key - 1 where user_id = (select id from auth.users where email = :'email');\n";
  try {
    const output = execFileSync("psql", [SMOKE_DB_URL, "-v", "ON_ERROR_STOP=1", "-v", `email=${emailC}`, "-f", "-"], {
      input: sql,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    });
    const ok = /^UPDATE 1$/m.test(output);
    return { status: ok ? 200 : 0, location: ok ? "" : `psql: ${output.trim()}` };
  } catch (error) {
    return { status: 0, location: `psql failed: ${String(error?.status ?? error?.code ?? "unknown")}` };
  }
}

// Karty planu (today-item) i pozycje karty kontynuacji (continuation-item) z otwierających tagów <li>.
async function todayAndContinuation() {
  const response = await fetch(BASE_URL + "/dzisiaj", { redirect: "manual", headers: { Cookie: cookieHeader() } });
  const html = await response.text();
  const ids = (testId) =>
    [...html.matchAll(new RegExp(`<li\\b[^>]*data-testid="${testId}"[^>]*>`, "g"))].map(
      (m) => /\bdata-item-id="([^"]+)"/.exec(m[0])?.[1] ?? "",
    );
  return { status: response.status, today: ids("today-item"), continuation: ids("continuation-item") };
}

// Pusty plan dnia i dokładnie jedna pozycja na karcie kontynuacji; jej id zapamiętujemy (pozytywny strażnik).
const cShowsContinuation = (remember) =>
  asC(async () => {
    const page = await todayAndContinuation();
    const id = page.continuation[0] ?? "";
    if (remember) continuationItemId = id;
    const ok =
      page.status === 200 &&
      page.today.length === 0 &&
      page.continuation.length === 1 &&
      id !== "" &&
      id === continuationItemId;
    return {
      status: ok ? 200 : page.status,
      location: ok ? "" : `today=${String(page.today.length)} continuation=${String(page.continuation.length)}`,
    };
  });

// POST na zapamiętanej pozycji; bez id krok nie może przejść (404 dla „brak” byłoby fałszywym sukcesem).
const takeContinuationItem = async () => {
  if (!continuationItemId) return { status: 0, location: "no continuation item id" };
  const result = await request("/api/items/take", { method: "POST", json: { itemIds: [continuationItemId] } });
  if (result.status !== 200) return { status: result.status, location: "" };
  const ok = result.body?.redirect === "/dzisiaj";
  return { status: ok ? 200 : 0, location: ok ? "" : JSON.stringify(result.body) };
};

const takeFourItems = () =>
  request("/api/items/take", {
    method: "POST",
    json: {
      itemIds: [1, 2, 3, 4].map((n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`),
    },
  });

// B3: początek dnia. Strona ustawień pokazuje wybraną godzinę w <option selected> renderowanym na serwerze.
const setDayStart = (dayStart) => async () => {
  const result = await request("/api/settings", { method: "POST", json: { dayStart } });
  if (result.status !== 200) return { status: result.status, location: "" };
  // Przesunięcie na później nigdy nie zaczyna nowego dnia, o której by ten krok nie działał.
  const ok = result.body?.dayStart === dayStart && result.body?.newDay === false;
  return { status: ok ? 200 : 0, location: ok ? "" : JSON.stringify(result.body) };
};

const settingsShow = (dayStart) => async () => {
  const response = await fetch(BASE_URL + "/ustawienia", { redirect: "manual", headers: { Cookie: cookieHeader() } });
  const html = await response.text();
  const selected = (html.match(/<option\b[^>]*>/g) ?? [])
    .filter((tag) => /\sselected\b/.test(tag))
    .map((tag) => /\bvalue="(\d+)"/.exec(tag)?.[1]);
  const ok = response.status === 200 && selected.length === 1 && selected[0] === String(dayStart);
  return { status: ok ? 200 : response.status, location: ok ? "" : `selected=${selected.join(",")}` };
};

// Po wzięciu: plan dnia ma dokładnie tę pozycję, karty kontynuacji już nie ma.
const cShowsTakenItem = asC(async () => {
  const page = await todayAndContinuation();
  const ok =
    page.status === 200 &&
    continuationItemId !== "" &&
    page.today.length === 1 &&
    page.today[0] === continuationItemId &&
    page.continuation.length === 0;
  return {
    status: ok ? 200 : page.status,
    location: ok ? "" : `today=${String(page.today.length)} continuation=${String(page.continuation.length)}`,
  };
});

const steps = [
  ["home redirects anonymous user", () => request("/"), { status: 302, location: "/auth/signin" }],
  ["today redirects anonymous user", () => request("/dzisiaj"), { status: 302, location: "/auth/signin" }],
  ["consent page redirects anonymous user", () => request("/zgoda"), { status: 302, location: "/auth/signin" }],
  ["history redirects anonymous user", () => request("/historia"), { status: 302, location: "/auth/signin" }],
  ["settings page redirects anonymous user", () => request("/ustawienia"), { status: 302, location: "/auth/signin" }],
  ["signin page renders", () => request("/auth/signin"), { status: 200 }],
  ["signin page links to privacy policy", () => signinLinksToPrivacy(), { status: 200 }],
  ["privacy policy opens without session and has contact", () => privacyPageForAnonymous(), { status: 200 }],
  ["dev states page is hidden in production", () => request("/dev/dzisiaj-stany"), { status: 404 }],
  [
    "signin rejects invalid email",
    () => request("/api/auth/signin", { method: "POST", form: { email: "nie-mail" } }),
    { status: 302, location: "/auth/signin?error=" },
  ],
  [
    "signin sends magic link",
    () => request("/api/auth/signin", { method: "POST", form: { email } }),
    { status: 302, location: "/auth/check-email" },
  ],
  ["mailbox has link with token_hash", () => readMagicLink(), { status: 200 }],
  ["confirm page shows button", () => request(`/auth/confirm?token_hash=${tokenHash}&type=email`), { status: 200 }],
  // D16: opening the link (what mail scanners do) must not sign in. That it also does not consume the code
  // is proven by the next step: it sends the same token_hash and must still succeed. Keep the order.
  ["opening link does not sign in", () => request("/dzisiaj"), { status: 302, location: "/auth/signin" }],
  [
    "confirm button signs in",
    () => request("/api/auth/confirm", { method: "POST", form: confirmForm() }),
    { status: 302, location: "/" },
  ],
  // Zaraz po logowaniu: tylko ta odpowiedź na pewno zapisuje ciasteczko sesji.
  ["session cookie is HttpOnly and Secure", sessionCookieHasFlags, { status: 200 }],
  ["home renders for signed-in user", () => request("/"), { status: 200 }],
  ["today renders for signed-in user", () => request("/dzisiaj"), { status: 200 }],
  // S-09: najpierw odmowa bez zgody; strażnikiem jest krok „proposal returns 3 items” po zgodzie (to samo żądanie → 200).
  ["proposal without consent is refused", () => proposalRefusedForConsent(), { status: 403 }],
  [
    "user A gives AI consent",
    () => request("/api/consent", { method: "POST", json: { version: CONSENT_VERSION } }),
    { status: 200 },
  ],
  ["proposal returns 3 items for today", () => requestProposal(), { status: 200 }],
  // Pozytywny strażnik dla sprawdzeń B: /zgoda rozpoznaje stan „Zgoda wyrażona” (F2 z przeglądu planu).
  ["consent page shows consent of user A", consentState("Zgoda wyrażona"), { status: 200 }],
  [
    "plan with more than 3 items for today is refused",
    planRefused((item) => ({ ...item, bucket: "today" }), 422, "too_many_today"),
    { status: 422 },
  ],
  [
    "deadline moved to later without confirmation is refused",
    planRefused((item) => (item.is_hard ? { ...item, bucket: "later" } : item), 409, "deadline_unconfirmed"),
    { status: 409 },
  ],
  ["plan is saved", () => savePlan(), { status: 200 }],
  // S-12: ekran nie wiedział o planie (np. z drugiego urządzenia), więc serwer nie zmienia go po cichu.
  [
    "saving over a plan the screen has not seen is refused",
    planRefused((item) => item, 409, "plan_changed", { plan: { seen: [], done: [], keep: [], confirmed: [] } }),
    { status: 409 },
  ],
  ["second plan the same day is saved", () => savePlan(), { status: 200 }],
  ["today shows 3 items, not 6 after two plans", () => todayShowsLatestPlan(), { status: 200 }],
  // S-06: „Później” na dole „Dzisiaj”. Najpierw strażnik (sprawy są i mają id), potem odhaczenie i cofnięcie.
  ["later is collapsed and shows each item once", () => laterShowsEachItemOnce(), { status: 200 }],
  ["user A ticks a later item", patchLaterItem("done"), { status: 200 }],
  ["ticked later item is gone, older copy stays hidden", laterHasItem(false), { status: 200 }],
  ["user A unticks the later item", patchLaterItem("active"), { status: 200 }],
  ["later shows the item again", laterHasItem(true), { status: 200 }],
  // S-04: odhaczenie i cofnięcie. Najpierw pozytywny strażnik (id pierwszej karty), potem zmiany.
  ["user A picks first today item", () => pickFirstTodayItem(), { status: 200 }],
  ["user A ticks first today item", patchTickedItem("done"), { status: 200 }],
  ["today keeps 3 cards with the ticked one done", todayItemHasStatus("done"), { status: 200 }],
  ["user A cannot set dismissed status", patchTickedItem("dismissed"), { status: 400 }],
  [
    "user B gets a magic link",
    asB(() => request("/api/auth/signin", { method: "POST", form: { email: emailB } })),
    { status: 302, location: "/auth/check-email" },
  ],
  ["user B mailbox has link", () => readMagicLink(emailB, (token) => (tokenHashB = token)), { status: 200 }],
  [
    "user B signs in",
    asB(() => request("/api/auth/confirm", { method: "POST", form: { token_hash: tokenHashB, type: "email" } })),
    { status: 302, location: "/" },
  ],
  ["user B today shows nothing of user A", asB(todayOfBHasNothingOfA), { status: 200 }],
  ["user B has no consent of user A", asB(consentState("Nie wyrażono zgody")), { status: 200 }],
  ["user B proposal is refused without own consent", asB(proposalRefusedForConsent), { status: 403 }],
  ["user B withdraw touches only own consent", asB(withdrawConsent), { status: 200 }],
  ["consent of user A survives B withdraw", consentState("Zgoda wyrażona"), { status: 200 }],
  // Historia (S-07). Kolejność: A edytuje, B próbuje na ISTNIEJĄCYM zrzucie A, dopiero potem A usuwa.
  ["history lists both dumps of user A", () => historyListsDumpsOfA(), { status: 200 }],
  ["older page skips the newest dump", () => olderPageSkipsNewest(), { status: 200 }],
  ["user A edits own dump", () => patchDump(newestOfA(), EDITED_TEXT), { status: 200 }],
  ["history shows new text and edited label", () => historyShowsEdit(), { status: 200 }],
  ["user B cannot edit dump of A", asB(() => patchDump(newestOfA(), "Zmiana od B.")), { status: 404 }],
  ["user B cannot delete dump of A", asB(() => deleteDump(newestOfA())), { status: 404 }],
  // S-04: B nie odhaczy pozycji A; strażnik po odmowie: pozycja A dalej „done”, potem A cofa odhaczenie.
  ["user B cannot tick item of A", asB(patchTickedItem("active")), { status: 404 }],
  ["item of A stays done after B tried", todayItemHasStatus("done"), { status: 200 }],
  ["user A unticks the item", patchTickedItem("active"), { status: 200 }],
  ["today shows the item active again", todayItemHasStatus("active"), { status: 200 }],
  ["user B history shows nothing of user A", asB(historyOfBHasNothingOfA), { status: 200 }],
  // S-03: B nie ma zgody na AI, a mimo to zapisuje ręczny plan z fragmentu tekstu (reguła 5).
  ["user B saves a manual plan without AI", asB(() => saveManualPlan([manualItem(MANUAL_FRAGMENT)])), { status: 200 }],
  ["user B today shows the manual item", asB(todayOfBShowsManualItem), { status: 200 }],
  [
    "manual item quoting text outside the dump is refused",
    asB(addToPlan("Zjeść obiad z prezydentem", keepAll)),
    { status: 422 },
  ],
  // S-12: strażnikiem odmowy wyżej jest ten sam krok z fragmentem ze zrzutu. Potem plan rośnie do trzech i dalej nie.
  ["user B adds a second item to the plan", asB(addToPlan(SECOND_FRAGMENT, keepAll)), { status: 200 }],
  ["user B today shows both items in order", asB(todayShows([MANUAL_FRAGMENT, SECOND_FRAGMENT])), { status: 200 }],
  ["user B adds a third item", asB(addToPlan(THIRD_FRAGMENT, keepAll)), { status: 200 }],
  ["fourth item for today is refused", asB(addToPlan(FOURTH_FRAGMENT, keepAll)), { status: 422 }],
  [
    "user B today still shows three items",
    asB(todayShows([MANUAL_FRAGMENT, SECOND_FRAGMENT, THIRD_FRAGMENT])),
    { status: 200 },
  ],
  ["user B puts the whole plan off for a new item", asB(addToPlan(FOURTH_FRAGMENT, keepNothing)), { status: 200 }],
  ["user B today shows only the new item", asB(todayShows([FOURTH_FRAGMENT])), { status: 200 }],
  // S-12 cz. 2: „Na dziś” i „Na później” na prawdziwym change_plan bez zrzutu. Najpierw udany ruch (strażnik odmów);
  // pierwsza w „Później” jest najnowsza z odłożonych.
  ["user B moves a later item to today", asB(movePlan((seen, later) => [...seen, later[0]])), { status: 200 }],
  ["user B today shows the moved item last", asB(todayShows([FOURTH_FRAGMENT, THIRD_FRAGMENT])), { status: 200 }],
  [
    "move over a plan the screen has not seen is refused",
    asB(movePlan((seen) => seen.slice(1), { seen: [] })),
    { status: 409 },
  ],
  ["move refuses more than 3 items", asB(movePlan((seen, later) => [...seen, ...later.slice(0, 2)])), { status: 400 }],
  ["user A plan is remembered", () => rememberPlanOfA(), { status: 200 }],
  ["user B cannot move item of A", asB(movePlan((seen) => [...seen, planOfA[0]])), { status: 404 }],
  ["user B today is unchanged", asB(todayShows([FOURTH_FRAGMENT, THIRD_FRAGMENT])), { status: 200 }],
  ["user B puts the first item off", asB(movePlan((seen) => seen.slice(1))), { status: 200 }],
  ["user B today shows what is left", asB(todayShows([THIRD_FRAGMENT])), { status: 200 }],
  [
    "anonymous move is refused",
    asAnonymous(() =>
      request("/api/items/move", { method: "POST", json: { seen: [], done: [], plan: [], confirmed: [] } }),
    ),
    { status: 401 },
  ],
  ["dump of A is unchanged after B tried", () => historyShowsEdit(), { status: 200 }],
  // S-08: „Usuń wszystkie dane” na osobnym użytkowniku C, przed końcowymi krokami destrukcyjnymi A.
  [
    "anonymous delete account is refused",
    asAnonymous(() => request("/api/account", { method: "DELETE", json: {} })),
    { status: 401 },
  ],
  ["user C gets a magic link", requestLinkC, { status: 302, location: "/auth/check-email" }],
  ["user C mailbox has link", () => readMagicLink(emailC, (token) => (tokenHashC = token)), { status: 200 }],
  ["user C signs in", signInC, { status: 302, location: "/" }],
  ["user C saves a manual plan", asC(() => saveManualPlan([manualItem(MANUAL_FRAGMENT)])), { status: 200 }],
  // S-05: kontynuacja z wczoraj. B próbuje na ISTNIEJĄCYM kandydacie C, potem strażnik, dopiero potem C bierze.
  ["user C plan moves to yesterday (fixture)", () => moveCPlanToYesterday(), { status: 200 }],
  ["user C today shows continuation card with 1 item", cShowsContinuation(true), { status: 200 }],
  ["user B cannot take item of C", asB(takeContinuationItem), { status: 404 }],
  ["continuation item of C survives B tried", cShowsContinuation(false), { status: 200 }],
  ["take refuses more than 3 items", asC(takeFourItems), { status: 400 }],
  ["user C takes the item for today", asC(takeContinuationItem), { status: 200 }],
  ["user C today shows the taken item, no card", cShowsTakenItem, { status: 200 }],
  ["taking the same item again is refused", asC(takeContinuationItem), { status: 404 }],
  // B3: godzina C jest tylko jego, zmiana nie chowa planu. Samo `not_before` ten krok sprawdza tylko między 4:00
  // a 6:00; o każdej porze robią to testy jednostkowe (day.test.ts). Kaskadę przy usunięciu konta sprawdza pgTAP.
  ["user C settings show default 4:00", asC(settingsShow(4)), { status: 200 }],
  ["settings refuse an hour after 8:00", asC(setDayStart(9)), { status: 400 }],
  ["user C sets day start to 6:00", asC(setDayStart(6)), { status: 200 }],
  ["user C settings show 6:00", asC(settingsShow(6)), { status: 200 }],
  ["user B settings still show 4:00", asB(settingsShow(4)), { status: 200 }],
  ["user C today keeps the plan after the change", cShowsTakenItem, { status: 200 }],
  [
    "user C gives AI consent",
    asC(() => request("/api/consent", { method: "POST", json: { version: CONSENT_VERSION } })),
    { status: 200 },
  ],
  // Pozytywni strażnicy (lekcja nr 7): dane C istnieją i są widoczne tym samym sposobem, którym potem sprawdzamy brak.
  ["user C history shows exactly 1 dump", historyOfCHasCards(1), { status: 200 }],
  ["user C consent page shows consent", asC(consentState("Zgoda wyrażona")), { status: 200 }],
  ["user C deletes all data", asC(() => request("/api/account", { method: "DELETE", json: {} })), { status: 200 }],
  ["user C today redirects after delete", asC(() => request("/dzisiaj")), { status: 302, location: "/auth/signin" }],
  [
    "user C gets a new magic link",
    async () => {
      // max_frequency maili w supabase/config.toml to 1 s.
      await sleep(1100);
      return requestLinkC();
    },
    { status: 302, location: "/auth/check-email" },
  ],
  ["user C mailbox has a new link", () => readNewMagicLinkOfC(), { status: 200 }],
  ["user C signs in again", signInC, { status: 302, location: "/" }],
  ["user C history is empty after delete", historyOfCHasCards(0), { status: 200 }],
  ["user C has no consent after delete", asC(consentState("Nie wyrażono zgody")), { status: 200 }],
  // Usunięcie konta C nie dotknęło A: A nadal ma oba swoje zrzuty.
  ["history of user A is intact after C deleted", () => historyListsDumpsOfA(), { status: 200 }],
  ["user A deletes newest dump", () => deleteDump(newestOfA()), { status: 200 }],
  ["user A deletes older dump", () => deleteDump(dumpsOfA[1]?.id ?? "brak"), { status: 200 }],
  ["history and today are empty after delete", () => nothingLeftAfterDelete(), { status: 200 }],
  // Wycofanie zgody A na końcu: wcześniejsze kroki potrzebują propozycji (lekcja nr 7, operacje destrukcyjne na koniec).
  ["user A withdraws consent", () => withdrawConsent(), { status: 200 }],
  ["proposal is refused after withdraw", () => proposalRefusedForConsent(), { status: 403 }],
  ["consent page shows no consent after withdraw", consentState("Nie wyrażono zgody"), { status: 200 }],
  [
    "used link is rejected",
    () => request("/api/auth/confirm", { method: "POST", form: confirmForm() }),
    { status: 302, location: "/auth/signin?error=" },
  ],
  ["signout clears session", () => request("/api/auth/signout", { method: "POST" }), { status: 302, location: "/" }],
  ["today redirects after signout", () => request("/dzisiaj"), { status: 302, location: "/auth/signin" }],
];

let failed = 0;
for (const [name, run, expected] of steps) {
  const actual = await run();
  // Krok bez oczekiwanego adresu musi oddać puste `location`: tam trafia diagnostyka porażki. Bez tego warunku
  // krok, który sprawdza treść strony, przechodziłby zawsze, bo sama strona odpowiada 200 (przegląd S-06).
  const locationOk =
    expected.location === undefined ? actual.location === "" : actual.location.startsWith(expected.location);
  const ok = actual.status === expected.status && locationOk;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}  -> ${actual.status} ${actual.location}`);
  if (!ok) {
    failed++;
    console.log(`      expected ${expected.status} ${expected.location ?? ""}`);
  }
}

console.log(failed ? `\n${failed} step(s) failed` : "\nAll smoke steps passed");
process.exit(failed ? 1 : 0);
