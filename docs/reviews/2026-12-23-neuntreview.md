# Neuntreview – OpenCode Bots

**Datum:** 23.12.2026
**Reviewer:** `bot-repo-reviewer-0sxab`
**Repository:** `~/Projekte/open-code-bots`
**Referenz:** `docs/reviews/2026-12-23-achtreview.md`
**Prüfgegenstand:** Vollständig gestagter Bootstrap-Stand einschließlich der Korrekturen K28–K35, W66–W73 und H29–H32.

## 1. Gesamturteil

**🔴 Keine Freigabe für den Bootstrap-Commit. Nachreview erforderlich.**

Die Quality-Chain ist erfolgreich. Alle **192 Tests in zwölf Testdateien** bestehen. Die Memory-Rücknahme, die Team-Schreibkoordination, die Routine-Wiederherstellung beim Start und die GUI-Testabdeckung wurden deutlich verbessert.

Weiterhin bestehen jedoch konkrete Fehler mit möglichem Datenverlust, unberechtigten Session-Eingriffen, doppelten Automationen und unvollständig persistierten Agenten.

| Kategorie | Anzahl |
|---|---:|
| 🔴 Kritisch | 9 |
| 🟠 Warnung | 7 |
| 🟡 Hinweis | 4 |
| Erfolgreiche Tests | 192/192 |
| Erfolgreiche Testdateien | 12/12 |
| Bootstrap-Freigabe | **Nein** |

Die nachfolgenden Findings werden fortlaufend ab K36, W74 und H33 nummeriert. Die Nummerierung umfasst auch verbliebene Fehler aus früheren Reviews.

---

## 2. Geprüfter Stand

### 2.1 Git-Zustand

| Merkmal | Ergebnis |
|---|---|
| Branch | `main` |
| Commits | 0 |
| Gestagte Dateien | 72 |
| Hinzugefügte Zeilen | 32.626 |
| Ungestagte Änderungen | Keine |
| Zusätzliche unversionierte Dateien | Keine |
| Bootstrap-Ausnahme | Grundsätzlich weiterhin anwendbar |

Der abschließende Git-Status und die gestagten Blob-IDs stimmen mit dem zu Beginn geprüften Stand überein.

### 2.2 Identifikation des Arbeitsstands

Da noch kein Commit existiert, dienen die gekürzten Git-Blob-IDs als Referenz.

| Datei | Blob-ID |
|---|---|
| `src/index.ts` | `68e173a72ca0` |
| `src/permissions.ts` | `fe4b58c2387c` |
| `src/shell-policy.ts` | `7f3fc5b8d492` |
| `src/types.ts` | `bcbccb64c5c9` |
| `src/gui/state.ts` | `ab927ab3d2b3` |
| `gui/init.ts` | `0047420bf22f` |
| `tests/review9.test.ts` | `b968795a3c13` |
| `tests/review8.test.ts` | `8211fb8d5d77` |
| `tests/review7.test.ts` | `3ac846f415d7` |
| `tests/server.test.ts` | `c7502a9cf7c1` |
| `tests/permissions.test.ts` | `25c32a6d1510` |
| `tests/gui-plugin.test.ts` | `ed6257e67814` |
| `tests/harness.ts` | `13e1789bffde` |
| `scripts/check-staged-whitespace.mjs` | `ba1745a9453c` |
| `README.md` | `f6c0b0bb975f` |
| `PLAN.md` | `3c053fee08ec` |
| `STATUS.md` | `d81e15f88274` |
| Achtreview-Bericht | `dccb0e15ce3a` |

### 2.3 Unabhängige Verifikation

| Prüfung | Ergebnis |
|---|---|
| `git status --short --branch` | ✅ |
| `git diff --stat` | ✅ Leer |
| `git diff --staged --stat` | ✅ |
| `git diff --staged --raw --abbrev=12` | ✅ |
| `git log -5 --oneline` | Erwartungsgemäß keine Historie |
| `npm run check` | ✅ Zweimal erfolgreich |
| `oxlint src tests gui` | ✅ |
| `tsc --noEmit` | ✅ |
| GUI-Typecheck | ✅ |
| Vitest 5.1.2 | ✅ 192/192 |
| `npm run check:whitespace` | ✅ Zweimal erfolgreich, 72 Textdateien |
| `git diff --staged --check` | ⚠️ Ausführung durch Reviewer-Policy verweigert; laut Auftraggeber sauber |
| Gitleaks-Verzeichnisscan | Laut Auftraggeber ohne Funde |
| Gitleaks-Indexscan | Laut Auftraggeber ohne Funde |
| Desktop-Panel nach Reload | Laut Auftraggeber sichtbar |
| Vollständiger Desktop-Klicktest | ⏳ Ausstehend |
| GitHub-CI | Erst nach Bootstrap-Push möglich |

Letzter unabhängiger Quality-Chain-Lauf:

```text
RUN v5.1.2

Test Files  12 passed (12)
     Tests  192 passed (192)
  Duration  1.45s
```

Ergebnis der ergänzenden Whitespace-Prüfung:

```text
Staged whitespace check passed for 72 text file(s),
including hidden and extensionless files.
```

Gitleaks habe ich auf ausdrücklichen Wunsch nicht ausgeführt. Der Zugriff auf das externe Prüfprotokoll war ebenfalls gesperrt.

Die nachfolgenden Fehlerbefunde beruhen auf der Prüfung der Implementierung, der vorhandenen Tests und ihrer Fehlerpfade. Ich habe keine zusätzlichen Testdateien angelegt. Neu identifizierte Fehlerabläufe sind daher als statisch nachvollzogene Abläufe zu verstehen, soweit keine bestehende Regression sie bereits abbildet.

---

## 3. Abgleich mit dem Achtreview

### 3.1 Kritische Findings K28–K35

| ID | Bewertung | Ergebnis |
|---|---|---|
| K28 | 🔴 Teilweise behoben | Zweite ungeprüfte Delegations-Löschschleife entfernt; fremde Interrupts und weitere Session-Eigentumslücken bestehen. |
| K29 | 🔴 Teilweise behoben | Drei-Zustands-Prüfung vorhanden; Sicherungsverlust bei späteren Vorgängen weiterhin möglich. |
| K30 | 🔴 Teilweise behoben | Geplante und bestätigte externe Schritte vorhanden; mehrere Rücknahme- und Journalisierungsfenster bleiben offen. |
| K31 | 🔴 Teilweise behoben | Team-Snapshots vorhanden; fehlgeschlagene Wiederherstellungspersistierung kann später unbemerkt verworfen werden. |
| K32 | 🔴 Teilweise behoben | Mutationssperren vorhanden; Wiederholungsabgleich und veraltete Snapshots bleiben problematisch. |
| K33 | 🔴 Teilweise behoben | Diff-Pfade und kombinierte Patch-Optionen verbessert; `git show` akzeptiert weiterhin ungeprüfte Objekt-IDs. |
| K34 | ✅ Bestätigt | Vollständige Operationskette und Schutz vor Kürzung während des Saves umgesetzt. |
| K35 | 🔴 Teilweise behoben | Der beanstandete Startup-Recovery-Fall ist abgesichert; weitere Wiederherstellungspfade bleiben ungeschützt. |

### 3.2 Warnungen W66–W73

