# Übergabe: Weiter

Repository: AchillesGit/weiter, Hauptbranch: main.

## Umgesetzt

- Aktive Übung scrollt in der horizontalen Übungsleiste nach links, soweit möglich.
- Fortschritt zählt abgeschlossene Sätze statt Übungen.
- Pausentimer mit grafischem Restbalken; bei null ausgeblendet.
- Der separate Hinweis „Als Nächstes“ entfällt.
- Training beenden/verwerfen im Drei-Punkte-Menü oben; bestehende Bestätigungen bleiben.
- Letzter offener Satz beendet das Training automatisch, auch nach zurückgestellten Übungen. Ausgelassene Übungen bleiben ausgelassen.
- Abschlussübersicht mit Dauer, abgehakten Sätzen und Steigerungen des ersten Satzvolumens gegenüber dem vorherigen erfassten Wert.
- Ein gemeinsames Diagramm für die letzten 15 Messwerte, inklusive Satzvolumen. Undatierte Werte behalten ihre Wochenlabels; die x-Achse zählt Beobachtungen, keine gleichmäßigen Zeitabstände.
- Satzvolumen = erfasstes Gewicht × Wiederholungen des ersten Satzes. Es ist kein Gesamtvolumen über alle Sätze; spätere Sätze speichern keine eigenen Wiederholungszahlen. Gewichtskonvention, etwa je Hantel, bleibt erhalten.
- Aktivität standardmäßig letzte 28 Tage, zusätzlich einzelne Monate auswählbar.
- Code für einen einmaligen Push-Reminder nach 10 Minuten ohne abgehakten Satz vorbereitet. Start plant ihn, jeder erfasste Satz setzt ihn zurück, Abschluss/Verwerfen löscht ihn. Pausenalarm und Reminder haben getrennte Warteschlangen.

## Offen: Supabase-Deployment und Gerätetest

Stand 2026-12-22: Supabase-Zugriff bestätigt. Die additive Inaktivitätsmigration ist als
`20261222210717 inactivity` angewendet, Dispatcher-Version 2 ist aktiv. Bisherige
VAPID-Kontaktadresse, Vault-Einträge und JWT-Einstellung wurden erhalten. Datenbanktests
für fällige/einmalige Verarbeitung, Zurücksetzen und Löschen liefen mit Rollback.
Trainingsdaten und Vault-Metadaten wurden vor/nach der Änderung verglichen und sind unverändert.
Der bestehende Cronjob (Job 1, alle 5 Sekunden) prüfte ursprünglich nur Pausenalarme;
seine Bedingung wurde um fällige Inaktivitätsalarme ergänzt. Job-ID und Intervall bleiben erhalten.
Die folgenden ursprünglichen Deployment-Schritte sind damit erledigt; der echte iPhone-Test
bleibt ausdrücklich offen. Der Nutzer möchte ihn beim nächsten Training oder später durchführen.

Pages-Deployment für `9623c05` bestätigt: Actions-Run 51169309729 inklusive Deploy erfolgreich.

Projekt-Referenz aus der bestehenden App: htziqaxhhlcihknmjxzo.

1. Zugriff auf genau dieses Supabase-Projekt prüfen. In der bisherigen Sitzung wurden trotz App-Erwähnung keine Supabase-Connector-Werkzeuge angeboten; keine Verwaltungszugangsdaten waren in der Cloud-Umgebung hinterlegt.
2. Bestehende Daten und Backend-Konfiguration prüfen/sichern. Nur die additive Migration `supabase/migrations/20261222_inactivity.sql` einmalig anwenden. Nicht `schema.sql` oder `push-schema.sql` erneut ausführen.
3. Aktualisierte Funktion `supabase/functions/dispatch-rest-alarms/index.ts` deployen. Bestehende private VAPID-/Kontaktkonfiguration und Dispatch-Zeitplan beibehalten; `owner@example.invalid` im Repository ist ein Platzhalter.
4. Frontend-Auslieferung durch den GitHub-Pages-Workflow für main prüfen. Ein Git-Push ist noch kein Beleg für ein erfolgreiches Pages-Deployment.
5. Auf installierter iPhone-PWA testen: Pausen-Push, Inaktivitäts-Push nach 10 Minuten bei gesperrtem Bildschirm, Zurücksetzen durch Satz, keine weitere Erinnerung nach Abschluss oder Verwerfen. Berechtigung und Netzwerk erforderlich. SQL/RPC und tatsächliche Push-Zustellung wurden hier nicht live getestet.

