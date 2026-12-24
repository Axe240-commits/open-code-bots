# Review 75 – Rechte von Subagenten

**Stand:** `feat/subagent-permissions` · `f26c4b6` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **720/720 Tests in 45 Dateien**. Host-Smoke-Test laut Hauptagent grün.

### Merge-Blocker

**🔴 K179 – Wechsel des übergeordneten Agenten kann Rechte ausweiten**
`src/subagent-permissions.ts:44–65` · `src/index.ts:13018`

Der ursprüngliche Bot wird erst bei der ersten Rechteprüfung gespeichert. Wechselt der Team-Lead vorher, gelten für einen noch laufenden Subagenten die möglicherweise großzügigeren Rechte des neuen Leads. Auch `known.clear()` kann eine bereits gesicherte Zuordnung verlieren.

**Fix:** Zuordnung beim Start erfassen und bis zum Ende der Unter-Session erhalten. Wechsel vor der ersten Rechteprüfung und Cache-Bereinigung testen.

**🔴 K180 – Fehlende Unter-Session lässt die Prüfung ausfallen**
`src/subagent-permissions.ts:52–53` · `src/index.ts:10963–10967`

Liefert bereits der erste Sessionabruf `undefined`, gibt `starters()` eine leere Liste zurück. Dadurch bleibt `allow` bestehen und der Suchfilter entfällt. Eine nicht lesbare Elternkette sollte laut Vorgabe mindestens `ask` auslösen.

**Fix:** Fehlende Ausgangssession als `UnknownStarter` behandeln. Beide Hooks mit diesem Fehlerfall testen.

**🟠 W234 – Hängende Host-Anfragen blockieren Werkzeugaufrufe unbegrenzt**
`src/subagent-permissions.ts:52–55, 68–88`

Weder Sessionabrufe noch die Berechtigungsprobe besitzen eine Zeitgrenze. Bleibt eine Antwort aus, wartet der Hook dauerhaft; bei einer hängen gebliebenen Probe bleibt zudem der Token gespeichert.

**Fix:** Wartezeit begrenzen, sicher auf `ask` beziehungsweise gefilterte Suchergebnisse zurückfallen und verspätete Proben ohne zusätzliche Benutzerfrage abfangen.

### Folgepunkte

**H146 – Ausnahme bei „Immer“ präzisieren**
`README.de.md:95` · `src/index.ts:10914–10925`

Der Secret-Schutz setzt auch nach einer gespeicherten Freigabe erneut `ask`. Diese Ausnahme sollte dokumentiert und mit einer wiederholten gezielten Suche getestet werden.

### Bestätigt

Die strengere Entscheidung, parallele Proben, gewöhnliche „Immer“-Freigaben und der Suchfilter sind im regulären Ablauf schlüssig umgesetzt.

Keine Dateien geändert, keine Git-Diffs ausgeführt.

**Merge-Freigabe für `f26c4b6`: Nein. K179, K180 und W234 vor dem Merge schließen.**