| ID | Bewertung | Ergebnis |
|---|---|---|
| W66 | 🔴 Offen | Vorhandenes Legacy-Migrationsziel wird weiterhin nur auf Existenz geprüft. |
| W67 | 🟠 Teilweise behoben | Vormerkung vor Prompt und sichtbare Fehler vorhanden; kombinierter Erstausfall kann weiterhin zur verlorenen Zuordnung führen. |
| W68 | 🟠 Teilweise behoben | `.env.*`-Verzeichnisregeln ergänzt, Host-Grenze dokumentiert; tatsächliche Host-Semantik unbestätigt. |
| W69 | ✅ Im geprüften Umfang bestätigt | Aktive Dateischreibvorgänge werden vor Mitgliedschaftsänderungen abgewartet; pausierte Nachrichten werden erneut geprüft. |
| W70 | 🔴 Teilweise behoben | Unmittelbare Persistierung verhindert; unvollständiger Laufzeitdatensatz kann später mitgespeichert werden. |
| W71 | 🟠 Teilweise behoben | Strukturierte Reparatureinträge vorhanden; ein äußerer Fehlerpfad entfernt weiterhin das zugesicherte Staging. |
| W72 | ✅ Bestätigt | `ensureSession` und `run` verwenden bei aktiven Routinen den zentralen Repoint-Pfad. |
| W73 | ✅ Implementierung bestätigt | Getrennte Board-Fehler und gezieltes Entfernen nach erfolgreicher Wiederholung vorhanden. |

### 3.3 Hinweise H29–H32

| ID | Bewertung | Ergebnis |
|---|---|---|
| H29 | 🟡 Weitgehend umgesetzt | Sieben zusätzliche GUI-Tests; einzelne Fehler- und Retry-Assertions fehlen. |
| H30 | 🟡 Weitgehend umgesetzt | Mehrere Review-8-Fixtures verbessert; neue Testnamen versprechen teilweise mehr als geprüft wird. |
| H31 | 🟠 Teilweise umgesetzt | Testzahlen und Review-Status aktualisiert; mehrere technische Garantien weiterhin zu weitgehend. |
| H32 | ✅ Für den aktuellen Index bestätigt | Sämtliche 72 Textdateien erfasst; Fehlerbehandlung des Skripts noch verbessern. |

---

# 4. Kritische Findings

## 🔴 K36 – Fremde Sessions können weiterhin unterbrochen oder gelöscht werden

**Bezug:** K28, K24
**Dateien:** `src/index.ts:537–562, 578–583, 615–635, 1055–1073, 1124–1136, 5462–5501, 6196–6213, 6332–6363`; `tests/review7.test.ts:458–487`

### Befund A: `stopTeam` übernimmt weiterhin abgelehnte Sessions

Beim Laden persistierter Bereinigungen werden deren Session-IDs in `teamDelegations` eingetragen:

```ts
teamDelegations.set(sessionID, {
  teamId,
  memberId,
  runId: "pending-cleanup",
});
```

Auch `writePendingDelegationMarker()` trägt solche IDs erneut ein.

`stopTeam` bildet seine Interrupt-Liste anschließend aus sämtlichen `teamDelegations` des Teams. Die Unterscheidung zwischen aktiver Delegation und ungeprüfter Bereinigung findet dabei nicht statt.

Die Eigentumsprüfung über `retryPendingDelegationCleanups()` erfolgt erst nach dem Interrupt.

Eine Session, deren Löschung beim Start ausdrücklich wegen falscher Metadaten abgelehnt wurde, kann somit weiterhin unterbrochen werden.

Der Kommentar in `src/index.ts:6337–6338` beschreibt einen Schutz, den der tatsächliche Datenfluss nicht gewährleistet.

### Befund B: Direkte Teamchat-Löschung

`src/index.ts:6196–6203` akzeptiert fehlende Team-Metadaten, sofern der Session-Agent dem Lead entspricht oder kein Lead ermittelt werden konnte.

Ein regulärer Agentenchat desselben Leads kann diese Bedingung ebenfalls erfüllen.

Eine zusätzliche Prüfung auf reguläre aktuelle oder frühere Agenten-Sessions fehlt hier.

### Befund C: Indirekte Löschung und Neustart

Bei der Agentenlöschung werden gespeicherte Agenten- und Team-Session-IDs nach Journalisierung unmittelbar entfernt (`5462–5501`).

Beim Neustart akzeptiert `deletionSessionOwnedByTarget()` bei einem Team-Löschjournal sogar vollständig fehlende Team-Metadaten ohne Lead-Abgleich (`1062–1067`).

### Testlücke

Der K24-Test prüft nach `stopTeam` lediglich, dass die fremde Session weiterhin existiert. Das Harness zeichnet unerwünschte Interrupts bereits in `interruptedSessions` auf; diese Liste wird dort nicht ausgewertet.

### Fix

- Aktive Delegationen und persistierte Bereinigungskandidaten getrennt führen.
- Vor jedem nachträglichen Interrupt und jeder Löschung die Session-Zuordnung bestätigen.
- Reguläre aktuelle und frühere Agentenchats sowie fremde Teamchats ausschließen.
- Fehlende Eigentumsinformationen als offenen Reparaturfall behandeln.
- Dieselben Regeln für direkten Aufruf, indirekte Agentenlöschung und Startup-Recovery verwenden.

**Regression:** Abgelehnte Session-IDs dürfen weder in `removedSessions` noch in `interruptedSessions` erscheinen.

---

## 🔴 K37 – Eine weitere Löschung kann offene Dateisicherungen eines anderen Vorgangs entfernen

**Bezug:** K29, K32
**Dateien:** `src/index.ts:707–717, 751–787, 1433–1441, 1456–1464, 1516–1519, 1547–1548, 5223–5226, 6140–6141`

`restoreStagedDeletion()` erhält konfliktbehaftete Einträge korrekt in `intent.entries`.

Der Startup-Pfad `recoverDeletionIntents()` verarbeitet diese Einträge und meldet nicht auflösbare Dateikonflikte.

Der direkte Wiederholungsweg verwendet dagegen `reconcileOpenDeletionIntentsFromDisk()`. Diese Funktion lädt **alle offenen Löschjournale** und übergibt sie direkt an `reconcileDeletionIntents()`.

Eine erneute Wiederherstellung der Dateieinträge fehlt dort.

Wenn die externen Schritte aufgelöst sind, wird `clearDeletionIntent()` aufgerufen. Diese Funktion entfernt das komplette Sicherungsverzeichnis rekursiv.

### Möglicher Ablauf

1. Löschung von Agent A scheitert.
2. Beim Zurückholen einer Datei werden gleichzeitig vorhandene Quelle und Sicherung erkannt.
3. Das Journal bleibt mit dem Konflikteintrag erhalten.
4. Der Benutzer löscht anschließend Agent B.
5. Der globale Wiederholungsabgleich verarbeitet auch das Journal von A.
6. Die externen Schritte von A gelten als erledigt.
7. Die Sicherung von A wird trotz offenem Dateikonflikt entfernt.

Der Benutzer muss hierfür nicht einmal die Löschung von A erneut auslösen.

### Fix

