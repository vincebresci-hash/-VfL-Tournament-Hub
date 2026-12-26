# Module F – Smart Helper Knockout Control

Stand: 2026-12-26 23:10  
Kandidat B Mindestziel. Modul E bleibt gesichert und deaktiviert.

## Verhalten

- Automatische Übernahme qualifizierter Mannschaften nach abgeschlossenem Gruppen-/Ligaphase-Stand, nur in bereits vorhandene KO-Plätze.
- Formate Top 4 / Top 8 / Top 16 werden aus den vorhandenen KO-Runden erkannt.
- Siegerübernahme in die nächste Runde; Unentschieden nur mit Elfmeterschießen, Verlängerung bleibt im bestehenden Helper-Finish.
- Spielzeiten und Spielfelder werden bei Qualifikation, Zuordnung und Advance nicht geändert.
- Manuelle Mannschaftszuordnung über den Helfer-Link: `helper_assign_knockout_participants`, Session + gewährte Felder, nur ungespielte KO-Spiele.
- Single- und Multi-Field-Helferzugänge bleiben unverändert.
- Atomare Persistenz: `apply_knockout_control_writes` mit `row_version`, Idempotenz und vollständigem Rollback.
- F-Writes bleiben hinter `VFL_MODULE_F_WRITES=1`. Ohne Flag läuft nur der bestehende CL-Fill.

## Migrationen (nicht produktiv angewendet)

| Datei | Inhalt | Kandidat |
|---|---|---|
| `20261226190000_release_7_1_2_atomic_ops.sql` | atomare F-RPC plus E-RPC | B braucht die F-RPC; E-RPC bleibt ungenutzt solange E-Writes aus sind |
| `20261226220000_helper_knockout_assign.sql` | Helfer-KO-Zuordnung | B |

Abwärtskompatibel: bestehende `helper_finish_match`-Signatur und 7.1.1-Helferlinks bleiben gültig. Ohne Migration schlagen neue RPCs fail-closed fehl; Production 7.1.1 bleibt unverändert.

## Helfer-Dienst

Helper-Austausch und Mutationen brauchen die serverseitige Dienstkonfiguration. Preview ohne diese Konfiguration bleibt fail-closed und stellt keine neuen Zugänge aus. Production 7.1.1 hat den Dienst. Isolierte CI hat Token-Ausstellung, Erneuerung und Multi-Field PASS. Production-Secrets werden nicht in Preview kopiert. Vercel-SSO und Fail-closed bleiben aktiv.

Owner-Sichtprüfung der Helfer-K.-o.-Oberfläche: nach Vercel-SSO
- Branch Preview: https://vf-l-tournament-hub-git-feature-rel-2d216d-briefscan-s-projects.vercel.app/helper
- Deploy Preview: https://vf-l-tournament-pr2bxiit2-briefscan-s-projects.vercel.app/helper

Ohne Helfer-Dienst zeigt die Seite „Nicht verfügbar“. Die Zuordnungsfelder erscheinen nur bei `VFL_MODULE_F_WRITES=1` nach Owner-Freigabe. Isolierte CI hat den bestehenden Helfer-Flow PASS; die Zuordnungs-RPC ist in Disposable PostgreSQL PASS.

## Code

- `src/lib/db/knockout-post-finish.ts`
- `src/lib/db/knockout-qualifier-fill.ts`
- `src/lib/db/helper-live-actions.ts`
- `src/lib/schedule/groups-knockout-fill.ts`
- `src/lib/schedule/knockout-advance.ts`
- `src/components/helper/HelperFieldBoard.tsx`
