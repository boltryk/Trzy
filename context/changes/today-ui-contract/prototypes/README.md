# Prototypy redesignu (design-first), 2026-12-04

Trzy różne kompozycje ekranów Logowanie, Nowy zrzut i Dzisiaj, inspirowane Amie (Joyful Productivity / Playful Minimalism), zbudowane na tokenach z `src/styles/global.css` (faza 1, `274e357`) — bez literałów kolorów, w obu motywach.

| Koncepcja          | Układ                                                                                                  | Nawigacja                               | Dzisiaj                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------ | --------------------------------------- | --------------------------------------------- |
| **A · Agenda**     | jak kalendarz Amie: dzień jako agenda bloków; logowanie z ilustracją trzech bloków na pastelowym tle   | dolny pływający pasek-pigułka z ikonami | bloki z kolorową krawędzią i osią 1–2–3       |
| **B · Trzy karty** | zabawowo: wielkie cyfry 1–2–3, karteczka zrzutu; logowanie z dużym znakiem „trzy” i ilustracją kamyków | segmentowa pigułka u góry               | duże karty z cyframi, sekcja terminów w peach |
| **C · Redakcja**   | spokój i duża typografia, linie zamiast kart; logowanie dzielone (desktop) z ilustracją                | tekstowe linki z podkreśleniem          | „Teraz” wyróżnione, reszta w liniach          |

Kontrast zmierzony na wyrenderowanych elementach (Chromium, kolor tekstu i efektywne tło po złożeniu warstw): 340 pomiarów, 0 FAIL, najniższy tekst 7,02:1 (`contrast.json`).

Odtworzenie: `src/concepts.py` (HTML), `src/build.mjs` (Tailwind z `global.css`), `src/shoot.cjs` (zrzuty + pomiar), `src/sheet.cjs` (zestawienia).