- Einen gemeinsamen Wiederherstellungspfad für Startup und direkte Wiederholung verwenden.
- Bei vorhandenem Ziel sämtliche offenen Dateieinträge zuerst bearbeiten.
- `clearDeletionIntent()` bei ungelösten Rücknahmeeinträgen grundsätzlich verhindern.
- Wiederholungen möglichst auf die betroffene Transaktion begrenzen.
- Konflikte mit beiden Dateiständen dauerhaft erhalten.

**Regression:** Konflikt bei A erzeugen, anschließend B löschen und den vollständigen Inhalt beider Dateistände sowie das Journal von A kontrollieren.

---

## 🔴 K38 – Eine fehlende Datendatei kann durch spätere Neuerstellung zur vermeintlichen Löschbestätigung werden

**Bezug:** K29
**Dateien:** `src/index.ts:838–852, 1422–1431, 1468–1479, 1522–1526, 1666–1679, 2070–2074, 2488–2491, 3681–3713, 5957–5975`; `tests/review9.test.ts:122–205`

Die neue Behandlung eines fehlenden Datenbestands als `unknown` ist korrekt.

Die fehlende Datei wird beim regulären Laden allerdings weiterhin als leere Agenten- beziehungsweise Teamliste akzeptiert.

Die Mutationssperre schützt einzelne IDs. Das Erstellen anderer Agenten oder Teams bleibt möglich.

### Möglicher Ablauf

1. Ein `preparing`-Journal und eine Sicherung für Agent A existieren.
2. `agents.json` fehlt.
3. Beim ersten Neustart wird der Zustand korrekt als unbestimmt markiert.
4. Der Benutzer erstellt Agent B.
5. `persist()` schreibt eine neue, gültige `agents.json`, die ausschließlich B enthält.
6. Beim nächsten Abgleich gilt A als bestätigt abwesend.
7. Journal und letzte Sicherung von A können entfernt werden.

Dass die neue Datei einen anderen Ursprung hat, wird nicht berücksichtigt.

Der entsprechende K29-Test endet nach dem ersten Start und der Prüfung der Reparaturanzeige.

### Fix

- Bei fehlender Datendatei und zugehörigen offenen Löschjournalen die Neuerstellung dieses Datenbestands sperren.
- Eine bestätigte Wiederherstellung oder explizite Reparaturentscheidung verlangen.
- Den unbekannten Ausgangszustand dauerhaft im Journal erhalten.
- Auch indirekte Schreibvorgänge durch andere Recovery-Prozesse berücksichtigen.

**Regression:** Fehlende Datei → Neustart → fremder Neuanlageversuch → erneuter Neustart. Die ursprüngliche Sicherung muss erhalten bleiben.

---

## 🔴 K39 – Lead- und Instruktionsrücknahmen können trotz Fehlern als erledigt gelten

**Bezug:** K30
**Dateien:** `src/index.ts:1141–1177, 5336–5377, 5379–5435, 5453–5459, 5530–5564, 5600–5615`

### A. Fehler beim Startup-Rollback werden unterdrückt

Bei der Wiederherstellung eines Lead-Wechsels werden Fehler beim Zurücksetzen des Titels und der Team-Anweisungen abgefangen:

```ts
await ctx.session.update(...).catch(() => undefined);
```

Auch die Instruktionsrücknahme unterdrückt Fehler.

Anschließend wird der Handoff-Schritt aus dem Journal entfernt.

Eine erfolgreiche Rückgabe des Session-Agenten kann daher eine teilweise fehlgeschlagene Wiederherstellung verdecken.

### B. Journal wird vor abgeschlossener Rücknahme entfernt

Scheitert das Verschieben lokaler Löschziele nach einer erfolgreichen Lead-Übergabe, ruft der Fehlerpfad in `5453–5456` bei erfolgreicher Dateirücknahme zuerst `clearDeletionIntent()` und anschließend `rollbackHandoffs()` auf.

Scheitert die Rückgabe des Leads, kann die dauerhafte Reparaturinformation bereits fehlen.

### C. Instruktionsänderungen ohne Lead-Wechsel

Auch die Entfernung eines gewöhnlichen Teammitglieds verändert die Team-Anweisungen (`5551–5558`).

Diese Änderungen werden lediglich in der lokalen Liste `sessionChanges` geführt. Ein dauerhaft gespeicherter Handoff-Schritt entsteht bei unverändertem Lead nicht.

Ein Absturz kann dadurch alte Teamdefinitionen mit bereits geänderten Host-Anweisungen hinterlassen.

### Fix

- Titel-, Lead- und Instruktionsänderungen vollständig und unabhängig journalisieren.
- Fehler der Rücknahme sichtbar und wiederholbar halten.
- Das Journal erst nach sämtlichen bestätigten Rücknahmen entfernen.
- Auch Änderungen ohne Lead-Wechsel erfassen.
- Vor einer Rücknahme die aktuelle Session-Zuordnung überprüfen.

---

## 🔴 K40 – Fehlgeschlagene Wiederherstellungspersistierung kann beim nächsten Abgleich übergangen werden

**Bezug:** K31
**Dateien:** `src/index.ts:1373–1395, 1485–1519, 1528–1548`; `tests/review9.test.ts:363–423`

`restoreTeamSnapshots()` verändert das globale `teams`-Array unmittelbar.

Schlägt danach `persistTeams()` fehl, bleibt das veränderte Array im Arbeitsspeicher bestehen.

Beim nächsten Abgleich vergleicht die Funktion den Snapshot mit diesem bereits veränderten Laufzeitstand. Weil beide übereinstimmen, meldet sie keine notwendige Änderung mehr.

Die zuvor fehlgeschlagene Persistierung kann dadurch übersprungen und das Journal anschließend entfernt werden.

### Beispiel

- `teams.json` enthält das indirekt entfernte Team nicht mehr.
- Startup-Recovery stellt das Team im Arbeitsspeicher wieder her.
- `persistTeams()` scheitert.
- Eine spätere Löschung startet den Wiederholungsabgleich.
- Der Vergleich meldet keine Änderung.
- Das Journal wird bereinigt, obwohl die Teamdefinition auf der Festplatte weiterhin fehlt.

Das gleiche Grundproblem besteht bei der Bereinigung gelöschter Agenten-Session-Referenzen vor einem fehlgeschlagenen `persist()`.

### Testlücke

Der Test mit der Bezeichnung `restores affected team definitions and both persist orders ...` erzeugt einen einzelnen vorbereiteten Festplattenzustand. Ein mehrfacher Persistenzfehler während der Wiederherstellung wird nicht simuliert.

### Fix

- Wiederhergestellte Daten zunächst in einer separaten Kopie bearbeiten.
- Globale Datensätze erst nach erfolgreicher Persistierung ersetzen.
- Alternativ bei jedem Fehler den ursprünglichen Laufzeitstand vollständig zurücksetzen.
- Offene Persistierungsschritte dauerhaft markieren.
- Vor Journalbereinigung den tatsächlichen Festplattenzustand kontrollieren.

---

## 🔴 K41 – Veraltete Lösch-Snapshots können neuere Datensätze überschreiben

**Bezug:** K32
**Dateien:** `src/index.ts:973–999, 1220–1339, 1373–1395, 1485–1495, 1533–1547, 2012–2049`

Die neuen Mutationssperren verhindern zahlreiche konkurrierende RPC-Änderungen während eines offenen Journals.