## Offen: historische Trainingsdaten mit echten Tagen

Originales Google Sheet: vom Nutzer im bisherigen Chat verlinkt. Den privaten Dokumentlink im neuen Chat erneut bereitstellen; er wird hier nicht im öffentlichen Repository gespeichert.

1. Drive-/Sheets-Zugriff im neuen Chat zuerst verifizieren. Der alte Chat bekam keine Drive-Werkzeuge. Zugriff im Cloud-Browser scheiterte mit ERR_TUNNEL_CONNECTION_FAILED; docs.google.com war nicht im Netzwerk freigegeben. Eine verknüpfte App und eine angemeldete Cloud-Browser-Sitzung sind unterschiedliche Zugangswege.
2. Prüfen, ob der gewählte Zugriff überhaupt Zelländerungen/Versionshistorie lesen kann. Normaler Dokumentzugriff genügt dafür nicht zwingend.
3. Hochgeladene Datei: „Kopie von Muscle and Strength Pyramid, 3rd Edition - Example Programs.xlsx“. Sie enthält Wochen und Kommentare zu früheren Zellen, aber keine Revisionsprotokolle oder Zelländerungszeitpunkte. Die Datei enthält somit keinen belastbaren Nachweis der Trainingstage. In einem neuen Chat gegebenenfalls erneut hochladen; sie liegt absichtlich nicht im Git-Repository.
4. Nur belegte Trainingstage zuordnen. Bearbeitungszeitpunkte können auch nachträgliche Korrekturen sein; Unsicherheiten vor dem Import klären. Keine Daten aus Dateizeitstempeln oder Vorlagen-Updates erfinden.
5. Datierte Historie nach Sicherung idempotent migrieren: Werte in plan/archive mit vorhandenen Übungs-/Wiederholungsbereichs-/Gewichtskonventionen erhalten, echte vergangene Einheiten in Aktivität ergänzen. Doppelzählung der Messwerte vermeiden. Für frühere 5-Tage-Pläne darf das heutige 4-Tage-Schema nicht blind verwendet werden.
6. Keine privaten Trainingsdaten oder Zugangsdaten ins öffentliche Git-Repository übernehmen.

Neuer Zugriffstand: Das ursprüngliche Trainingstagebuch wurde in Drive gefunden und vom
Nutzer bestätigt. Aktuelle Sheets-Metadaten und die Revisionsliste sind lesbar. Ein Abruf
der vorherigen Revision als CSV lieferte nur das Anleitungsblatt; Text-/HTML-Abrufe scheiterten.
Die Trainingsblätter früherer Revisionen sind damit noch nicht auswertbar. Revisionszeitpunkte
allein gelten weiterhin nicht als belegte Trainingstage. Es wurde nichts historisch importiert.

Historische Daten wurden bislang NICHT neu importiert oder mit Datumswerten ergänzt.

## Validierung

- `npm test`: 19 Tests bestanden.
- `VITE_BASE_PATH=/weiter/ npm run build`: TypeScript und Produktionsbuild bestanden.
- Mobiler Browser-Smoke-Test (390 × 844): Auto-Scroll, Timerbalken und Ausblenden, kompletter 21-Satz-Ablauf mit Auto-Abschluss/Übersicht, ein Diagramm, Monatswechsel einschließlich Februar im Schaltjahr geprüft.
- Push-Funktion syntaktisch gebündelt; keine Live-Datenbank-/Push-Validierung.

Entwicklung: Node 24, `npm ci --cache /workspace/.npm-cache --no-audit --no-fund`, `npm run dev`. README verlangt lokalen Entwicklungsserver; nicht öffentlich exponieren. Jede Cloud-Aufgabe ist isoliert; vorhandenen Checkout verwenden.
