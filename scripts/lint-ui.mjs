// Kontrola literałów w UI (faza 5 zmiany today-ui-contract).
// Kolory i rozmiary mają pochodzić z tokenów w src/styles/global.css,
// a nie z literałów w widokach. Skrypt bez zależności: zwykły Node ESM.
// Uruchomienie: npm run lint:ui (krok w jobie `ci`).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath, URL } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

// Skanowane katalogi i rozszerzenia.
const DIRS = ["src/pages", "src/components", "src/layouts"];
const EXTENSIONS = [".astro", ".tsx", ".ts", ".jsx", ".js"];

// Wykluczenia: komponenty shadcn (mają własne klasy upstreamu) i testy jednostkowe.
const EXCLUDED_DIRS = [join("src", "components", "ui")];
const isExcludedFile = (path) => path.endsWith(".test.ts");

// Kolory palety Tailwinda. Lookahead (?![-\w]) po nazwie (i opcjonalnym odcieniu)
// jest kluczowy: nasze tokeny pasteli (text-rose-ink, bg-sky-surface,
// fill-rose-surface) nie mogą dawać fałszywego alarmu.
const PALETTE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black";
const UTILITIES =
  "bg|text|border|ring|outline|from|via|to|fill|stroke|shadow|divide|accent|decoration|placeholder|caret";

const RULES = [
  {
    // Hex: tylko 3, 4, 6 lub 8 cyfr szesnastkowych, poprzedzonych początkiem linii,
    // spacją, cudzysłowem, dwukropkiem, nawiasem lub „[” (np. bg-[#fff]).
    // Dzięki temu href="#tresc" czy id="#main" nie są trafieniami.
    name: "kolor hex",
    regex: /(?<=^|[\s"'`:([])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g,
  },
  {
    name: "funkcja koloru",
    regex: /\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/g,
  },
  {
    // Wartości arbitralne Tailwinda: dowolny token klasy z „-[…]” (w-[13px], bg-[#fff], top-[3rem]).
    name: "wartość arbitralna",
    regex: /[\w:]+-\[[^\]\s]*\]/g,
  },
  {
    name: "klasa palety Tailwinda",
    regex: new RegExp(`\\b(?:${UTILITIES})-(?:${PALETTE})(?:-\\d{2,3})?(?:\\/\\d{1,3})?(?![-\\w])`, "g"),
  },
];

// Rekurencyjne zebranie plików z katalogu.
function collectFiles(dir) {
  const files = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    const rel = relative(ROOT, path);
    if (statSync(path).isDirectory()) {
      if (EXCLUDED_DIRS.some((excluded) => rel === excluded || rel.startsWith(excluded + sep))) continue;
      files.push(...collectFiles(path));
    } else if (EXTENSIONS.some((ext) => entry.endsWith(ext)) && !isExcludedFile(entry)) {
      files.push(path);
    }
  }
  return files;
}

const hits = [];
for (const dir of DIRS) {
  for (const file of collectFiles(join(ROOT, dir))) {
    const rel = relative(ROOT, file).split(sep).join("/");
    const lines = readFileSync(file, "utf8").split("\n");
    lines.forEach((line, index) => {
      for (const rule of RULES) {
        for (const match of line.matchAll(rule.regex)) {
          hits.push(`${rel}:${index + 1}: ${match[0]} (${rule.name})`);
        }
      }
    });
  }
}

if (hits.length > 0) {
  for (const hit of hits) console.log(hit);
  console.log(`\nlint:ui: liczba trafień: ${hits.length}. Użyj tokenów z src/styles/global.css zamiast literałów.`);
  process.exit(1);
}

console.log("lint:ui: 0 trafień.");