Die Wiederherstellung selbst prüft jedoch weiterhin unzureichend, ob ein gespeicherter Snapshot zum aktuellen Datenbestand passt.

Bei einer abweichenden Teamdefinition wird unmittelbar der alte Snapshot eingesetzt:

```ts
if (JSON.stringify(current) !== JSON.stringify(restored)) {
  teams[index] = restored;
  changed = true;
}
```

Damit führt gerade eine Abweichung zur automatischen Überschreibung.

Auch der gespeicherte `agentSnapshot` wird beim Parsen und Anlegen des Journals berücksichtigt, aber nicht als Bedingung vor der Übernahme einer älteren Routine und Session-Konfiguration verwendet.

### Auswirkung

Ein älteres Journal kann beim Einspielen eines Backups, bei zwischenzeitlich reparierten Daten oder bei Änderungen durch eine andere Instanz:

- neuere Teammitgliedschaften zurücksetzen,
- einen inzwischen geänderten Lead ersetzen,
- eine neuere Session-Zuordnung überschreiben,
- eine ältere Routine erneut übernehmen.

### Fix

- Erwarteten Ausgangs- und Zwischenzustand der Transaktion speichern.
- Aktuellen Datensatz vor jeder automatischen Rückschreibung mit diesen Zuständen vergleichen.
- Fremde oder neuere Zustände als Konflikt behandeln.
- Bei unbekanntem Zustand weder eine alte Routine übernehmen noch eine vorhandene Teamdefinition ersetzen.

**Regression:** Offenes altes Löschjournal gemeinsam mit einem abweichenden, neueren gültigen Agenten- beziehungsweise Teamdatensatz laden.

---

## 🔴 K42 – `git show` erlaubt weiterhin inhaltsliefernde Objekt-IDs

**Bezug:** K33
**Dateien:** `src/shell-policy.ts:342–347, 531–546, 579–585, 636–653`; `src/index.ts:4855–4871`; `tests/permissions.test.ts:413–459`; `tests/review7.test.ts:1116–1147`

Die konservative Diff-Auswahl und die Ablehnung kombinierter Patch-Optionen sind verbessert.

Bei `git show` werden Positionsargumente jedoch weiterhin akzeptiert, sofern sie keinen Doppelpunkt enthalten und ein freigegebenes Metadatenflag vorhanden ist.

Eine Git-Objekt-ID erfüllt diese Bedingung unabhängig vom tatsächlichen Objekttyp.

Git kann über `show` Commits, Trees, Tags und Blobs anzeigen. Bei einem Blob wird der Dateiinhalt ausgegeben. Ein Diff-Formatflag garantiert dabei keine reine Metadatenausgabe.

