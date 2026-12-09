# KO-Spielsteuerung – Owner-Prüfung (Release 7.1.1 Hotfix)

## Antworten

1. **Direktes Elfmeterschießen ohne Verlängerung**  
   **Ja – vorgesehener Default.** `tournaments.extra_time_minutes = NULL/0` → nach 00:00 bei KO-Unentschieden zeigt der Helfer die Elfmeter-Eingabe (kein Auto-Finish, kein Auto-ET).

2. **Admin-Konfiguration**  
   **Spielplan → Spielparameter → „Verlängerung (K.-o., Minuten)“**  
   Optionen: *Keine (direkt Elfmeterschießen)* oder 5–30 Minuten. Speichern schreibt nur das aktuelle Turnier; bestehende Turniere werden nicht pauschal gesetzt.

3. **Extra-Time-Migration ↔ Admin/Helfer**  
   Migration `20261208200000` liefert Spalte + `helper_start_extra_time`.  
   **Jetzt verdrahtet:** Admin-Speichern → DB → Helper-Read → „Verlängerung starten“ / separater Countdown.

4. **Reihenfolge bei konfigurierter Verlängerung**  
   Bei Unentschieden + ET-Konfiguration: zuerst **nur** Verlängerung anbieten; Elfmeterschießen erst danach (nach ET-Ablauf bzw. wenn ET nicht mehr offerierbar). Pause während laufender ET weiter möglich.

5. **Pause bei 00:00**  
   Pause/Fortsetzen ausgeblendet bei `regulation-expired` und `extra-time-expired`.

6. **Zuletzt beendet**  
   Offizielles Ergebnis inkl. `n.E.` über `formatMatchResultLabel`. Bambini weiterhin ohne Ergebnis („Beendet“).

## Grenzen

- Keine neue Migration  
- Keine produktiven Datenänderungen / kein Auto-Update bestehender Turniere  
- Kein Merge / kein Prod-Deploy  
