# Review 58 – Nachreview der Zentrale

**Stand:** `feat/control-center` · HEAD `d8d5c60` · Arbeitsbaum sauber.

**Quality-Chain:** `npm run check` eigenständig ausgeführt. Lint, beide Typechecks und **626/626 Tests in 42 Dateien bestanden**.

## 1. Befunde aus Review 57

| Befund | Ergebnis |
|---|---|
| W214 – Neuzeichnen bei überlappenden Abrufen | ✅ Behoben, einschließlich realitätsnäherem Memo-Test |
| W215 – Veraltete Laufzustände | 🟠 Weitgehend behoben, eine Restlücke |
| W216 – Fehlgeschlagene Chatprüfung | ✅ Behoben, Status 0/403/404/500 getestet |
| W217 – Verbrauchszusage | ✅ Beide Sprachfassungen korrigiert |
| H127 – Extrem kleine Kosten | ✅ Zehn Nachkommastellen berücksichtigt |
| H128 – Ungültige Zeitstempel | ✅ Renderabbruch verhindert |
| H129 – Temporäre Chats | 🟡 Teilweise erledigt |
| H130 – Abrufe zusammenfassen | 🟡 Offen |
| H131 – Dokumentation | ✅ Korrekturen übernommen |

## 2. Merge-Blocker

### 🟠 W215 – „Braucht dich“ überschreibt die Kennzeichnung veralteter Läufe

**`gui/init.ts:319–325, 1793–1798`**

Die aktuelle Reihenfolge lautet:

```ts
running && sessionState(run.sessionID).needsYou
  ? { kind: "needs", label: t("Needs you") }
  : running && state.runsLoadError
    ? { kind: "idle", label: t("Not up to date") }
```

Damit hat der Sessionstatus Vorrang vor der erkannten veralteten Historie.

**Konkreter Ablauf:**

1. Lauf A wird als laufend gespeichert.
2. A endet, ein neuer Lauf B derselben Session beginnt.
3. Der Historienabruf scheitert.
4. B wartet auf eine Freigabe.
5. `Sessions.Get()` meldet `waiting-permission`.
6. Die Zentrale kennzeichnet den veralteten Eintrag A mit „Braucht dich“.

Der Sessionstatus enthält hier keine Bestätigung, dass die Freigabe zum angezeigten Lauf gehört. Auch ein zwischengespeicherter Sessionstatus kann bei einem Verbindungsfehler diese Anzeige verursachen.

**Fix:** Bei `running && state.runsLoadError` zuerst „Nicht aktuell“ wählen. Erst bei aktueller Historie den Sessionstatus auswerten.

**Regressionstest:** Den bestehenden Test in `tests/gui-plugin.test.ts:1688–1717` um `waiting-permission` und `waiting-question` während eines fehlgeschlagenen Historienabrufs ergänzen.

Die übrigen Korrekturen zu W215 – Überschriften, Leerzustände und ausgeblendeter Tab-Badge – sind korrekt.

## 3. Desktop-Korrekturen

**Datum und Uhrzeit:** `I18n.Date(ms, "monthDayTime")` entspricht dem Host-Vertrag (`opencode.d.ts:262, 13486–13487`). Die Übergabe erfolgt in Millisekunden. Für die bestehenden Aufrufer von `formatDateTime()` habe ich keine Regression festgestellt.

**Symbole:** `icons/bolt.svg` verwendet eine passende `viewBox`, `currentColor` und einfache Vektorgeometrie. Die verwendeten Ersatzsymbole sind durch den Vertrag beziehungsweise das Plugin abgedeckt. Der neue Test kontrolliert die statischen Symbolnamen.

**Neuzeichnen:** Der Vergleich unmittelbar vor der Zustandsänderung ist korrekt. Der Testhost speichert `Memo()` jetzt versionsabhängig zwischen. Damit wird W214 tatsächlich geprüft.

## 4. Folgepunkte

### 🟡 H132 – Unmögliche Zeitstempel können weiterhin eine erfundene Dauer ergeben

**`src/gui/runs.ts:59–67`**

`formatTime()` erkennt ungültige Zeitstempel. `runDuration()` berechnet trotzdem deren Differenz. Der neue Test mit `started: 1e300, ended: 1e300` kann dadurch neben „Zeitpunkt unbekannt“ weiterhin „0 s“ anzeigen.

**Empfehlung:** Bei einem ungültigen Anfangs- oder Endzeitpunkt auch die Dauer ausblenden.

### 🟡 H129 und H130

Die positive Gegenprobe für das Öffnen einer laufenden Teilaufgabe sowie ein fehlgeschlagenes `Tabs.Open()` bleiben sinnvoll. Das Zusammenfassen vieler gleichzeitiger Historienabrufe kann ebenfalls nachgelagert erfolgen.

## 5. Merge-Urteil

W214, W216 und W217 sind vollständig behoben. Die Desktop-Korrekturen entsprechen dem verfügbaren Host-Vertrag. Eine erneute Sichtprüfung in der echten Desktop-App habe ich nicht durchgeführt.

**Ein verbleibender Merge-Blocker: W215.** Die Kennzeichnung eines veralteten Laufs muss Vorrang vor dem möglicherweise zu einem anderen Lauf gehörenden Sessionstatus haben.

Ausschließlich lesend geprüft. Keine Git-Diffs, keine Dateiänderungen.

**Merge-Freigabe für `d8d5c60`: Nein.**
