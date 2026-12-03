---
date: 2026-12-03T20:45:33+00:00
researcher: Claude (sesja agenta, audyt /10x-ui m2l5)
git_commit: c44afb8
branch: claude/intelligent-albattani-pg0s6r
repository: boltryk/Trzy
topic: "Audyt widoku /dzisiaj pod kontrakt systemu projektowego (/10x-ui)"
tags: [research, ui, design-tokens, shadcn, tailwind, dzisiaj, TodayList, Topbar]
status: complete
last_updated: 2026-12-03
last_updated_by: Claude
---

# Research: Audyt widoku /dzisiaj pod kontrakt systemu projektowego

**Date**: 2026-12-03T20:45:33+00:00
**Researcher**: Claude (audyt `/10x-ui`, m2l5)
**Git Commit**: c44afb8
**Branch**: claude/intelligent-albattani-pg0s6r
**Repository**: boltryk/Trzy

## Research Question

Dlaczego widok `/dzisiaj` nie korzysta z kontraktu systemu projektowego (tokeny + komponenty w repo) i jakie 3–5 zarzutów (plik, linia, wpływ na użytkownika) musi zaadresować plan, zanim S-05 doda na tym widoku kartę „Z wczoraj możesz kontynuować”?

Zakres: jeden widok — `src/pages/dzisiaj.astro`, wyspa `src/components/today/TodayList.tsx` (ze stanem `src/lib/today-undo.ts`), wspólny `src/components/Topbar.astro`, `src/layouts/Layout.astro`, źródło tokenów `src/styles/global.css`. Bez zmian w kodzie.

## Summary

Wariant kontraktu: **świeży starter z martwym plikiem tokenów**. `global.css` definiuje tokeny shadcn (`:root` / `.dark`, publikowane przez `@theme inline`), ale w `src/pages` i `src/components` (bez `ui/`) **0 plików** używa klas ról (`bg-primary`, `text-muted-foreground`, `bg-card`, `border-border`…), a z `@/components/ui` importuje **1 plik** (`components/auth/SubmitButton.tsx`, który i tak nadpisuje wariant literałami). Kosmiczny wygląd żyje w klasach palety (`purple-*`, `blue-100`, `white/N`, `slate-900/90`) i w `@utility bg-cosmic` z hexami (`global.css:113-115`).

Zrzuty „przed” (atrapa danych, prawdziwy CSS z `npm run build` i prawdziwy render `TodayList` przez React SSR, `screens/`) potwierdzają: wygląd jest spójny „na oko”, ale z innych źródeł niż tokeny; natywne pole wyboru jest białe na ciemnym tle (brak `color-scheme`), pasek nawigacji nie oznacza bieżącej strony, a fokus klawiatury jest widoczny tylko dzięki domyślnemu `outline: auto` Chromium.

Cztery zarzuty: **C1** brakujące tokeny, **C2** brak wspólnego przycisku (z pułapką 36 px vs 44 px), **C3** motyw doklejany per strona zamiast w layoucie/tokenach, **C4** stany fokus / błąd / bieżąca strona bez tokenów i bez rozróżnienia. Odroczone: D1–D4 (niżej).

## Charges

### C1 · Brakujące tokeny (kategoria: missing tokens)

