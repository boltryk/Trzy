# Wartości tokenów: TRZY / Calm Focus — Colorful Neutral

Źródło: propozycja autora z 2026-12-03 (kierunek wizualny inspirowany Sunsamą Light & Dark: sunsama.com, /daily-planning, /blog/time-blocking-tips). **To nie są oryginalne tokeny Sunsamy**, tylko kierunek autora. Przeliczenie hex → `oklch` (konwencja `src/styles/global.css`): `preview/mkcss.mjs` + `preview/tokens.mjs`; kontrast WCAG: `preview/contrast-report.txt`.

## Zasady stosowania kolorów (autor)

- Neutralne tła i powierzchnie to zdecydowana większość interfejsu.
- Niebieski (`primary`): główne działania, nawigacja, aktywne elementy.
- Fiolet (`ai`): funkcje AI i porządkowania myśli.
- Zieleń (`success`): wykonanie zadania, sukces, potwierdzenie.
- Amber (`warning`): uwaga i ostrzeżenia.
- Rose (`destructive`): błędy, twarde terminy i operacje destrukcyjne — **konflikt z regułą 2 AGENTS.md do rozstrzygnięcia w planie**.
- Turkus (`info`): dodatkowe informacje i kontekst.
- Kolor w ikonach, oznaczeniach, etykietach i subtelnych akcentach kart; nie kolorujemy całych kart.
- Bez dekoracyjnych gradientów, neonów, poświat i glassmorphismu.
- Bez nowych kategorii zadań i reguł biznesowych na potrzeby kolorystyki; tokeny kategorii (gdyby powstały) oddzielone od tokenów statusów.
- Dostępność: WCAG 2.2 AA obowiązkowo, teksty preferowane 7:1; statusy rozpoznawalne także bez koloru.

## Wartości (hex od autora)

| Token                    | Light   | Dark    |
| ------------------------ | ------- | ------- |
| background               | #F7F7F8 | #141518 |
| foreground               | #1B2028 | #F4F5F7 |
| card / popover           | #FFFFFF | #202226 |
| card-/popover-foreground | #1B2028 | #F4F5F7 |
| muted / secondary        | #ECEEF1 | #2B2E34 |
| muted-foreground         | #46505F | #C3C9D3 |
| secondary-foreground     | #1B2028 | #F4F5F7 |
| primary                  | #204D91 | #9DBEFF |
| primary-foreground       | #FFFFFF | #15243D |
| accent                   | #E2EBFA | #303C52 |
| accent-foreground        | #1B2028 | #F4F5F7 |
| border                   | #D6D9DF | #41454D |
| input                    | #697586 | #8A95A5 |
| ring                     | #204D91 | #9DBEFF |
| success                  | #205B36 | #8ED6A2 |
| warning                  | #754600 | #FFD080 |
| destructive              | #94233A | #FFA5B5 |
| destructive-foreground   | #FFFFFF | #361419 |
| ai                       | #5C378F | #C7B5FF |
| info                     | #13595D | #8DDBDD |

`color-scheme: light` w `:root`, `color-scheme: dark` w `.dark`.

## Weryfikacja w prototypie (2026-12-03)

- 24 pary tokenów × 2 motywy: wszystkie teksty ≥ 6,86:1 (większość ≥ 7:1), fokus i obrys kontrolek ≥ 4,68:1.
- **Rzeczywiste kombinacje, które nie przechodzą** (przezroczystości z obecnego kodu): globalne `outline-ring/50` w jasnym motywie 2,48:1 (próg 3:1); stan „zrobione” (`opacity-60`) — `next_action` 2,98:1 (jasny) i 4,36:1 (ciemny), tytuł 4,37:1 (jasny). Do naprawy w planie (pełny `ring`, zrobione bez przezroczystości tekstu).
- Brakujące w prototypie, do zachowania w implementacji: tokeny `chart-*` i `sidebar-*` (prototyp je pominął).
