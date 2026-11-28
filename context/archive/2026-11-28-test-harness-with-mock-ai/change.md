---
change_id: test-harness-with-mock-ai
title: Testy jednostkowe w CI i wymienny dostawca propozycji z wersją testową
status: archived
created: 2026-11-28
updated: 2026-11-28
archived_at: 2026-11-28T16:30:42Z
---

## Notes

F-01 z roadmapy: runner testów jednostkowych lokalnie i w CI oraz wymienny dostawca propozycji z wersją testową (MockProvider), bez prawdziwego modelu

2026-11-28: PR #21 zmergowano przypadkowo po fazie 1; cofnięte w #22. Zmiana wraca przez gałąź `feat/test-harness-ci` (revert revertu), a `## Progress` w planie zaczyna od nowa: faza 1 przechodzi bramki ponownie, w tym ręczne 1.6, i merge dopiero po fazie 3.

2026-11-28, dowód blokady (faza 3): commit `9fde099` z celowo czerwonym testem → przebieg https://github.com/boltryk/Trzy/actions/runs/46163470668, job `ci` padł na kroku `npm test`, `npm run build` pominięty; revert `1dd3eca` → `ci` i `smoke` zielone (przebieg 46163573618); `git diff 922631b HEAD -- src/` pusty. Ogniwo `ci` → `deploy` wynika z `needs: [ci, smoke]` w `.github/workflows/ci.yml`; nie sprawdzane przebiegiem, bo `deploy` działa tylko po push do `main`.
