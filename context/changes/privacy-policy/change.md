---
change_id: privacy-policy
title: Polityka prywatności i limit maili (G-2, bramka testerów)
status: implementing
created: 2026-12-25
updated: 2026-12-25
---

## Plan (zaakceptowany przez autora 25.12.2026)

1. Publiczna strona `/prywatnosc` według art. 13 RODO, prostym językiem.
2. Linki przy polu e-mail na logowaniu i na `/zgoda`.
3. Osobny komunikat, gdy limit wysyłki maili odrzuci prośbę o link (`src/lib/signin-error.ts`).
4. Testy: strona i link działają bez logowania, limit daje właściwy komunikat.
5. **Nie wchodzi:** baner cookies, nowe tabele, własna domena, porada prawna.

## Decyzje autora (25.12.2026)

- Kontakt: imię i nazwisko oraz osobny adres e-mail (publiczne).
- Zgoda na AI w wersji 2: dopisany wyjątek OpenRoutera (automatyczna kontrola treści przedstawiających seksualne wykorzystywanie dzieci, ogłoszona 27.10.2026). Każdy użytkownik zobaczy zgodę jeszcze raz. Brzmienie akapitu zaakceptowane przez autora 25.12.2026. „Może sprawdzać”, bo strony OpenRoutera nie mówią wprost, czy kontrola już działa.

## Ustalenia

- Supabase z własnym SMTP: domyślnie 30 maili na godzinę dla całej aplikacji i jeden link na 60 s dla osoby; oba limity dają 429.
- Logi Cloudflare do 7 dni, mogą zawierać adres IP. Kopie bazy: plan Free bez automatycznych, Pro 7 dni.
- `auth.audit_log_entries` (dziennik logowań Supabase) nie ma kaskady z „Usuń wszystkie dane”; dokumentacja nie mówi, czy wpisy znikają z kontem. Zapis do bazy da się wyłączyć: Authentication → Audit Logs.
- Maile z linkiem mogą zostawać w „Wysłanych” Gmaila.

## Otwarte

- [x] Kontakt w `src/lib/privacy-contact.ts` podany przez autora 25.12.2026.
- [ ] Panel Supabase: limit maili, Audit Logs i dokładny region bazy. Autor potwierdził „Europa”; strona mówi „w Europie”, bo Supabase ma też regiony europejskie poza UE (Londyn, Zurych).
- [ ] Gmail: czy „Wysłane” trzyma maile z linkami.
- [ ] Test 3.8 z S-05.
- [ ] Przed szerszym udostępnieniem: przegląd prawnika (podstawa dla informacji o zdrowiu zapisywanych bez AI, przekazywanie danych poza UE).