- **Dowód (widok → źródło)**, wszystkie w plikach widoku:
  - `src/pages/dzisiaj.astro:33` `text-white` → `foreground`; `bg-cosmic` (hex `#0a0e1a`, `#0f1529` w `global.css:114`) → brak tokenu (propozycja: wartość `--background` + gradient zbudowany na tokenach).
  - `dzisiaj.astro:38` `text-blue-100`, `:41` `text-blue-100/80` → `muted-foreground` (dwie pisownie jednej roli).
  - `dzisiaj.astro:44` `bg-purple-500 hover:bg-purple-400` → `primary` / `hover:bg-primary/90`.
  - `TodayList.tsx:48` `border-white/10 bg-white/5` → `border` / `card`.
  - `TodayList.tsx:63` `accent-purple-500` → `primary` (`accent-primary`).
  - `TodayList.tsx:71` `decoration-blue-100/70`, `:74` `decoration-blue-100/50` → `muted-foreground` (dwie przezroczystości jednej roli).
  - `TodayList.tsx:74, 78, 141` `text-blue-100` → `muted-foreground`; `:78` `bg-white/10` → `secondary` lub `muted` (chip terminu).
  - `TodayList.tsx:138` `bg-slate-900/90 border-white/10` → `popover` / `border` (jedyny `slate` w aplikacji).
  - `TodayList.tsx:149` `border-white/20 text-white hover:bg-white/10` → `input`/`border` mocniejszy, `foreground`, `accent`.
  - `Topbar.astro:9, 12, 15, 20` `hover:bg-white/10` (×4) → `accent`.
- **Liczby (źródło → widoki)**: skan literałów z `/10x-ui` na 4 plikach widoku: 14 linii (`dzisiaj.astro` 4, `TodayList.tsx` 6, `Topbar.astro` 4, `Layout.astro` 0); w całej aplikacji (bez `ui/`): 103 linie w 18 plikach. Dominujące wartości ról w całej aplikacji: primary `bg-purple-500` (12), hover `purple-400` (9), trzeci odcień `purple-600` (2, `SubmitButton`); muted `text-blue-100` (32) + `/80` (9) + `/60` (2) + `blue-200` (1); powierzchnia `bg-white/10` (29), `bg-white/5` (6); obramowanie `border-white/20` (15), `/10` (12), `/30` (1). Liczone grepem na klasach widocznych jako literał (klasy składane dynamicznie liczone tylko, gdy literał jest w kodzie).
- **Wpływ na użytkownika**: ta sama rola (tekst drugoplanowy, główna akcja, obramowanie) ma kilka odcieni na różnych ekranach; każdy nowy ekran — w tym karta S-05 — kopiuje kolejne literały, a zmiana koloru marki wymaga edycji kilkudziesięciu linii.

### C2 · Brak wspólnego komponentu przycisku (kategoria: missing shared component)

- **Dowód**: w widoku 0 użyć `Button` / `buttonVariants` (`src/components/ui/button.tsx`). Przyciski i linki-przyciski zbudowane ręcznie: „Nowy zrzut” `dzisiaj.astro:42-47`, „Cofnij” `TodayList.tsx:145-152`, linki i „Wyloguj” w `Topbar.astro:9-22`.
- **Pułapka rozmiaru**: `button.tsx` ma rozmiary `h-9` (36 px, domyślny), `h-8`, `h-10`, `size-9` — żaden nie osiąga 44 px, a aplikacja używa `min-h-11` (44 px, cel dotyku) w 23 miejscach. Sama podmiana na `<Button>` pogorszyłaby cel dotyku na telefonie.
- **Rozjazd stanów**: `disabled:opacity-60` w „Cofnij” (`TodayList.tsx:149`) vs `disabled:opacity-50` w `button.tsx`; fokus `focus-visible:ring-ring/50` jest tylko w `button.tsx`.
- **Wpływ na użytkownika**: przyciski różnią się zachowaniem (fokus, wyłączenie, hover) zależnie od ekranu; nowy przycisk na karcie S-05 zostałby kolejną ręczną kopią.

### C3 · Motyw doklejany per strona (kategoria: accidental architecture)

