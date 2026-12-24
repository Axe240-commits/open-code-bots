# Review 89 – Nachprüfung der Routinen

**Stand:** `.worktrees/routinen` · `feat/routines` · `01d70e0` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **819/819 Tests in 47 Dateien**. Host-Smoke-Test laut Hauptagent dreimal grün.

### Merge-Blocker

🔴 **K181 – Fremde Automationen können weiterhin verändert werden**
`src/routines.ts:246–250, 504–515` · `gui/init.ts:1220–1245, 1329`

Eine passende Markierung genügt selbst bei widersprechendem Ziel-Chat. Außerdem bleibt die ID einer als fremd erkannten Automation für die GUI verfügbar. Diese bietet auch bei Status `unknown` das Pausieren an.

**Fix:** Widersprüchliche Ziele berücksichtigen und unbestätigte IDs für Host-Aktionen sperren.

🔴 **K185 – Verspätetes Anlegen kann doppelte oder verwaiste Automationen erzeugen**
`src/routines.ts:193–201, 313–334, 349–352`

Der Timeout beendet lediglich das Warten. Wird die Automation erst nach dem Timeout und einer zunächst leeren Kontrollabfrage angelegt, kann zwischenzeitlich eine zweite entstehen. Bei bereits entfernter Routine kann sogar der Löschauftrag vorher verschwinden.

**Fix:** Ungeklärte Erstellung bis zur sicheren Klärung festhalten. Verspätete Erstellung nach Timeout, erneutem Speichern und Entfernen testen.

🔴 **K186 – Unsichtbare übernommene Automation kann doppelt laufen**
`src/routines.ts:257–278, 305–317, 480`

Eine übernommene Automation beginnt mit `verified: false`. Fehlt sie trotz erfolgreicher Ordnerabfrage in beiden Listen, erfasst `vacate()` sie weder als `hidden` noch als `unlisted`. Erneutes Speichern kann dann eine zweite Automation erzeugen. Das bestehende Harness bildet diesen Fall mit `hiddenAutomations` ab.

**Fix:** Eine unbestätigte Alt-ID bis zur eindeutigen Klärung behalten und Ersatz blockieren.

🟠 **W245/H158 – Zielermittlung bleibt unbegrenzt und kann nach dem Schließen weiterarbeiten**
`src/routines.ts:290, 524–531` · `src/index.ts:7312–7323, 9160–9203`

`options.target()` läuft außerhalb von `ask()`. Ein hängendes `session.get()` blockiert weiterhin die gemeinsame Sperre. Eine verspätete Antwort kann nach `close()` noch zur Erstellung und Speicherung einer neuen Session führen.

**Fix:** Zielermittlung zeitlich begrenzen und vor weiteren Session- oder Dateiänderungen den Schließzustand prüfen.

### Folgepunkte

**H159 – Ausgangsstand bei direkten RPC-Änderungen optional**
`src/index.ts:12945–12967` · `src/routines.ts:375–379`

`saveRoutine` und `removeRoutine` akzeptieren weiterhin Änderungen ohne `base`. Für bestehende Routinen sollte der Ausgangsstand verpflichtend sein.

### Bestätigte Korrekturen

- **K182:** Wiederholt fehlschlagende Löschung einer erkannten Automation verhindert Ersatz, auch nach Neustart.
- **K183:** Fehlende Agentendatei allein führt zu keiner Bereinigung mehr.
- **K184:** Der bisherige Editor schützt vorhandene Routinen vor veralteten Änderungen.
- **W243/W244:** Ausgeblendete Ordner mit unbekannter Automations-ID und Teilerfolge beim Speichern werden berücksichtigt.
- **H156/H157:** Namensänderungen und Schreibgrößenbegrenzung umgesetzt.

Keine Dateien geändert.

**Merge-Freigabe für `01d70e0`: Nein. K181, K185, K186 und W245 vor dem Merge schließen.**
