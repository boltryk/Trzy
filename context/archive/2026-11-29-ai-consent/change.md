---
change_id: ai-consent
title: Zgoda na przetwarzanie zrzutów przez AI
status: archived
created: 2026-11-29
updated: 2026-11-30
archived_at: 2026-11-30T19:51:04Z
---

## Notes

S-09 z roadmapy M-1 (FR-015, must-have): przed pierwszym „Uporządkuj” użytkownik widzi, jakie dane trafiają do zewnętrznego przetwarzania propozycji, i wyraża zgodę. Warunek przed pierwszym testerem (handoff, ryzyka).

Niewiadoma z roadmapy („którzy dostawcy modeli są dozwoleni”) ma już odpowiedź z S-01: OpenRouter z Claude Haiku 5.5 i ZDR (brak przechowywania danych). Zakres danych do modelu wyznacza reguła 6 w `AGENTS.md`: zrzut, data i godzina dnia (Europe/Warsaw) oraz tytuły z „Później”, bez e-maila i identyfikatorów. Do rozstrzygnięcia w planie: co się dzieje bez zgody (reguła 5: aplikacja działa bez LLM).