- **Dowód**: `bg-cosmic … text-white` stoi na `<main>` w **7 plikach** stron: `index.astro`, `historia.astro`, `zgoda.astro`, `dzisiaj.astro`, `auth/signin.astro`, `auth/check-email.astro`, `auth/confirm.astro`; w żadnym komponencie ani w `Layout.astro`. Nic nie ustawia klasy `.dark` (`<html lang="pl">` w `Layout.astro:14` bez klasy), więc blok `.dark` w `global.css:41-73` jest martwy, a obowiązują jasne wartości `:root`: `body` dostaje `bg-background` = `oklch(1 0 0)` (biały) i `text-foreground` (prawie czarny) z `global.css:117-124`. Brak `color-scheme` i `meta theme-color` w całym repo.
- **Widoczne na zrzucie** (`screens/before-full-mobile.png`): natywne pola wyboru są białe na ciemnej karcie (kontrolki formularzy w schemacie jasnym).
- **Wnioskowane z CSS, niezweryfikowane w przeglądarce**: przy przewinięciu poza krawędź (iOS) i zmianie paska adresu (`min-h-screen` = 100vh) prześwituje białe `body`; `Banner` (`Layout.astro`, brak konfiguracji) renderuje się poza `<main>`, na białym tle.
- **Wpływ na użytkownika**: każda strona, która zapomni skopiować linijkę z `<main>`, wyjdzie jasna; kontrolki i paski przewijania nie pasują do ciemnego motywu. Motyw powinien mieszkać w tokenach (`--background`, `--foreground`…) i layoucie, nie w klasach stron.

### C4 · Stany: fokus, błąd i bieżąca strona bez tokenów (kategoria: states)

- **focus-visible**: 0 klas `focus-visible`/`focus:`/`ring-` w `dzisiaj.astro`, `TodayList.tsx`, `Topbar.astro`. Jedynym źródłem jest globalne `outline-ring/50` (`global.css:119`) z `--ring` = `oklch(0.708 0 0)` (szary z `:root`, `global.css:25`). Pomiar w Chromium: link „Dzisiaj” po Tab ma `outline: auto 1px oklab(0.708 0 0 / 0.5)`; widoczna obwódka to domyślny podwójny pierścień Chromium (`screens/before-focus-link.png`), a nie token. Poprawka do raportu podagenta: fokus **jest** widoczny w Chromium; ryzyko dotyczy przeglądarek, które rysują `outline: auto` kolorem z `outline-color` (Safari/Firefox — niezweryfikowane).
- **error**: błąd zapisu `SAVE_ERROR` (`today-undo.ts:10`) wyświetla się w tym samym akapicie `role="status"` i tym samym kolorze `text-blue-100` (`TodayList.tsx:141`) co neutralne „Zrobione” — różni go tylko treść. Reguła 2 (brak czerwieni) wyklucza czerwień, ale nie wyklucza tokenu i ikony. Błąd wczytania (`dzisiaj.astro:37-38`) nie ma przycisku ponowienia.
- **bieżąca strona**: `Topbar.astro` bez `aria-current="page"` i bez wizualnego wyróżnienia (`screens/before-full-mobile.png`: „Dzisiaj” wygląda jak pozostałe linki); `<nav>` bez `aria-label`.
- **disabled**: pole wyboru w trakcie zapisu (`disabled={pending}`, `TodayList.tsx:59`) zmienia tylko kursor (`disabled:cursor-wait`, `:63`).
- **Wpływ na użytkownika**: widoczność fokusu zależy od przeglądarki, nieudany zapis wygląda jak zwykły komunikat, a użytkownik nie widzi, na której stronie jest.

### Macierz 7 stanów (stan wejściowy)

| Kontrolka                            | default                        | hover                 | focus-visible         | disabled     | error                        | empty                  | loading    |
| ------------------------------------ | ------------------------------ | --------------------- | --------------------- | ------------ | ---------------------------- | ---------------------- | ---------- |
| Pole wyboru (`TodayList.tsx:55-64`)  | literał `accent-purple-500`    | brak (tylko kursor)   | domyślny przeglądarki | tylko kursor | wspólny komunikat w pasku    | N/A                    | = disabled |
| „Cofnij” (`TodayList.tsx:145-152`)   | literały                       | `hover:bg-white/10`   | domyślny przeglądarki | `opacity-60` | pośrednio (przycisk zostaje) | N/A (brak akcji)       | = disabled |
| „Nowy zrzut” (`dzisiaj.astro:42-47`) | literał `bg-purple-500`        | `hover:bg-purple-400` | domyślny przeglądarki | N/A (link)   | N/A                          | jest CTA stanu pustego | N/A        |
| Linki `Topbar.astro:9-17`            | literały, brak bieżącej strony | `hover:bg-white/10`   | domyślny przeglądarki | N/A          | N/A                          | N/A                    | N/A        |
| „Wyloguj” `Topbar.astro:20`          | literały                       | `hover:bg-white/10`   | domyślny przeglądarki | brak         | brak                         | N/A                    | brak       |

