# Review 93 – Nachprüfung der Routinen

**Stand:** `feat/routines` · `8830e83` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **840/840 Tests**. Host-Smoke-Test laut Hauptagent dreimal grün.

### Merge-Blocker

🔴 **K181 – Zweite fremde Automation bleibt während des Schreibens bedienbar**
`src/routines.ts:254–263, 460–465, 572–575`

Zeigt dieselbe Hostliste zwei fremde Automationen, wartet `refresh()` auf die Speicherung der ersten, bevor es die zweite markiert. Währenddessen liefert `list()` deren bisherige ID weiterhin aus.

**Fix:** Sämtliche Fremdzuordnungen einer Hostantwort synchron im Speicher markieren, anschließend gemeinsam speichern. Verzögerten Schreibtest mit zwei Routinen ergänzen.

🔴 **K189 – Fremdzuordnungen anderer Routinen gehen weiterhin verloren**
`src/routines.ts:267–286, 298–300`

Beim Abgleich von Routine A kann die globale Liste bereits eine fremde Automation von Routine B zeigen. `take()` prüft ausschließlich A. Verschwindet die Automation von B vor deren eigenem Abgleich, kann sie später über ihre ID gelöscht werden.

**Fix:** Jede erfolgreiche Teilabfrage gegen sämtliche bekannten Routinen und offenen Löschaufträge prüfen.

### Bestätigte Korrekturen

- K189 ist für die jeweils abgeglichene Routine behoben.
- K181 ist für bereits im Speicher markierte Automationen behoben.
- Die Rückkehr zum ursprünglichen Chat funktioniert ohne Neuanlage.

### Folgepunkte

Keine weiteren.

Der direkte Commit-Diff wurde vom Berechtigungssystem verweigert. Die angeforderten Dateien wurden direkt im Worktree geprüft. Keine Dateien geändert.

**Merge-Freigabe für `8830e83`: Nein. K181 und K189 für mehrere Routinen schließen.**
