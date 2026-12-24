# Review 90 – Nachprüfung der Routinen

**Stand:** `.worktrees/routinen` · `feat/routines` · `8e5a99d` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **826/826 Tests in 47 Dateien**. Host-Smoke-Test laut Hauptagent dreimal grün.

### Merge-Blocker

🔴 **K181 – Fremde Automation bleibt vorübergehend bedienbar**
`src/routines.ts:425–428, 535–540` · `gui/init.ts:1225–1245`

Bei geändertem Ziel-Chat setzt `refresh()` lediglich `unsettled`. Der bisherige Status `active` bleibt erhalten. Eine widersprechende Kennung bei unverändertem Chat wird überhaupt nicht geprüft. Die GUI kann dadurch weiterhin eine fremde Automation pausieren.

**Fix:** Bei widersprüchlicher Kennung oder Zielsession sofort den Status auf Fehler setzen und die ID zurückhalten. Den Zustand unmittelbar nach `refresh()` testen.

🔴 **K187 – Zuvor als fremd erkannte Automation kann später gelöscht werden**
`src/routines.ts:266–272, 280–289, 321`

Erkennt der Abgleich eine Automation als fremd, bleibt deren ID in `known`. Verschwindet sie anschließend aus den Listen, kann `unlisted` sie beim Entfernen oder erneuten Speichern allein anhand der ID löschen.

**Fix:** Eine festgestellte fremde Zuordnung dauerhaft vermerken oder die ID aus dem löschbaren Bestand entfernen. Regressionstest über einen Neustart ergänzen.

🔴 **K186 – Geteilte unsichtbare Alt-ID ermöglicht weiterhin Doppelbetrieb**
`src/routines.ts:261–272, 277–294, 328–343`

`isShared()` verhindert die Löschung einer mehrdeutigen ID. `vacate()` meldet trotzdem Erfolg und erlaubt eine Ersatzautomation. Die unsichtbare ursprüngliche Automation kann weiterhin für denselben Agenten laufen.

**Fix:** Bei ungeklärter gemeinsamer Zuordnung auch die Ersatzanlage blockieren. Der Test in `tests/routines.test.ts:497–505` prüft bisher nur das Entfernen.

🟠 **W245/H158 – Zweite Chat-Prüfung wartet unbegrenzt**
`src/index.ts:7316–7341, 9187–9194`

Ergibt die zeitlich begrenzte Prüfung einen archivierten oder fehlenden Chat, ruft `ensureSession()` erneut `ctx.session.get()` ohne Zeitgrenze auf. Hängt diese zweite Abfrage, bleibt die gemeinsame Sperre dauerhaft belegt.

**Fix:** Das bestätigte Prüfergebnis weiterreichen oder auch die zweite Prüfung begrenzen. Die bewusst gesperrte eigentliche Chat-Erstellung kann unverändert bleiben.

### Bestätigte Korrekturen

- **K185:** Verspätete Erstellung sperrt Ersatz und Abschluss der Löschung auch über einen Plugin-Neustart im selben Prozess.
- **K186:** Eine eindeutig zugeordnete unsichtbare Alt-Automation wird vor dem Ersatz gelöscht.
- **H159:** Beide direkten Änderungs-RPCs verlangen den Ausgangsstand.

### Folgepunkte

Keine weiteren.

Keine Dateien geändert.

**Merge-Freigabe für `8e5a99d`: Nein. K181, K186, K187 und W245 vor dem Merge schließen.**
