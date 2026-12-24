# Review 97 – Nachprüfung der Routinenoberfläche

**Stand:** `feat/routines-gui` · `d1c6c58` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **862/862 Tests in 47 Dateien**. Host-Smoke-Test laut Hauptagent dreimal grün.

### Merge-Blocker

🔴 **K193 – Veraltetes Fenster kann eine ausgeschaltete Routine starten**
`src/routines.ts:486–495`

Scheitert beim Ausschalten die Host-Löschung, bleibt die Automation aktiv und die Routine erhält den Fehlerstatus. Ein älteres Fenster kann anschließend `confirmRoutine` erfolgreich aufrufen: `confirm()` prüft weder `enabled` noch den bestehenden Fehlerstatus und überschreibt diesen sogar mit `active`. Dadurch verschwinden die Warnung und die Sperre.

**Fix:** Vor der Bestätigung eine eingeschaltete, vollständig abgeglichene Routine verlangen. Fehlerzustände erhalten. Regressionstest mit fehlgeschlagener Abschaltung und anschließendem Bestätigungsversuch ergänzen.

🟠 **W247 – Unbekannter Hoststatus wird als aktiv bestätigt**
`src/routines.ts:244, 491–494`

`stateFrom()` interpretiert jeden Status außer `paused` und `done` als `active`. Damit kann `confirm()` auch bei fehlendem oder unbekanntem Hoststatus einen Sofortstart freigeben.

**Fix:** Bei der Bestätigung ausschließlich ausdrücklich bekannte, übereinstimmende Hoststatus akzeptieren.

### Bestätigte Korrekturen

- **K191:** Fremde Zielchats, geänderte bekannte Status, gelöschte Automationen und ausgefallene globale Hostabfragen werden erkannt.
- **K192:** Offene Löschaufträge bleiben über Neustarts sichtbar. Fehlgeschlagene Abschaltungen erhalten eine ausdrückliche Warnung.
- **W246:** Obergrenze im Editor und vor der Botspeicherung umgesetzt.
- **H162/H163:** Dokumentation und Verhalten bei verschwundenen Bots korrigiert.

### Folgepunkte

Das bekannte Zeitfenster zwischen Bestätigung und Hostaktion bleibt als technische Grenze bestehen.

Keine Dateien geändert.

**Merge-Freigabe für `d1c6c58`: Nein. K193 und W247 vor dem Merge schließen.**