### Odroczone (poza tym widokiem albo poza zakresem kontraktu)

- **D1 · Stan pusty sprzeczny z terminami**: przy pustym planie i niepustych terminach z „Później” widać „Na dziś nie masz jeszcze planu.” i zaraz pod tym „Z terminem na dziś” (`dzisiaj.astro:39-51`). To logika treści, a stan pusty przebuduje S-05 (karta „Z wczoraj możesz kontynuować”) — tam rozstrzygnąć.
- **D2 · Utrata adresu przy logowaniu**: middleware przekierowuje na `/auth/signin` bez parametru powrotu (`src/middleware.ts`), więc link do `/dzisiaj` po zalogowaniu nie wraca na `/dzisiaj`. Przepływ logowania, nie ten widok.
- **D3 · „Wyloguj” bez stanu w trakcie**: dwa kliknięcia mogą wysłać formularz dwa razy. Nieszkodliwe (wylogowanie jest idempotentne); do backlogu.
- **D4 · Okno przed hydratacją**: kliknięcie pola przed hydratacją (`client:load`, `dzisiaj.astro:51`) może zostać nadpisane przez Reacta. Niezweryfikowane w przeglądarce; zachowanie, nie wygląd.

## Detailed Findings

### Źródło tokenów

- `src/styles/global.css:4` `@custom-variant dark (&:is(.dark *))`; `:6-39` `:root` z neutralnymi wartościami shadcn (`--primary: oklch(0.205 0 0)`, `--ring: oklch(0.708 0 0)`); `:41-73` `.dark`; `:75-111` `@theme inline` publikuje `--color-*`; `:113-115` `@utility bg-cosmic` z trzema hexami; `:117-124` `@layer base` (`* { border-border outline-ring/50 }`, `body { bg-background text-foreground }`).
- `components.json`: shadcn `new-york`, `baseColor: neutral`, `cssVariables: true`, alias `ui` → `@/components/ui`.

### Komponenty

- `src/components/ui/button.tsx`: `buttonVariants` (cva) z wariantami `default | destructive | outline | secondary | ghost | link` i rozmiarami `default h-9 | sm h-8 | lg h-10 | icon size-9`; fokus `focus-visible:ring-ring/50 focus-visible:ring-[3px]`; `disabled:opacity-50`; `asChild` przez Radix `Slot`.
- `src/components/ui/LibBadge.astro`: nieimportowany nigdzie (grep).
- Jedyny import `@/components/ui`: `src/components/auth/SubmitButton.tsx` (nadpisuje kolor literałami `bg-purple-600 hover:bg-purple-500`).

### Pliki zasad agenta

- `AGENTS.md:30` wskazuje `src/components/ui/` dla komponentów shadcn; brak reguły o tokenach, fokusie, stanach i celu dotyku 44 px. Nie ma reguły zachęcającej do wartości jednorazowych (brak szkodliwej instrukcji). `CLAUDE.md` dotyczy trybu pracy, bez instrukcji UI.

### Narzędzia wizualne

- Brak Playwrighta w `package.json`, brak `toHaveScreenshot`, Storybooka i strony kitchen-sink (`AGENTS.md`: „Playwright nie jest jeszcze zainstalowany”). Playwright jest dostępny tylko w środowisku sesji agenta (przeglądarka preinstalowana), nie w CI.
- Zrzuty „przed” zrobione w sesji: `screens/render-today.tsx` (render `TodayList` z atrapą 3 pozycji planu, w tym jednej zrobionej i jednej z terminem, oraz 1 terminu z „Później”) + markup `Topbar.astro` i `dzisiaj.astro` + `dist/client/_astro/Layout.*.css` z `npm run build`; `screens/shot.cjs` robi zrzuty 1280×800 i 390×844 (`deviceScaleFactor: 2`).

