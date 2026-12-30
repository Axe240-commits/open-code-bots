# Erste Schritte

[English](GUIDE.md) · **Deutsch**

Du brauchst OpenCode mit einem Modell, das in einem normalen Chat antwortet, und das [installierte Plugin](../README.de.md#installation--entwicklung).

## Dein erster Agent

Ein Agent, der Fragen mit Quellen aus dem Web beantwortet. Deine Dateien ändern kann er nicht.

1. Klicke in der Titelleiste auf **Agents**. Ist kein Chat offen und hast du noch keine Agenten, drücke **Anlegen und Chat öffnen** und mach mit Schritt 4 weiter. Erscheint die Chatauswahl, wähle „Neuen Bot erstellen“, dann **Recherche-Bote** und **Speichern**. Weiter mit Schritt 4.
2. Drücke **Mit „Recherche-Bote“ anfangen**. Hast du schon Agenten, drücke **Neuer Agent** und wähle die Vorlage **Recherche-Bote**.
3. Lass alles, wie es ist, drücke **Speichern** und dann **Chat öffnen**. Bei mehreren Agenten klickst du stattdessen auf das Bild des Agenten.
4. Frag ihn etwas, zum Beispiel: „Welche Node.js-Version ist die aktuelle LTS, und wie lange wird sie unterstützt?“

Der Chat bleibt beim Agenten, du kannst dort also morgen weitermachen. **Neuer Chat** fängt frisch an und behält den alten.

**Was du zuerst ändern kannst:** Unter **Aufgabe / System-Prompt** steht, was der Agent ist und wie er arbeiten soll. Die **Rechte** legen fest, was er ohne Nachfrage darf. **Memory** ist das, was er immer weiß; er kann es selbst ergänzen.

## Weitere Beispiele

### Eine Webseite im Blick behalten

1. **Neuer Agent**, Vorlage **Beobachter**.
2. Ergänze am Ende von **Aufgabe / System-Prompt**, was beobachtet werden soll, zum Beispiel: „Ziel: https://example.com/prices, der Preis des Basistarifs.“
3. Drücke bei der vorbereiteten Routine **Bearbeiten**, schalte **Automatisch ausführen** ein und drücke **Übernehmen**. Sie läuft dann alle 24 Stunden.
4. **Speichern**. Mit dem Blitz auf der Karte probierst du es sofort aus.

Den letzten Stand merkt sich der Agent in seinem Memory. Ist ein Lauf fertig und das Fenster von OpenCode nicht im Vordergrund, bekommst du eine Benachrichtigung; was er gefunden hat, steht in seinem Chat.

### Doku, die dem Code folgt

1. **Neuer Agent**, Vorlage **Doku-Pfleger**. Wähle als **Arbeitsordner** dein Projekt.
2. Drücke bei der vorbereiteten Routine **Bearbeiten**, wähle als **Auslöser** **Wenn sich Dateien ändern** und trage `src` ein. Schalte **Automatisch ausführen** ein und drücke **Übernehmen**.
3. **Speichern**.

Mit den Rechten der Vorlage fragt er, bevor er schreibt. Die Anfrage wartet in der **Zentrale** unter **Braucht dich**. Dort siehst du die Änderung und wählst **Einmal erlauben** oder **Ablehnen**. Lässt sie sich nicht vollständig anzeigen, erlaubst du sie im Chat. Soll er ohne Nachfrage arbeiten, wähle „Autonom“, am besten in einem Ordner mit Versionsverwaltung.

### Ein Team, das baut und prüft

1. Lege aus den Vorlagen **Team-Lead**, **Test-Schreiber** und **Repo-Reviewer** drei Agenten an, alle mit deinem Projekt als **Arbeitsordner**.
2. Öffne den Reiter **Teams** und drücke **Neues Team**. Auf der Startseite kannst du über das Gehirn-Symbol direkt „Neues Team erstellen“ wählen. Hake alle drei an und wähle den Team-Lead als **Team-Lead**.
3. Schreibe als **Teamziel / Standardauftrag** zum Beispiel: „Ergänze fehlende Tests für die wichtigsten Funktionen und lass sie prüfen.“
4. **Speichern**, dann den Blitz auf der Karte des Teams drücken.

Der Lead teilt die Aufgabe auf, vergibt höchstens 8 Teilaufgaben je Lauf und fasst das Ergebnis im Team-Chat zusammen.

Für eine direkte Frage an die Gruppe öffne das Team und schreibe zum Beispiel `@Test-Schreiber Welche Randfälle fehlen?` mit dem gespeicherten Namen. Jedes Mitglied schreibt unter seinem eigenen Namen. Ein Klick auf das Mitglied öffnet seinen Arbeitschat. Im Erwähnungsmodus ohne Lead braucht jede Anfrage ein `@Name`.

Die Sprache von OpenCode gilt auch für die Seitenleiste, neue Vorlagen und erzeugte Anweisungen. Bei deutscher Einstellung ist die Sprache Deutsch, sonst Englisch. Bestehende Aufgaben behalten ihren Wortlaut.

### Kosten im Griff behalten

Öffne einen Agenten oder ein Team, das schon gespeichert ist. Trage unter **Limits** zum Beispiel 5 bei **Läufe pro Tag** und eine Zahl bei **Tokens pro Tag** ein und drücke **Limits speichern**. Am Limit wird der Lauf gestoppt, und die Zentrale zeigt den Grund. Ist ein Tageslimit erreicht, startet der Blitz an diesem Tag nichts mehr. Ein Limit in Dollar wirkt nur bei Modellen, die einen Preis melden.

## Häufige Fragen

**Kostet es etwas?** Das Plugin nicht. Die Modelle deiner Agenten kosten, was sie in OpenCode kosten.

**Arbeiten Agenten, wenn die App zu ist?** Ja, solange der Hintergrunddienst von OpenCode läuft und der Rechner wach ist. Nach einem Neustart warten Routinen, die auf Dateien reagieren, bis etwas das Plugin weckt, zum Beispiel das Öffnen der App. Siehe [Dauerbetrieb](../README.de.md#dauerbetrieb-und-handy).

**Was unterscheidet einen Skill vom Memory?** Einen Skill öffnet der Agent, wenn er zur Aufgabe passt. Das Memory wird bei jedem Lauf geladen. Arbeitsweisen gehören in Skills, Fakten und Vorlieben ins Memory.

**Welche Rechte soll ich wählen?** „Nur Lesen“ für Recherche, „Review“ zum Prüfen von Code, „Ausgewogen“ für Arbeit, bei der du jede Änderung freigeben willst. „Autonom“ ist kein vollständiger Schutz: Shell-Befehle laufen meist ohne Nachfrage.

**Warum sieht mein Agent einen MCP-Server nicht?** Die meisten Rechte sperren sie, bis du sie im Editor unter **MCP-Server** auswählst.

**Können zwei Agenten ein Memory teilen?** Nein, jeder hat sein eigenes. Ein Team teilt sich ein Team-Board.

**Kann ich meine Agenten auf einen anderen Rechner mitnehmen?** Ja, mit **Importieren und exportieren** über der Agentenliste. Siehe [Daten & Datenschutz](../README.de.md#daten--datenschutz).

**Etwas funktioniert nicht.** Siehe [Fehlerhilfe](TROUBLESHOOTING.de.md).
