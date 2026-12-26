# Release-Kandidaten A / B / C

Stand: 2026-12-26 23:10  
Kein Merge, kein Deploy, kein DB-Push.

## A – Stable Tournament Management

- Module A+B.
- Technische Rückfalloption.
- Production bleibt `dcbacfc` / Deploy `8468525627`, falls B nicht freigegeben wird.

## B – Smart Tournament Operations (Mindestziel)

- Module A+B+F.
- CI-proven SHA: `57e49ef68c3f5ac2be01b2fe09b46af306ea7bc6`
- Draft-PR [#153](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/153), nicht mergen.
- CI: CL `52014442125` success; E2E `52014442132` success; Inbox `52014442108` success; disposable PG PASS 279 / FAIL 0 / SKIPPED 0.
- Preview: deploy `8869907244` · https://vf-l-tournament-pr2bxiit2-briefscan-s-projects.vercel.app
- Migration nötig: `20261226190000` + `20261226220000`, siehe [MIGRATION-CANDIDATE-B.md](./MIGRATION-CANDIDATE-B.md).

## C – Complete Tournament Operations

- A+B+F+E.
- Zurückgestellt. Emergency-Writes bleiben deaktiviert.

## Empfehlung jetzt

Kandidat B ist technisch CI-grün. Production-Freigabe bleibt Owner-Entscheidung. A bleibt Fallback. Kein Merge ohne Freigabe.
