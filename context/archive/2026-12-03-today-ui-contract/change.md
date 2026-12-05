---
change_id: today-ui-contract
title: Kontrakt UI TRZY Joyful Productivity (m2l5, /10x-ui, wzór Amie)
status: archived
created: 2026-12-03
updated: 2026-12-05
archived_at: 2026-12-05T08:13:49Z
---

## Notes

Ćwiczenie m2l5 (`/10x-ui`) przed S-05 (decyzja autora 3.12): nowa karta S-05 „Z wczoraj możesz kontynuować” ma powstać już na tym kontrakcie.

- **Jeden widok:** `/dzisiaj` (`src/pages/dzisiaj.astro`, wyspa `src/components/today/TodayList.tsx`, wspólny `src/components/Topbar.astro`).
- **Źródło tokenów:** `src/styles/global.css` (`:root` / `.dark` → `@theme inline`), shadcn new-york, `baseColor: neutral`.
- **Komponenty:** `src/components/ui/` (`button.tsx` shadcn; brak innych), dodawanie przez `npx shadcn add <name>`.
- **Wariant kontraktu:** świeży starter z martwym plikiem tokenów — tokeny istnieją, ale widok ich nie czyta (`<html>` bez `.dark`, kolory jako klasy palety i `bg-cosmic` z hexami). Faza 1: tokeny dostają obecne wartości kosmiczne, żeby podmiana klas nie zmieniła wyglądu.

### Wstępny audyt (2026-12-03)

- Skan literałów na widoku: 14 linii (`dzisiaj.astro` 4, `TodayList.tsx` 6, `Topbar.astro` 4); cała aplikacja: 103 linie w 18 plikach.
- Importy z `@/components/ui` w widoku: 0 (w aplikacji 1, `SubmitButton.tsx`).
- `bg-cosmic … text-white` powtórzone na 7 stronach; 0 klas `focus-visible` w widoku.
- Pułapka: `Button` ma `h-9` (36 px), aplikacja pilnuje `min-h-11` (44 px, cel dotyku).
- Wstępne zarzuty C1–C4 (tokeny, wspólny przycisk, motyw w layoucie, focus-visible) — do potwierdzenia w `research.md` pod `## Charges`.
