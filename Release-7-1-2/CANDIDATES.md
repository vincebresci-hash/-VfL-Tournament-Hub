# Release-Kandidaten A / B / C

Stand: 2026-12-26 22:56  
Kein Merge, kein Deploy, kein DB-Push.

## A – Stable Tournament Management

- Module A+B.
- Technische Rückfalloption.
- Production bleibt `dcbacfc` / Deploy `8468525627`, falls B das Gate nicht besteht.

## B – Smart Tournament Operations (Mindestziel)

- Module A+B+F.
- Vorheriger Origin-Stand: `8430a51`.
- Draft-PR [#153](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/153), nicht mergen.
- Helfer-KO-Zuordnung ist Teil dieses Candidate-B-Stands.
- Migration nötig: `20261226190000` + `20261226220000`, siehe [MIGRATION-CANDIDATE-B.md](./MIGRATION-CANDIDATE-B.md).
- Preview: https://vf-l-tournament-hub-git-feature-rel-2d216d-briefscan-s-projects.vercel.app
- Finaler SHA und CI nach Push.

## C – Complete Tournament Operations

- A+B+F+E.
- Zurückgestellt. Emergency-Writes bleiben deaktiviert.

## Empfehlung jetzt

Noch kein Production-Kandidat freigabefähig, bis Final-SHA-CI und Owner-Freigabe vorliegen. A bleibt Fallback.
