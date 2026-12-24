# Fünfunddreißigstreview – OpenCode Bots

**Datum:** 24.12.2026 · **Stand:** `main`, 0 Commits, 126 gestagte Dateien

**Ergebnis: Keine Bootstrap-Freigabe.** Die bisherigen Kernfälle sind weitgehend korrigiert. Bei der Übernahme des Datenordners und bei parallelen Startvorgängen bestehen jedoch weiterhin konkrete Datenverlustrisiken.

## 🔴 Kritisch

### K163 – Übernahme einer veralteten Prozesssperre ist nicht atomar

**Datei:** `src/data-owner.ts:73–95`

**Ablauf:**

1. Zwei Prozesse A und B erkennen dieselbe veraltete `instance.lock`.
2. A verschiebt die alte Sperre und beansprucht den Datenordner erfolgreich.
3. B verschiebt anschließend die inzwischen gültige Sperre von A.
4. B erkennt den Unterschied erst nach dem Verschieben.
5. Stürzt B vor der Wiederherstellung ab, läuft A ohne sichtbare Sperre weiter.
6. Ein neu gestarteter Prozess kann den Datenordner ebenfalls erfolgreich beanspruchen.

Damit sind die Voraussetzungen für K159 und K160 erneut gegeben. Derselbe Zustand ist ohne Absturz möglich, wenn ein dritter Prozess die zwischenzeitlich freie Sperre beansprucht. Der Fehler beim Wiederherstellen wird in Zeile 92 verschluckt.

**Fix:** Die Übernahme veralteter Sperren selbst prozessübergreifend exklusiv absichern. Eine bereits gültige Besitzersperre darf während der Prüfung niemals entfernt werden.

**Test:** Zwei konkurrierende Übernahmen derselben veralteten Sperre mit kontrollierter Unterbrechung unmittelbar nach `rename`.

### K164 – Paralleler RPC kann nach fehlgeschlagenem Neuladen Agentendaten überschreiben

**Datei:** `src/index.ts:4604–4614, 4661–4678, 5922–5951, 9885–9933, 11188–11193, 12974–12984`

**Ablauf:**

1. Der bisherige Besitzer beendet sich.
2. Ein `list`-RPC übernimmt den Datenordner über `retryOwnership()`.
3. `loadError` ist bereits zurückgesetzt und `ownedElsewhere` nach erfolgreicher Sperrenübernahme `false`, während die Daten noch geladen werden.
4. Ein paralleler `save`-RPC für einen neuen Agenten besteht deshalb `assertLoaded()` und wird hinter den laufenden Ladevorgang eingereiht.
5. Das Lesen einer bestehenden Memory-Datei schlägt einmalig fehl. `loadState()` setzt `records = []`.
6. Der bereits eingereihte Save läuft ohne erneute Ladeprüfung weiter.
7. `writeOwnedFile()` akzeptiert den zuvor eingelesenen Vergleichsstand von `agents.json`. Die Datei kann mit ausschließlich dem neuen Agenten überschrieben werden.

Ein einzelner Lesefehler genügt.

**Fix:** Einen gemeinsamen Ladezustand beziehungsweise ein gemeinsames Promise für die vollständige Übernahme verwenden. Sämtliche RPCs müssen dessen Abschluss abwarten. Schreibende Operationen müssen den Ladezustand zusätzlich innerhalb der Warteschlange prüfen.

**Test:** Übernahme mit blockiertem Memory-Lesevorgang, parallelem Save und anschließendem Lesefehler. Die ursprüngliche `agents.json` muss bytegenau erhalten bleiben.

### K165 – Fehlgeschlagener Kernstart kann einen zweiten schreibfähigen Datenstand hinterlassen

**Datei:** `src/shared-instance.ts:55–60, 103–110, 143–165`; `src/data-owner.ts:83`

**Ablauf:** Während der erste Ordner seine RPC-Registrierung durchführt, tritt ein zweiter Ordner bei und übernimmt die bereits gespeicherten Registrierungen. Die RPC-Registrierung des ersten Ordners schlägt fehl, die des zweiten gelingt.

Der Fehlerpfad entfernt den gemeinsamen Kern aus der Registry und löscht die Guard-Markierungen. Bereits registrierte RPC-Handler des beigetretenen Ordners prüfen jedoch weder `instance.live` noch den Zustand des Kerns.

Ein weiterer Ordner kann anschließend einen neuen Kern starten. Die Prozesssperre akzeptiert denselben PID. Dadurch können erneut zwei unabhängige Datenstände innerhalb eines Prozesses schreibfähig sein. Eine veraltete Teammitgliedschaft kann wiederum zum Löschen eines weiterhin benötigten Teamchats führen.

**Fix:** Fehlgeschlagene Kerne dauerhaft als ungültig markieren. Sämtliche RPC- und Tool-Handler müssen diesen Zustand vor ihrer Ausführung prüfen. Noch laufende Registrierungen dürfen einen verworfenen Kern nicht erneut aktivieren.