## Code References

- `src/pages/dzisiaj.astro:33-51` — `<main class="bg-cosmic …">`, stan błędu, stan pusty z „Nowy zrzut”, wyspa `TodayList client:load`
- `src/components/today/TodayList.tsx:48` — karta pozycji (literały powierzchni i obramowania)
- `src/components/today/TodayList.tsx:54-64` — pole wyboru w etykiecie 44 px, `accent-purple-500`
- `src/components/today/TodayList.tsx:125-152` — listy, sekcja „Z terminem na dziś”, pasek „Zrobione · Cofnij”
- `src/lib/today-undo.ts:10` — `SAVE_ERROR`
- `src/components/Topbar.astro:6-23` — nawigacja i „Wyloguj”
- `src/layouts/Layout.astro:14` — `<html lang="pl">` bez klasy motywu
- `src/styles/global.css:6-124` — tokeny, `@theme inline`, `bg-cosmic`, `@layer base`
- `src/components/ui/button.tsx` — `buttonVariants`, rozmiary i fokus

## Architecture Insights

- Kolejność faz z `/10x-ui` pasuje do tego repo bez fazy „środowisko/biblioteka”: Tailwind v4 i shadcn już są. Faza tokenów musi najpierw wpisać do `:root` (lub `.dark` z klasą na `<html>`) **obecne** wartości kosmiczne, tak żeby podmiana klas w widoku była refaktorem bez zmiany wyglądu (zrzut „po” = zrzut „przed”).
- Decyzja do planu: ciemny motyw jako `.dark` na `<html>` (shadcn-owy przełącznik, zostawia `:root` jasny na przyszłość) czy ciemne wartości wprost w `:root` (aplikacja nie ma jasnego motywu). Wpływa na to, czy `dark:` warianty w `button.tsx` (`dark:bg-input/30` itd.) zaczną działać.
- `Button` potrzebuje rozmiaru z celem dotyku 44 px (rozszerzenie `buttonVariants`, nie druga kopia przycisku), żeby zastąpić ręczne przyciski bez regresji.
- Zmiana tokenów w `global.css` jest globalna: pozostałe 6 stron też czyta `body` i tokeny. Zakres „jeden widok + globalne tokeny” wymaga sprawdzenia, że inne widoki (dalej na literałach) nie zmieniają wyglądu.

## Historical Context (from prior changes)

- `context/archive/2026-12-01-never-lose-dump/` (S-03, PR #35): reguła „jedna główna akcja naraz” (`src/lib/dump-view.ts`) — fioletowy przycisk jest jeden na ekran; rola `primary` ma więc jedno znaczenie w produkcie, co ułatwia mapowanie na token.
- `context/archive/2026-12-02-today-done-and-undo/` (S-04): wyspa `TodayList.tsx`, pasek „Zrobione · Cofnij”, delikatna animacja wyłączana przy „ogranicz ruch”; reguła 2 (brak czerwieni) — stan błędu nie może użyć czerwonego `destructive`.
- `context/changes/new-day-reset/change.md`: S-05 doda kartę „Z wczoraj możesz kontynuować” na pustym `/dzisiaj` (decyzja autora 3.12) — ma powstać na tym kontrakcie.

## Related Research

Nie dotyczy (pierwszy research UI w repo).

## Open Questions

Brak blokujących dla planu. Decyzje projektowe do wywiadu w `/10x-plan`: sposób włączenia ciemnego motywu (`.dark` vs `:root`), los gradientu `bg-cosmic` (token czy utility na tokenach), rozmiar przycisku 44 px (nowy rozmiar w `buttonVariants`), ton stanu błędu bez czerwieni (reguła 2), forma bramki wizualnej (kitchen-sink w repo vs zrzuty w sesji, bo Playwright nie jest w CI).
