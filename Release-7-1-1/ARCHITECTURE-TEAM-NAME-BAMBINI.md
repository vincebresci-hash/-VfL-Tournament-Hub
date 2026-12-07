# Release 7.1.1 – Architektur: Mannschaftsnamen & Bambini-Modus

**Branch:** `feat/release-7-1-1-live-mobile-pdf-polish` (Draft PR #150)  
**Stand:** implementiert im Draft-PR (Mobile/PDF-P0 auf `6b03475` erhalten).  
Prod-/Preview-Migrationen ausstehend — Feature speicherseitig **BLOCKED** bis Migration angewendet.

## 1. Mannschaftsnamen – Entscheidung

### Befund
- Anzeigenamen werden heute **nur zur Laufzeit** berechnet (`deriveTeamDisplayName` → `assignTeamDisplayNames`).
- `TeamDisplayNameInput.override` existiert bereits, wird aber **nirgends aus der DB** befüllt.
- Angenommene Bewerbungen können Club/Logo ändern, **nicht** den turnierbezogenen Anzeigenamen.
- Logo-Vorbild: `logo_url` + `logo_manual_override` auf `applications` und `tournament_external_teams`.

### Entscheidung
Additive Spalten auf beiden Teilnehmerquellen:

| Tabelle | Spalten |
|---|---|
| `applications` | `display_name text`, `display_name_manual_override boolean NOT NULL DEFAULT false` |
| `tournament_external_teams` | gleiche Spalten |

Semantik:
- Override aktiv (`manual_override = true` und non-empty `display_name`) → zentrale Auflösung nutzt `override` (kein Auto-Numbering).
- Reset → Override aus, bestehende Ableitung greift wieder.
- Keine Mutation von `clubs.name`, `applications.club_name`/`team_name`, Bewerbungsidentität, IDs.

### Keine Prod-Migration in diesem Schritt
Migration liegt im Repo unter `supabase/migrations/`; Ausführung gegen Produktion erst nach Owner-Freigabe.

## 2. Bambini – Entscheidung

### Befund
- Bambini ist **kein** gespeichertes `competition_format`; Ableitung aus `ageGroup`/`playFormat`-Regex.
- Gespeicherte Formate: `round-robin` | `groups-knockout` | `champions-league` (Postgres CHECK).
- Helper blockiert Score-Writes; Admin `saveMatchResultAction` / Live-Score **noch nicht**.

### Entscheidung
Neuen gespeicherten Wert **`bambini`** in `competition_format` (Text + CHECK-Erweiterung).

Auflösungsreihenfolge (`resolveTournamentMode`):
1. `competition_format === 'bambini'` → `bambini-no-scoring`
2. `competition_format === 'champions-league'` → CL
3. Legacy-Regex (`isBambiniWithoutScoring`) → `bambini-no-scoring`
4. sonst groups / round-robin

Generator: Bambini nutzt bestehende Gruppen-/RR-Topologie **ohne** KO/Platzierungsspiele.  
Serverseitig: Ergebnis- und Live-Score-Mutationen bei Bambini ablehnen; Spielstatus/Uhr bleiben erlaubt.

### Keine Prod-Migration
Migration im Repo; Prod erst nach Freigabe. Bestehende Turniere werden nicht automatisch umgestellt.