Diese Semantik ist auch in der [offiziellen Git-Dokumentation zu git-show](https://git-scm.com/docs/git-show) beschrieben.

Der Parser überprüft den Objekttyp nicht.

### Auswirkung

Die Restriktion für inhaltsliefernde Git-Ausgaben kann bei direkten Blob-Referenzen oder entsprechenden Tags weiterhin unwirksam sein.

Betroffen sind beide restriktiven Presets.

### Fix

- Für automatisch erlaubte `git show`-Aufrufe Positionsargumente grundsätzlich ausschließen oder ausschließlich nachweislich commitgebundene Formen zulassen.
- Unbekannte Objekttypen mit `ask` beziehungsweise `deny` behandeln.
- Metadatenflags nicht als Nachweis des Git-Objekttyps verwenden.
- Regressionen gegen den tatsächlichen Permission-Hook ergänzen.

Die Dokumentation in `README.md:79–80` und `STATUS.md:57` muss entsprechend angepasst werden.

---

## 🔴 K43 – Weitere Routine-Rücknahmepfade können Automationen mit unbekannter Ersatzsession erzeugen

**Bezug:** K35, W72
**Dateien:** `src/index.ts:2571–2605, 2695–2716, 2742–2762, 3519–3536, 3651–3678, 3912–3928, 3978–3983, 4036–4058, 4180–4206, 4989–5000, 5055–5064`

### Positiv bestätigt

Der neue Startup-Recovery-Pfad journalisiert die tatsächliche Ersatzsession über `beforeCreate`, bevor die Automation erzeugt wird.

Der Test `tests/review9.test.ts:591–686` überprüft den kombinierten Fehler aus Journalaktualisierung und fehlgeschlagener Kompensation einschließlich weiterer Neustarts überzeugend.

### Verbleibender Fehler

`recreateOldRoutineAutomation()` besitzt weiterhin einen optionalen `beforeCreate`-Callback.

Drei weitere Aufrufstellen verwenden ihn nicht:

- `4036` – Rücknahme nach fehlgeschlagener Routine-Anlage;
- `4180` – Rücknahme nach einem späteren Save-Fehler;
- `4989` – Rücknahme eines fehlgeschlagenen Chatwechsels.

Muss innerhalb dieser Funktion eine neue Session angelegt werden, entsteht die zugehörige Automation vor der dauerhaften Speicherung der tatsächlichen Ersatzsession.

Anschließende Journalschreibfehler werden teilweise unterdrückt.

### Zusätzlich

Die regulären Aufrufe von `createRoutineAutomation(record)` in `3978` und `5058` führen intern erneut `ensureSession()` aus.

Wird die zuvor journalisierte Session zwischenzeitlich archiviert, kann die Automation dadurch auf einer anderen Session entstehen, als im letzten dauerhaften Journal festgehalten wurde.

### Auswirkung

Bei einem Absturz oder kombinierten Schreibfehler kann die nächste Recovery die bereits vorhandene Automation anhand der erwarteten Zielsession nicht finden und eine weitere erzeugen.

### Fix

- Vorab-Journalisierung der tatsächlich verwendeten Session für sämtliche Automationsanlagen verbindlich machen.
- Den vorbereiteten Session-Wert explizit an die Automationsanlage übergeben.
- Bei erneuter Session-Ersetzung zuerst das Journal aktualisieren.
- Rücknahme- und Save-Pfade mit denselben Mehrfachfehlern wie den bestehenden K35-Test prüfen.

---

## 🔴 K44 – Unvollständige Agenten können durch einen späteren fremden Save persistiert werden

**Bezug:** W70
**Dateien:** `src/index.ts:1666–1672, 4138–4173, 4310–4359, 5845–5847`; `tests/review9.test.ts:740–788`

Die unmittelbare Persistierung eines unvollständigen Agenten wurde in den beanstandeten Fehlerpfaden entfernt.

Der Laufzeitstand bleibt jedoch problematisch.

Bei fehlgeschlagener Automationsbereinigung und aktiviertem `exposeIncompleteRecord` wird der Datensatz weiterhin in `records` übernommen oder die Routine des bisherigen Datensatzes verändert:

```ts
if (exposeIncompleteRecord) {
  // ...
  records = [...records.filter(...), record];
}
```

Für einen ursprünglichen Persistierungsfehler ist diese Option weiterhin aktiv (`4350`).

Die allgemeine Funktion `persist()` schreibt anschließend bei jedem Aufruf sämtliche Einträge aus `records` in `agents.json`.

### Möglicher Ablauf

1. Neuer Agent A wird mit Routine, Memory und Skills angelegt.
2. Der abschließende Schreibvorgang für `agents.json` scheitert.
3. Die Skill-Dateien werden zurückgenommen.
4. Die neue Automation kann nicht entfernt werden.
5. A verbleibt als unvollständiger Laufzeitdatensatz.
6. Das Memory wird zurückgenommen.
7. Der Benutzer speichert Agent B oder führt einen anderen persistierenden RPC aus.
8. Der vollständige Laufzeitbestand einschließlich A wird geschrieben.

Damit kann ein Datensatz dauerhaft gespeichert werden, dessen lokale Ressourcen fehlen oder einem anderen Stand entsprechen.

### Testlücke

Der neue W70B-Test kontrolliert die Festplattendaten direkt nach dem ersten Fehler. Ein anschließender erfolgreicher Schreibvorgang eines anderen Agenten fehlt.

### Fix

- Unvollständige Reparaturdatensätze getrennt vom regulär persistierbaren `records`-Bestand führen.
- Bei bestehenden Agenten den letzten vollständig bestätigten Zustand erhalten.
- Reparaturinformationen über die separate Reparaturanzeige bereitstellen.
- Erst nach bestätigter Konsistenz aller Ressourcen in den regulären Bestand übernehmen.

**Regression:** W70B mit einem zusätzlichen erfolgreichen Save eines anderen Agenten sowie einem anschließenden Neustart erweitern.

---

# 5. Warnungen

## 🟠 W74 – Legacy-Migrationsziel wird weiterhin ungeprüft akzeptiert

**Bezug:** W66
**Dateien:** `src/index.ts:1866–1874, 1887–1900`; `tests/review8.test.ts:691–733`; `README.md:126`; `STATUS.md:57`

Die angekündigte Korrektur konnte ich im Code nicht bestätigen.

Der vorhandene Zweig lautet weiterhin:

```ts
const alreadyMigrated = await pathExistsLstat(migratedFile);
if (alreadyMigrated) {
  await fs.rm(legacyFile, { force: true });
  return;
}
```

Das existierende Ziel wird vor dem Entfernen der Quelldatei weder gelesen noch fachlich verglichen.

Zudem wird die stabile Transaktions-ID aus einer bereinigten und gekürzten Agenten-ID gebildet. Unterschiedliche Ausgangs-IDs können dadurch denselben Zielnamen erhalten.

**Fix:** Vor Entfernung der Legacy-Datei das Ziel auf sichere Pfade, gültiges Journalformat, Agenten-ID, alte und neue Routine sowie bekannte Automations-IDs prüfen. Bei Abweichung beide Dateien erhalten.

**Tests:** Beschädigtes Ziel, fremder Agent, abweichende Automations-ID, identisches gültiges Ziel und unterbrochene Migration.

---

## 🟠 W75 – Erstmalige Delegationsvormerkung bleibt bei kombiniertem Fehler verlierbar

**Bezug:** W67
**Dateien:** `src/index.ts:565–587, 590–669, 4619–4639, 4732–4739, 5177–5187`

Die Bereinigungsvormerkung wird jetzt vor der Promptausführung gespeichert. Bei einem Fehler wird der Prompt unterbunden. Die neue Reparaturanzeige enthält detailliertere Fehlermeldungen.

Die Session wird jedoch bereits vor dem ersten dauerhaften Eintrag erzeugt.

Scheitern anschließend:

1. die erstmalige Speicherung der Vormerkung,
2. die Session-Entfernung im `finally`-Block,
3. die erneute Speicherung der Bereinigung,

bleibt die Zuordnung ausschließlich im Arbeitsspeicher.

Ein Neustart kann sie verlieren.

Zusätzlich enthält `pendingDelegationCleanups` nun bereits regulär laufende Delegationen. `list()` zeigt sämtliche Einträge als offene Bereinigung an. Dadurch können aktive, fehlerfreie Delegationen zeitweise als Reparaturfälle erscheinen.

**Fix:** Dauerhafte Vorgangskennung vor Session-Anlage erfassen, die tatsächliche Session anschließend zuordnen und zwischen aktivem Vorgang und fehlgeschlagener Bereinigung unterscheiden. Bei fehlender dauerhafter Zuordnung eine Wiederauffindung über bestätigte technische Metadaten vorsehen.

---

## 🟠 W76 – Tatsächliche Secret-Regeln des OpenCode-Hosts bleiben unbestätigt

**Bezug:** W68
**Dateien:** `src/permissions.ts:83–105, 112–176`; `src/index.ts:4855–4871`; `tests/permissions.test.ts:17–47, 385–411`; `README.md:79`

Die zusätzlichen `.env.*`-Verzeichnisregeln nach der Beispieldatei-Ausnahme sind vorhanden.

Die Tests verwenden weiterhin einen selbst implementierten Matcher mit Unterstützung für Zeichenklassen und einem `*`, das über Verzeichnisgrenzen hinweg passt.

Die tatsächliche OpenCode-Auswertung von `read`- und `grep`-Ressourcen wird dadurch nicht verifiziert. Der eigene Permission-Hook verarbeitet ausschließlich `shell`.

Die README enthält inzwischen eine sinnvolle Einschränkung zur Host-Semantik.

**Fix:** Die gemeinsame Matrix gegen die tatsächlich eingesetzte OpenCode-Version prüfen. Neben Groß-/Kleinschreibung insbesondere verschachtelte Verzeichnisse, Beispieldateiausnahmen, absolute Ressourcen und die tatsächliche Ressourcenbildung bei `grep` erfassen.

Bis dahin sollte die Host-Garantie ausdrücklich als unbestätigt gelten.

---

## 🟠 W77 – Äußerer Fehlerpfad löscht das zugesicherte Skill-Staging

**Bezug:** W71
**Dateien:** `src/index.ts:2358–2383, 4316–4344`; `tests/review8.test.ts:949–985`; `tests/review9.test.ts:790–830`

Beim doppelten Fehler aus fehlgeschlagener Skill-Aktivierung und fehlgeschlagener Wiederherstellung des Backups erzeugt `swapSkillDirectory()` einen strukturierten Reparatureintrag.

Die Fehlermeldung verspricht ausdrücklich, dass der neue Stand unter `stageDir` erhalten bleibt.

Da `swapSkillDirectory()` eine Exception auslöst, bleibt `skillSwap` allerdings `null`. Der äußere Fehlerpfad führt anschließend aus:

```ts
} else if (skillStageDir) {
  await fs.rm(skillStageDir, {
    recursive: true,
    force: true,
  }).catch(() => undefined);
}
```

Damit kann das Staging-Verzeichnis, auf das der Reparatureintrag verweist, unmittelbar wieder gelöscht werden.

Der neue W71-Test prüft die andere Variante: eine fehlgeschlagene Rücknahme nach bereits erfolgreichem Swap. Diese Variante ist verbessert.

**Fix:** Die Zuständigkeit für das Staging eindeutig übertragen. Ein für die Reparatur reserviertes Verzeichnis darf der äußere Fehlerpfad nicht entfernen.

**Regression:** Den W63-Test zusätzlich auf vorhandenes Staging, dessen neuen Inhalt und die Gültigkeit beider Reparaturpfade nach einem Neustart prüfen.

---

## 🟠 W78 – Ältere Löschjournale mit Ersatzautomation können ohne Wiederherstellung bereinigt werden

**Bezug:** K30, K32
**Dateien:** `src/index.ts:1001–1021, 1220–1229, 1350–1370, 1516–1519`

Beim Einlesen älterer Journalformen wird aus `replacementAutomationId` und `replacementSnapshot` ein Ersatzobjekt mit `routine: null` erzeugt.

Die neue Wiederherstellungslogik verlangt anschließend eine aktivierte Routine im gespeicherten `oldAutomationSnapshot` oder im Ersatzobjekt.

Ältere Journale besitzen diese zusätzlichen Informationen unter Umständen nicht.

In diesem Fall kann eine vorhandene Ersatzautomation aus der Wiederherstellung herausfallen, obwohl ihre ID und Session bekannt sind. Der Vorgang kann anschließend als erledigt gelten.

**Fix:** Ältere Journalformen explizit migrieren. Bei fehlender Routineinformation den vorhandenen Agentendatensatz und den bestätigten Host-Zustand zur sicheren Zuordnung heranziehen. Bei fehlender Eindeutigkeit das Journal offenhalten.

**Regression:** Tatsächliche Journalstruktur des Achtreview-Stands mit vorhandener Ersatzautomation und abweichender alter Session laden.

---

## 🟠 W79 – Memory-Tool und Agentenlöschung verwenden keine gemeinsame Ressourcensperre

**Bezug:** K32, K34
**Dateien:** `src/index.ts:2299–2310, 4497–4513, 5223–5231, 5439–5452, 5722–5726`

Die Memory-Operationskette des Save-Rollbacks wurde korrekt verbessert.

Ein davon unabhängiger Wettlauf bleibt zwischen Memory-Tool und Agentenlöschung bestehen.

Das Memory-Tool prüft zunächst das Journal und schreibt anschließend unter der dateibezogenen Memory-Sperre. Die Agentenlöschung verwendet Team-Sperren, aber keine gemeinsame Memory-Sperre für die Entfernung der Memory-Datei.

Eine bereits freigegebene Tool-Operation kann dadurch während der Löschung fortgesetzt werden und eine soeben verschobene Memory-Datei erneut erzeugen.

Mögliche Folgen sind verwaiste Dateien, zusätzliche Rücknahmekonflikte oder eine bestätigte Tool-Änderung für einen bereits entfernten Agenten.

**Fix:** Memory-Löschung und Memory-Schreiboperationen über dieselbe Ressourcensperre koordinieren. Die Existenz des Datensatzes und den Journalstatus unmittelbar vor dem tatsächlichen Schreiben erneut prüfen.

---

## 🟠 W80 – Geladene Team-Snapshots werden unzureichend validiert

**Bezug:** K29, K31
**Dateien:** `src/index.ts:810–836, 973–977, 1373–1395, 2012–2018`

Für die reguläre `teams.json` existiert inzwischen eine erweiterte Prüfung der Team- und Mitglieder-IDs.

Die im Löschjournal enthaltenen Team-Snapshots werden dagegen lediglich auf Objektform und eine sichere Team-ID gefiltert.

Anschließend werden sie als vollständige `TeamRecord`-Objekte eingesetzt.

Beschädigte Snapshots können dadurch:

- ungültige oder fehlende Mitgliederlisten enthalten;
- bei `memberIDs.includes()` Laufzeitfehler auslösen;
- ungültige Teamdefinitionen in den regulären Datenbestand übertragen.

**Fix:** Journal-Snapshots mindestens mit der regulären Teamvalidierung prüfen. Zusätzlich die Zuordnung zur Löschtransaktion kontrollieren. Beschädigte Snapshots als sichtbaren Reparaturfall erhalten.

---

# 6. Hinweise

## 🟡 H33 – GUI-Regressionen weitgehend erweitert, einzelne Fehlerantworten fehlen

**Bezug:** H29, W73
**Dateien:** `gui/init.ts:550–594, 750–799`; `tests/gui-plugin.test.ts:735–782, 863–1159`

Die GUI-Testabdeckung hat sich deutlich verbessert.

| GUI-Aktion | Erfolgsfall | Fehlerfall |
|---|---|---|
| Agent bearbeiten und speichern | ✅ | ✅ |
| Bestehenden Chat öffnen | ✅ | ✅ |
| Neuen Chat erzeugen | ✅ | ✅ |
| Board laden | ✅ | ✅ |
| Board speichern | ✅ | ✅ |
| Board erneut laden | ✅ | ✅ |
| Verspäteter Agenten-Save | ✅ | ✅ |
| Verspätete Board-Ladeantwort | ✅ | ✅ |
| Verspäteter Team-Save | ✅ | ✅ |
| Verspäteter Board-Save | ✅ | Noch ergänzen |
| Verwaister Reparaturfall | ✅ | Teilweise |
| Skill-Dialog und Validierung | ✅ | ✅ |
| Import | ✅ | ✅ |
| Export | ✅ | Abbruch geprüft |
| Bestätigungsdialoge | ✅ | ✅ Abbruch |
| Abgelehnte Host-Capabilities | – | ✅ Mock |

Der Test ab Zeile 891 simuliert eine verspätete Board-Ladefehlermeldung und eine verspätete erfolgreiche Board-Speicherantwort. Eine verspätete fehlgeschlagene Board-Speicherantwort fehlt.

Beim Board-Speicherkonflikt ab Zeile 735 werden der erneute RPC-Aufruf und der erfolgreiche Toast geprüft. Eine Assertion zum Verschwinden des vorherigen Konflikttextes fehlt weiterhin.

Die Implementierung in `gui/init.ts:777` entfernt den Board-Fehler nach erfolgreichem Save korrekt.

**Empfehlung:** Diese beiden Assertions ergänzen und einen tatsächlichen Exportfehler des Workspace-Adapters simulieren.

---

## 🟡 H34 – Mehrere Regressionstests decken ihren angekündigten Umfang nur teilweise ab

**Bezug:** H30

### Bestätigte Verbesserungen

Die zuvor beanstandeten Review-8-Tests wurden in mehreren Punkten verbessert:

- `tests/review8.test.ts:172–207` enthält jetzt eine weitere wiederherzustellende Datei.
- `514–545` entfernt Sessions tatsächlich aus dem Host.
- `640–675` ergänzt eine weitere Zeitzonenabweichung.
- `855–890` prüft einen konkreten Tool-Rückgabestatus.
- `893–946` kontrolliert den festgelegten Memory-Zustand nach dem Neustart.

### Verbleibende Lücken

| Datei | Zeilen | Lücke |
|---|---|---|
| `tests/review9.test.ts` | 179–205 | Testname nennt fehlende und ungültige `teams.json`; Fixture enthält ausschließlich eine ungültige Datei. |
| `tests/review9.test.ts` | 209–246 | Fehler wird beim geplanten Session-Schritt ausgelöst; der eigenständige Automations-Journalschritt wird nicht gezielt unterbrochen. |
| `tests/review9.test.ts` | 363–423 | Ein vorbereiteter Persistierungszustand; beide angekündigten Reihenfolgen und mehrfache Wiederherstellungsfehler fehlen. |
| `tests/review9.test.ts` | 559–586 | 105 Appends ausgeführt, aber lediglich erste und letzte Notiz kontrolliert. |
| `tests/review9.test.ts` | 740–788 | Kontrolle endet vor einem weiteren fremden Persistierungsvorgang. |
| `tests/review9.test.ts` | 862–913 | Wartetest verwendet ein festes 20-ms-Zeitfenster; der Schreibende bleibt selbst Lead. |
| `tests/review8.test.ts` | 640–675 | Zwei unterschiedliche explizite Zeitzonen werden verglichen; die umgekehrte Kombination explizite gegen fehlende Zeitzone bleibt offen. |

**Empfehlung:** Für die jeweiligen Fehlerstufen eigenständige, deterministische Regressionen ergänzen und bei den 105 Memory-Appends den vollständigen Inhalt sowie die Reihenfolge prüfen.

---

## 🟡 H35 – Whitespace-Skript überspringt Fehler beim Lesen gestagter Dateien

**Bezug:** H32
**Datei:** `scripts/check-staged-whitespace.mjs:14–27`

Der neue Prüfweg erfasst im aktuellen Lauf sämtliche 72 gestagten Textdateien einschließlich versteckter Dateien und des endungslosen Git-Hooks.

Die Funktion `stagedContent()` wandelt jedoch jeden Fehler beim Lesen eines Git-Blobs in `null` um. Die Hauptschleife überspringt solche Dateien anschließend.

Auch ein Fehler durch die konfigurierte Puffergrenze kann dadurch zu einem erfolgreichen Gesamtergebnis mit unvollständiger Prüfung führen.

**Fix:** Fehler beim Lesen gestagter Dateien mit Dateiname und Exit-Code 1 melden. Binärdateien weiterhin separat erkennen und nachvollziehbar zählen.

Der aktuelle erfolgreiche Lauf mit 72 geprüften Dateien bleibt davon unberührt.

---

## 🟡 H36 – Dokumentierte Schutzgarantien und Umsetzungsstatus korrigieren

**Bezug:** H31
**Dateien:** `README.md:79–80, 126–128`; `PLAN.md:184–198`; `STATUS.md:30, 56–67`; `docs/reviews/README.md:1–9`

### Positiv

- Der Achtreview-Bericht ist gestagt.
- Die Zahl der Review-7-Tests wurde auf 24 korrigiert.
- Die aktuelle Gesamttestzahl von 192 stimmt.
- Die Korrekturen stehen weiterhin unter `[~]`.
- Die Bootstrap-Freigabe wird nicht vorweggenommen.
- Der ausstehende Desktop-Test ist dokumentiert.
- Der ergänzende Whitespace-Prüfweg ist beschrieben.

### Zu korrigieren

1. Der behauptete vollständige Legacy-Zielvergleich ist im Code nicht vorhanden.
2. Sichere direkte Löschwiederholungen sind angesichts K37 nicht gewährleistet.
3. Der vollständige Sicherungserhalt bei unklarer Datengrundlage benötigt eine Einschränkung.
4. Die Aussage zur sicheren Eigentumsprüfung sämtlicher Session-Eingriffe ist zu weitgehend.
5. Die Zusage zur dauerhaften Vermeidung doppelter Automationen gilt bislang nur für bestimmte Recovery-Pfade.
6. Die Git-Policy schließt explizite Objektargumente nicht vollständig aus.
7. Die Aussage zum Erhalt sämtlicher Skill-Staging-Verzeichnisse trifft angesichts W77 nicht zu.
8. Die Behandlung offener Reparaturfälle muss zwischen vollständigen und unvollständigen Laufzeitdatensätzen unterscheiden.

Die Review-Dokumentation sollte die bestätigten Teilkorrekturen und die weiterhin offenen Fälle einzeln ausweisen.

---

# 7. Testbestand und Regressionserhalt

## 7.1 Erhalt der bisherigen 166 Tests

Der neue Gesamtbestand ist zahlenmäßig konsistent:

| Bestandteil | Tests |
|---|---:|
| Bestand des Achtreviews | 166 |
| Neue Review-9-Regressionen | +19 |
| Neue GUI-Regressionen | +7 |
| **Neuntreview gesamt** | **192** |

Die 72 Server-Tests befinden sich im gegenüber dem Achtreview unveränderten Blob `c7502a9cf7c1`.

Die bisherigen Testdateien sind weiterhin vorhanden. Die Review-7- und Review-8-Tests sowie die Permission- und GUI-Tests wurden teilweise angepasst.

Bei der Prüfung habe ich keine üblichen `skip`-, `todo`-, `only`-, `fails`-, `skipIf`-, `runIf`-, `xit`- oder `xdescribe`-Markierungen gefunden.

**Bewertung:** Der zahlenmäßige Erhalt ist bestätigt. Ein vollständiger historischer Vergleich jeder einzelnen früheren Assertion war mangels zugänglicher Git-Historie beziehungsweise freigegebener historischer Blob-Vergleiche nicht möglich.

## 7.2 Neue Review-9-Regressionen

| Themenbereich | Anzahl |
|---|---:|
| K29 – Zielvalidierung | 3 |
| K30/K31 – Externe Schritte und Team-Snapshots | 4 |
| K32 – Mutationssperren | 2 |
| K34 – Memory-Operationskette | 3 |
| K35/W70/W71/W72 – Routine- und Skill-Fehler | 5 |
| W69 – Koordinierte Team-Schreibvorgänge | 2 |
| **Gesamt** | **19** |

Besonders aussagekräftig sind die Tests für:

- externe Memory-Änderungen mit späteren Tool-Operationen;
- mehr als 100 Memory-Operationen;
- fehlgeschlagene Journalaktualisierung und fehlgeschlagene Automationskompensation beim Startup;
- mehrere aufeinanderfolgende Neustarts;
- fehlgeschlagene Skill-Rücknahme nach erfolgreichem Swap;
- pausierte Team-Nachrichten bei Lead-Wechsel.

Für die verbliebenen K28-, W66- und W67-Fehler fehlen weiterhin gezielte kombinierte Regressionen.

---

# 8. Bestätigte technische Verbesserungen

## 8.1 Memory-Rollback – K34

**Dateien:** `src/index.ts:1597–1611, 3808–3870, 4274–4294, 4387–4388`; `tests/review9.test.ts:498–588`

Der neue Code prüft:

- das Vorhandensein der ursprünglichen Save-Operation;
- die Übereinstimmung ihres Vorher- und Nachherzustands;
- sämtliche nachfolgenden Operationsübergänge;
- den tatsächlichen aktuellen Dateiinhalt;
- die rekonstruierbaren Append- und Replace-Operationen.

Bei einer unterbrochenen Kette wird der vorhandene Inhalt erhalten.

Die Kürzung auf 100 Operationen ist während eines aktiven Saves deaktiviert.

**K34 ist für den beanstandeten Save-Rollback bestätigt.**

## 8.2 Team-Schreibkoordination – W69

**Dateien:** `src/index.ts:2162–2255, 6119–6125`; `tests/review9.test.ts:862–955`

Die synchron registrierten laufenden Schreibvorgänge und die erneuten Guards verbessern die Reihenfolge zwischen Board-/Nachrichtenschreiben und Änderungen der Teamzusammensetzung.

Die beiden neuen Parallelitätstests bestehen. Die Abdeckung sollte gemäß H34 noch präzisiert werden.

## 8.3 Routine-Session-Repoint – W72

**Dateien:** `src/index.ts:5138–5149, 5772–5789, 5822–5847`; `tests/review8.test.ts:514–545`; `tests/review9.test.ts:832–858`

Bei einer aktiven Routine verwenden `ensureSession` und `run` jetzt die bereits bestätigte Session oder wechseln über `newChatInternal()`.

Die alte doppelte unabhängige Prüfung in diesen beiden RPC-Pfaden wurde beseitigt.

## 8.4 Board-Fehlerzustände – W73

**Dateien:** `gui/init.ts:158–160, 181–183, 550–594, 750–799`

Board-Fehler werden getrennt geführt. Ein erfolgreicher Lade- oder Speichervorgang entfernt den zugehörigen Fehler. Verspätete Antworten werden über Editor- und Board-Generationen abgegrenzt.

Die Korrektur ist im geprüften GUI-Code nachvollziehbar.

## 8.5 Psychoscript-GUI

Die strukturell bestätigte Migration bleibt erhalten:

- Zero-Build-GUI unter `gui/`;
- vorhandenes Manifest;
- separate GUI-Typprüfung;
- 18 SVG-Icons;
- keine Rückkehr zum früheren `.cjs`-Bundle erforderlich.

Die neuen GUI-Tests ergänzen die bisherige Abdeckung sinnvoll.

---

# 9. Desktop- und Sicherheitsprüfungen

## 9.1 Desktop

Das Erscheinen des Panels nach Reload ist laut Auftraggeber bestätigt.

Weiterhin offen bleibt die vollständige manuelle Prüfung im tatsächlich eingesetzten OpenCode Desktop:

- [ ] Agent erstellen, bearbeiten, speichern und erneut öffnen.
- [ ] Bestehenden Chat öffnen und neuen Chat erzeugen.
- [ ] Team erstellen, Lead wechseln und Mitglieder ändern.
- [ ] Board laden, bearbeiten, Konflikt erzeugen und erneut speichern.
- [ ] Routine erstellen, ändern, pausieren und fortsetzen.
- [ ] Routine nach Chatwechsel und Neustart kontrollieren.
- [ ] Skill erstellen, bearbeiten und entfernen.
- [ ] Import und Export einschließlich abgebrochener Dateiauswahl.
- [ ] Fehler bei verweigerten Host-Capabilities.
- [ ] Löschbestätigungen und sichtbare Reparaturfälle.

Die Mock-Tests ersetzen diese Prüfung nur teilweise.

## 9.2 Gitleaks

Folgende Prüfungen sind laut Auftraggeber erfolgreich:

```bash
gitleaks dir . --redact --config .gitleaks.toml
```

```bash
gitleaks git --pre-commit --staged --redact --config .gitleaks.toml
```

Eine eigene Ausführung erfolgte ausdrücklich nicht.

## 9.3 Whitespace

Der unabhängige Projektcheck ist für alle 72 aktuell gestagten Textdateien erfolgreich.

Das allgemeine `git diff --staged --check` wurde durch meine Berechtigungen abgewiesen. Das vom Hauptagenten gemeldete saubere Ergebnis ist daher als externe Bestätigung festgehalten.

---

# 10. Voraussetzungen für das Zehntreview

## Priorität 1 – Bootstrap-Blocker

- [ ] **K36:** Einheitliche Eigentumsprüfung für Session-Löschungen und Interrupts einschließlich Startup und indirekter Teamlöschung.
- [ ] **K37:** Offene Dateisicherungen bei direkter und fremder Löschwiederholung erhalten.
- [ ] **K38:** Fehlende Datendateien vor unbeabsichtigter Neuerstellung mit anschließendem Sicherungsverlust schützen.
- [ ] **K39:** Lead-, Titel- und Instruktionsrücknahmen vollständig journalisieren und Fehler erhalten.
- [ ] **K40:** Fehlgeschlagene Wiederherstellungspersistierungen zuverlässig wiederholen.
- [ ] **K41:** Neuere Agenten- und Teamdatensätze vor veralteten Lösch-Snapshots schützen.
- [ ] **K42:** Ungeprüfte Git-Objektargumente bei automatisch erlaubten `git show`-Aufrufen ausschließen.
- [ ] **K43:** Tatsächliche Zielsession vor jeder Automationsanlage und Wiederherstellung dauerhaft erfassen.
- [ ] **K44:** Unvollständige Laufzeitdatensätze von sämtlichen späteren regulären Persistierungen ausschließen.

## Priorität 2 – Funktionale Korrekturen

- [ ] W74 – Legacy-Migrationsziel tatsächlich validieren und vergleichen.
- [ ] W75 – Erstmalige Delegationspersistierung bei kombiniertem Fehler absichern.
- [ ] W76 – Tatsächliche Host-Semantik der Secret-Regeln prüfen.
- [ ] W77 – Reparatur-Staging über sämtliche Fehlerpfade erhalten.
- [ ] W78 – Ältere Löschjournale mit Ersatzautomation sicher migrieren.
- [ ] W79 – Memory-Tool und Agentenlöschung synchronisieren.
- [ ] W80 – Team-Snapshots vor ihrer Wiederherstellung vollständig validieren.

## Priorität 3 – Qualität und Dokumentation

- [ ] H33–H36 berücksichtigen.
- [ ] Bestehende 192 Tests erhalten.
- [ ] Regressionen für sämtliche kritischen kombinierten Fehlerabläufe ergänzen.
- [ ] Verspätete fehlgeschlagene Board-Speicherantwort prüfen.
- [ ] Vollständigen manuellen Desktop-Klicktest dokumentieren.
- [ ] `npm run check` erneut erfolgreich durchführen.
- [ ] `npm run check:whitespace` erneut erfolgreich durchführen.
- [ ] Vollständiges `git diff --staged --check` durch den autorisierten Hauptagenten bestätigen.
- [ ] Beide lokalen Gitleaks-Scans durch den zuständigen Hauptagenten wiederholen.
- [ ] README, PLAN und STATUS einschließlich korrekter Schutzgarantien aktualisieren.
- [ ] Neuntreview-Bericht unter `docs/reviews/2026-12-23-neuntreview.md` ablegen.
- [ ] Vollständigen Stand erneut unabhängig prüfen lassen.

---

# 11. Abschließende Entscheidung

**🔴 Nachreview erforderlich. Keine Freigabe für den Bootstrap-Commit.**

Die 192 erfolgreichen Tests und die bestätigten Korrekturen bei Memory, Team-Schreibkoordination, Routine-Repoint und GUI sind wichtige Fortschritte.

Für die verweigerte Freigabe ausschlaggebend sind insbesondere der mögliche Verlust offener Sicherungen durch spätere Löschvorgänge, weiterhin unzureichend geschützte Session-Eingriffe, die ungeprüfte Übernahme älterer Snapshots und die mögliche spätere Persistierung unvollständiger Agenten.

Diese Fehler betreffen bestehende Nutzerdaten und externe OpenCode-Ressourcen. Sie müssen vor dem ersten Commit behoben und durch gezielte Regressionstests abgesichert werden.

**Reviewer-Aktionen:** Keine Repository-Dateien geändert, kein Commit, kein Push und keine eigene Gitleaks-Ausführung.