## 🟠 Warnungen

### W183 – Unsichtbare Automation wird ohne aktuellen Eigentumsnachweis gelöscht

**Datei:** `src/index.ts:3411–3419, 3453–3462, 8325–8327, 11583–11595`

K161 verhindert das Zurücklassen einer vorhandenen, unsichtbaren Automation. Bei fehlender Sichtbarkeit entfallen jedoch die Prüfungen von Status, Signatur, Zielsession und Eigentümer.

Eine falsche oder veraltete gespeicherte Automations-ID kann dadurch bei deaktiviertem Ordner zur Löschung einer fremden Automation führen.

Ich werte das als Warnung, weil ich im geprüften regulären Erstellungsablauf keine Entstehung einer solchen falschen Zuordnung nachweisen konnte.

**Fix:** Mindestens widersprüchliche Zuordnungen zu anderen gespeicherten Agenten vor dem Delete ausschließen. Bei fehlendem belastbarem Eigentumsnachweis den Reparaturfall offen halten.

### W178 – Nicht abgeschlossene Grep-Anfragen bleiben gespeichert

**Datei:** `src/index.ts:10512–10521, 10537–10539, 10557–10565`

Der neue Schlüssel mit `messageID` und Aufruf-ID verhindert die zuvor mögliche Übertragung auf eine andere Suche. `deny` erzeugt keine Freigabe mehr.

Bei abgelehnten oder abgebrochenen Rückfragen wird der Eintrag jedoch nicht entfernt, da der Ergebnishook ausschließlich abgeschlossene Aufrufe verarbeitet.

**Fix:** Einträge auch bei Abbruch und Fehler entfernen oder ihre Lebensdauer begrenzen.

Eine konkrete Offenlegung geschützter Dateien über diesen Restfall konnte ich nicht nachweisen.

## Verifikation des Vierunddreißigstreviews

| Punkt | Ergebnis |
|---|---|
| K159 – reguläre exklusive Prozessübernahme | ✅ Kernfall bestätigt; K163/K164 offen |
| K159 – Daten und Vergleichsstand aus einem Lesevorgang | ✅ |
| K160 – blockierter Zweitprozess vor Host-Mutationen | ✅ Regulärer Ablauf bestätigt |
| K161 – ausdrückliche Löschung unsichtbarer Automation | ✅ |
| K161 – unbestätigte Löschung erhält Agent und Zuordnung im getesteten Fehlerfall | ✅ |
| K162 – Bots erst nach beiden Schutz-Hooks | ✅ |
| W178 – aufrufgebundener Grep-Schlüssel | ✅ Kernfall bestätigt |
| W179 – geplanter Ordner vor `session.move()` journalisiert | ✅ |
| W182 – Bereinigung nach fehlgeschlagenem Kernstart | 🟠 Unvollständig, siehe K165 |

### K156 – Neubewertung

**Kein Freigabeblocker unter dem beschriebenen Hostverhalten.**

Bei der angegebenen Semantik von OpenCode 2.6.7 schlägt die Ordnerabfrage eines deaktivierten oder fehlenden Ordners fehl. `creationLeftNothingBehind()` behandelt diesen Fall unter `src/index.ts:7371–7378` als ungeklärt.

Meine frühere Annahme zweier erfolgreicher, gleichzeitig unvollständiger Listen entfällt damit für diesen Review. Die Hostimplementierung habe ich nicht unabhängig erneut geprüft.

## Tests und Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `npm run check` | ✅ Erfolgreich |
| Oxlint und beide TypeScript-Prüfungen | ✅ |
| Vitest | ✅ 451/451 Tests in 37 Dateien |
| `npm run check:whitespace` | ✅ Alle 126 Dateien |
| Ungestagte Änderungen | Keine |
| Host-Smoke-Test | ✅ 11/11 laut Auftraggeber |
| Gegenproben | ✅ Laut Auftraggeber |
| Audit und beide Gitleaks-Scans | ✅ Laut Auftraggeber |
| Manueller Desktop-Klicktest | Offen |

Die angepassten K129-/K130-Tests sind für die geänderte Löschsemantik nachvollziehbar. Die neuen Tests prüfen die reguläre Prozessübernahme und die fehlgeschlagene Hook-Registrierung eines nachträglich beitretenden Ordners. Gleichzeitige Sperrenübernahme, parallele RPCs während des Ladens und der fehlgeschlagene Erststart mit bereits beigetretenem Ordner fehlen.

Die neuen kritischen Abläufe wurden statisch nachvollzogen. Ich habe keine zusätzlichen Tests angelegt und keine Projektdateien verändert.

## Urteil

**K163–K165 müssen vor dem Bootstrap korrigiert werden.** Die bekannten Folgearbeiten W168–W171, W173, W174 und W181 habe ich entsprechend dem vereinbarten Umfang ausgeklammert.

**Bootstrap-Commit freigegeben: Nein**
