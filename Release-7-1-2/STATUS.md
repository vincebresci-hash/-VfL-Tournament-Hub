# STATUS – Release 7.1.2

| Field | Value |
|---|---|
| Phase | **Candidate B final completion** |
| Branch | `feature/release-7-1-2-smart-tournament-management` |
| CI-proven code SHA | `57e49ef68c3f5ac2be01b2fe09b46af306ea7bc6` |
| Draft PR | [#153](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/153) — do not merge |
| Optimizer preview | **Gated off** |
| Module F | Atomic KO RPC + helper manual assign; writes gated `VFL_MODULE_F_WRITES=1` |
| Module E | Secured; writes **disabled** |
| Migration needed | **Yes** — `20261226190000` + `20261226220000`; **not applied** to shared DB |
| Production SHA / deploy | `dcbacfc65300394947559625533e558f5d613aeb` / `8468525627` |
| Preview deploy | `8869907244` · https://vf-l-tournament-pr2bxiit2-briefscan-s-projects.vercel.app · SSO |
| Branch Preview | https://vf-l-tournament-hub-git-feature-rel-2d216d-briefscan-s-projects.vercel.app |
| CI on `57e49ef` | CL `52014442125` success; E2E `52014442132` success; Inbox `52014442108` success; disposable PG PASS 279 / FAIL 0 / SKIPPED 0 |
| Merge / prod deploy / DB push | **Blocked** until Owner freigabe |

## Closing status

**CANDIDATE B – FINAL PRODUCTION GATE – BLOCKED**

Technische CI/E2E auf `57e49ef` ist grün. Production bleibt unverändert. Offene Owner-Punkte: U9 vormittags 4 abgeschlossene Spiele und aktuelle 8+2-Zeiten; Sichtprüfung der Helfer-K.-o.-Zuordnung hinter Vercel-SSO; produktive Migration und `VFL_MODULE_F_WRITES=1` erst nach Freigabe.
