# Fehlerhilfe

[English](TROUBLESHOOTING.md) · **Deutsch**

Meldungen des Plugins stehen hier so, wie sie in einer deutschen Oberfläche erscheinen; `…` steht für einen Namen oder Grund.

**Vollständig neu starten** kommt unten mehrmals vor. Das Fenster zu schließen genügt nicht, weil der Hintergrunddienst von OpenCode weiterläuft. Beende die App, führe `opencode service stop` aus und öffne die App wieder. Laufende Chats werden dabei unterbrochen.

## Das Plugin erscheint nicht

In der Titelleiste fehlt der Knopf **Agents**.

1. Öffne in OpenCode **Einstellungen → Extensions → Plugins**. Das Plugin muss dort stehen und eingeschaltet sein. Nach einem Update fragt OpenCode eventuell erneut um Erlaubnis.
2. Steht es nicht dort, führe im Terminal `opencode plugin list` aus, zweimal mit einigen Sekunden Abstand: Kurz nach einem Start findet der Befehl nichts. Fehlt das Plugin beide Male, [installiere es erneut](../README.de.md#installation--entwicklung). Nutzt du stattdessen einen Klon, prüfe: `~/.config/opencode/plugins/agent-sidebar` zeigt auf den Ordner dieses Repos, und dort wurde `npm ci` ausgeführt.
3. Starte vollständig neu.
4. Fehlt ein Klon immer noch, trage den vollen Pfad dieser Verknüpfung unter `plugins` in `~/.config/opencode/opencode.jsonc` ein, zum Beispiel `"plugins": ["/Users/du/.config/opencode/plugins/agent-sidebar"]`, und starte noch einmal vollständig neu.

## Die Agenten sind gesperrt

> Ein anderer OpenCode-Prozess verwaltet die Bots bereits. Bitte dort weiterarbeiten oder ihn beenden und es erneut versuchen.

Zwei OpenCode-Server nutzen dieselben Daten, zum Beispiel die App und `opencode serve` in einem Terminal. Beende einen davon und drücke **Erneut laden**.

> Die Bots konnten nicht gestartet werden. Bitte OpenCode vollständig neu starten.

> Die Bots sind in diesem Ordner nicht aktiv. Bitte OpenCode vollständig neu starten.

> … wurde außerhalb dieser OpenCode-Instanz geändert; nichts wurde überschrieben. Bitte OpenCode vollständig neu starten.

Starte vollständig neu. Das Plugin hat nichts überschrieben. Ändere die Datendateien künftig nur, wenn OpenCode nicht läuft.

> … stammt aus einer neueren Version dieses Plugins (Datenversion …, unterstützt bis …). Es wurde nichts verändert. Bitte das Plugin aktualisieren.

Die Daten stammen von einer neueren Version des Plugins, als jetzt installiert ist. Führe `opencode plugin update` aus, bei einem Klon in seinem Ordner `git pull` und `npm ci`, und starte vollständig neu. Hast du einen bestimmten Stand installiert (`#<commit>`), ändert `update` ihn nicht; [füge das Plugin ohne Stand hinzu](../README.de.md#aktualisieren-und-zurückgehen).

> Agent-Daten konnten nicht geladen werden: …

Eine Datendatei ist beschädigt oder nicht lesbar. Die Ansicht bietet an, eine Kopie zu speichern; mach das zuerst. Wie du sie reparierst oder eine Sicherung zurückspielst, steht unter [Datenformat](DATA-FORMAT.md#beschädigte-datei-reparieren).

> Die Routinen konnten nicht geladen werden und werden nicht angezeigt. Eingerichtete laufen eventuell trotzdem weiter. Starte OpenCode nach der Reparatur vollständig neu. …

Betroffen ist nur `routines.json`. Beende OpenCode, führe `opencode service stop` aus, kopiere die Datei an einen sicheren Ort und repariere sie dann; ihr Aufbau steht unter [Datenformat](DATA-FORMAT.md#routinen-routinesjson). Sagt die Meldung, dass eine neuere Version sie geschrieben hat, aktualisiere stattdessen das Plugin. Lösche oder leere die Datei nicht: Das Plugin wüsste sonst nichts mehr von den Routinen, die OpenCode weiter ausführt.

## Ein Reparaturfall ist offen

Das Plugin wurde unterbrochen, während es mehrere Dinge zugleich änderte, und weiß nicht sicher, wie weit es kam. Änderungen an diesem Agenten oder Team sind gesperrt, damit nichts verloren geht oder doppelt entsteht. Starte vollständig neu: Das Plugin prüft dann erneut und klärt den Fall meistens. Bleibt er offen, melde ihn bitte.

## Eine Routine läuft nicht

- **OpenCode läuft nicht, oder der Rechner hat geschlafen.** Routinen laufen nur, solange der Hintergrunddienst läuft.
- **Sie reagiert auf geänderte Dateien, und OpenCode wurde neu gestartet.** Solche Routinen warten, bis etwas das Plugin weckt. Es genügt, die App zu öffnen; ohne App hilft `scripts/always-on.mjs`, siehe [Dauerbetrieb](../README.de.md#dauerbetrieb-und-handy).
- **Sie ist pausiert oder ausgeschaltet.** Kopierte und importierte Routinen starten ausgeschaltet. Eine pausierte Routine wird ausgeschaltet, wenn du sie änderst oder ihr Agent einen neuen Chat bekommt.
- **Ein Tageslimit ist erreicht.** Der Lauf stoppt dann gleich nach dem Beginn; die Zentrale zeigt den Grund. Der Tag endet um Mitternacht.
- **Dateien haben sich zu oft geändert.** Nach zwölf Starts in einer Stunde wartet die Routine. Das schützt vor zwei Agenten, die ständig auf die Dateien des anderen reagieren. Wähle engere Dateimuster, wenn das öfter vorkommt.
- **Der ganze Home-Ordner lässt sich nicht beobachten.** Gib dem Agenten einen eigenen Arbeitsordner.

## Ein Agent tut nicht, was er soll

- **Er darf es nicht.** Prüfe seine Rechte im Editor. Mit „Nur Lesen“ ändert er nichts.
- **Er wartet auf dich.** Offene Freigaben stehen in der Zentrale unter **Braucht dich**.
- **Ein Werkzeug eines MCP-Servers fehlt.** Ohne Auswahl dürfen nur „Autonom“ und „Benutzerdefiniert“ MCP-Server nutzen. Für alle anderen wählst du sie im Editor unter **MCP-Server**. Ob der Server funktioniert, siehst du unter **Integrationen**.
- **Ein Skill fehlt.** Ein Agent kann nur die Skills nutzen, die ihm zugewiesen sind.

## Ein MCP-Server oder Dienst funktioniert nicht

Öffne **Integrationen**; der Grund steht beim Eintrag.

Bei einem **MCP-Server**:

- **Er braucht eine Anmeldung:** Drücke **Anmelden**. Fehlt dieser Knopf, drücke **Erneut versuchen** oder trage die Zugangsdaten in der Konfiguration von OpenCode ein.
- **Er zeigt einen Fehler:** Drücke **Erneut versuchen**. Bleibt der Fehler, prüfe Befehl oder Adresse in der Konfiguration von OpenCode.
- **Er wurde hier eingeschaltet und ist später wieder aus:** Das gilt nur bis zum nächsten Start von OpenCode. Dauerhaft änderst du es in der Konfiguration von OpenCode.

Bei einem **Dienst** drückst du **Neu anmelden**. Lässt sich der Dienst nur mit weiteren Angaben oder einer Umgebungsvariable verbinden, erscheint die Meldung unten, und du musst es in OpenCode selbst tun.

Erreicht der Browser beim Anmelden deinen Rechner nicht, nutze **Code eingeben**, falls es angeboten wird.

> … braucht zum Verbinden weitere Angaben. Bitte mach das in den Einstellungen von OpenCode.

Dieser Dienst verlangt mehr als einen Schlüssel oder eine Anmeldung. Das unterstützt das Plugin noch nicht.

## Benachrichtigungen fehlen

OpenCode zeigt sie nur, wenn sein Fenster nicht im Vordergrund ist. Das Plugin meldet sich außerdem absichtlich sparsam: einmal je Agent oder Team, nicht je Freigabe. Die Zahl in der Titelleiste zeigt offene Freigaben oder neue Fehler.

## Das Handy kommt nicht hinein

- Der Link von `opencode pair` gilt einmal und fünf Minuten lang. Erzeuge einen neuen.
- Das Plugin fehlt: Schalte es ein, wenn OpenCode danach fragt, öffne dann einen Chat und wähle **More... → Agents**.
- Nach einem neuen Passwort muss jedes Gerät neu gekoppelt werden.
- Der Fernzugriff über Tailscale ist beschrieben, aber noch nicht getestet.

## Ein Problem melden

Eröffne ein [Issue](https://github.com/Axe240-commits/open-code-bots/issues) mit der genauen Meldung, dem, was du davor getan hast, deinem Betriebssystem und der Ausgabe von `opencode --version`.

Das Log liegt in `~/.local/share/opencode/log/opencode.log`. Log und Datendateien können Pfade, Aufgaben und andere private Dinge enthalten. Lies, was du daraus kopierst, und lass weg, was niemand sehen soll.
