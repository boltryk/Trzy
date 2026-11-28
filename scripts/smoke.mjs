// Smoke test: proves the built app, the Cloudflare adapter and the Supabase magic-link flow still work together.
// Zero dependencies on purpose. Run against a live server with local Supabase (Mailpit included):
//   BASE_URL=http://localhost:4321 MAILPIT_URL=http://127.0.0.1:54324 node scripts/smoke.mjs

import { setTimeout as sleep } from "node:timers/promises";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:4321";
const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const email = `smoke-${Date.now()}@example.com`;
// Drugi użytkownik z osobnym słoikiem cookies: sprawdza RLS od strony użytkownika (FR-002, kryterium 5.7).
const emailB = `smoke-b-${Date.now()}@example.com`;
const jarA = new Map();
const jarB = new Map();
let jar = jarA;
let tokenHash = "";
let tokenHashB = "";

function cookieHeader() {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

function storeCookies(response) {
  for (const raw of response.headers.getSetCookie()) {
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

// „Biorę to”: zapis przez create_plan na prawdziwym Supabase (adapter plan-store.ts, RLS).
async function savePlan() {
  const items = [...(proposal?.today ?? []), ...(proposal?.later ?? [])];
  const result = await request("/api/plan", { method: "POST", json: { dumpText: SAMPLE_DUMP, items } });
  const ok = result.status === 200 && result.body?.redirect === "/dzisiaj";
  return { status: ok ? 200 : result.status || 0, location: ok ? "" : JSON.stringify(result.body) };
}

// Reguła 1 przy odczycie: po dwóch „Biorę to” jednego dnia /dzisiaj pokazuje 3 pozycje najnowszego planu, nie 6.
async function todayShowsLatestPlan() {
  const response = await fetch(BASE_URL + "/dzisiaj", { redirect: "manual", headers: { Cookie: cookieHeader() } });
  const html = await response.text();
  const cards = html.split('data-testid="today-item"').length - 1;
  const titles = (proposal?.today ?? []).map((item) => item.title);
  const eachOnce = titles.every((title) => html.split(title).length - 1 === 1);
  const ok = response.status === 200 && cards === 3 && eachOnce;
  return {
    status: ok ? 200 : response.status,
    location: ok ? "" : `cards=${String(cards)} eachOnce=${String(eachOnce)}`,
  };
}

// Kroki użytkownika B działają na jego słoiku cookies; słoik A zostaje nietknięty.
const asB = (run) => async () => {
  jar = jarB;
  try {
    return await run();
  } finally {
    jar = jarA;
  }
};

// B po zalogowaniu ma pusty „Dzisiaj”: zero kart i żaden tytuł z planu A (RLS, nie filtr w UI).
async function todayOfBHasNothingOfA() {
  const response = await fetch(BASE_URL + "/dzisiaj", { redirect: "manual", headers: { Cookie: cookieHeader() } });
  const html = await response.text();
  const cards = html.split('data-testid="today-item"').length - 1;
  const titlesOfA = (proposal?.today ?? []).map((item) => item.title);
  const leaked = titlesOfA.filter((title) => html.includes(title));
  const ok = response.status === 200 && titlesOfA.length > 0 && cards === 0 && leaked.length === 0;
  return {
    status: ok ? 200 : response.status,
    location: ok ? "" : `cards=${String(cards)} leaked=${JSON.stringify(leaked)}`,
  };
}

const steps = [
  ["home redirects anonymous user", () => request("/"), { status: 302, location: "/auth/signin" }],
  ["today redirects anonymous user", () => request("/dzisiaj"), { status: 302, location: "/auth/signin" }],
  ["signin page renders", () => request("/auth/signin"), { status: 200 }],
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
  ["home renders for signed-in user", () => request("/"), { status: 200 }],
  ["today renders for signed-in user", () => request("/dzisiaj"), { status: 200 }],
  ["proposal returns 3 items for today", () => requestProposal(), { status: 200 }],
  ["plan is saved", () => savePlan(), { status: 200 }],
  ["second plan the same day is saved", () => savePlan(), { status: 200 }],
  ["today shows 3 items, not 6 after two plans", () => todayShowsLatestPlan(), { status: 200 }],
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
  const ok =
    actual.status === expected.status &&
    (expected.location === undefined || actual.location.startsWith(expected.location));
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}  -> ${actual.status} ${actual.location}`);
  if (!ok) {
    failed++;
    console.log(`      expected ${expected.status} ${expected.location ?? ""}`);
  }
}

console.log(failed ? `\n${failed} step(s) failed` : "\nAll smoke steps passed");
process.exit(failed ? 1 : 0);
