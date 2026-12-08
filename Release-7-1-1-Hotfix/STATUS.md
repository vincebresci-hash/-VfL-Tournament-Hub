# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  

**Exact HEAD:** *(nach finalem Push pinnen)*  
**Feature-Freeze:** aktiv

## Gesamtstatus

**RELEASE 7.1.1 HOTFIX – TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND**

Session-Bind (`…190000`) und Extra-Time (`…200000`) sind auf shared DB applied und verifiziert.  
Technische Blocker aus Migrationen sind geschlossen.

## Migrationsstand (shared DB `ogopebvpojuvheimzged`)

| Migration | Status |
|---|---|
| `20261208160000` Reset | applied |
| `20261208190000` Session-Bind | applied |
| `20261208200000` Extra-Time | applied |

## Noch offen

- Owner-Browser-Abnahme (Helper 12h Zugang, Verlängerung-Flow, visuell Light/Dark)
- Kein Merge / kein Prod-Deploy ohne finale Owner-Abnahme
