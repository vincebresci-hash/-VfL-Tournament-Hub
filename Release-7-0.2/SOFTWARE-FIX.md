# Phase 2–4 – Software-Fix (Feature-Branch)

## Phase 2 – Public Club Identity RPC

| Artefakt | Inhalt |
| --- | --- |
| `supabase/migrations/20261205120000_club_public_identity.sql` | SECURITY DEFINER RPC `club_public_identity` |
| `supabase/tests/club_public_identity.sql` | Anon/Auth/RLS Contract (disposable PG17) |
| `src/lib/db/tournament-participants-queries.ts` | `loadClubIdentityMap` → RPC zuerst |
| `src/lib/supabase/database.ts` | Typ `club_public_identity` |
| `scripts/tests/normannia-identity-regression.test.mjs` | Migration + Display Regression |
| `src/lib/tournament-participants-checks.ts` | Contract auf Migration |

## Phase 3 – Team Identity

| Artefakt | Inhalt |
| --- | --- |
| `src/lib/schedule/club-identity.ts` | Unterschiedliche `club_id`s mergen nicht über Namens-Strings |
| `src/lib/applications/actions.ts` | Club-Bewerbung: `club_name` ← `clubs.name` |
| `supabase/migrations/20261205123000_club_application_canonical_name.sql` | Multi-Team-RPC schreibt kanonischen Namen |
| `src/lib/db/tournament-participants-actions.ts` | Manual Teams mit `club_id` → kanonischer Name |
| `Release-7-0.2/INCONSISTENT-DATA-READONLY.md` | Read-only Drift-Audit |

## Phase 4 – Cards + Detail + Startseite

| Artefakt | Inhalt |
| --- | --- |
| `public/ksk-u{7..17}-card.webp` | Neue 4:3 Landscape-Varianten (1448×1086); Square-Originale unverändert |
| `src/data/tournament-images.ts` | `KSK_CARD_IMAGE_BY_SQUARE_SRC` + `resolveTournamentCardImageSrc` (DB-Pfade bleiben Square) |
| `src/components/tournaments/TournamentCard.tsx` | Einheitliches `aspect-[4/3]`, Card-Pfad-Mapping, `cover`, kein Crest auf KSK (Start + Übersicht) |
| `src/components/tournaments/TournamentHero.tsx` | Gleiches Mapping + `aspect-[4/3]` + `cover` + kein Crest auf KSK-Detail |
| `src/components/brand/TournamentImageFrame.tsx` | Optionales `showCrest` (KSK public: aus) |
| `src/components/sponsors/TournamentSponsorSection.tsx` | Kompakterer Sponsorenblock |
| `scripts/tests/release-7-design-polish.test.mjs` | Mapping-, Dimensions-, Crest-, Hero- und Aspect-Contracts |
| `e2e/release-7-0-1-acceptance.spec.ts` | Cards + Detail erwarten `*-card.webp` + `cover` |

## Deploy-Hinweis

Migrationen **nicht** auf Prod angewandt in diesem Lauf. Anwendung erst mit ausdrücklicher Freigabe.
