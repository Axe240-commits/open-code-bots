# Gestaltung der Oberfläche

Alle Ansichten bestehen aus den Bausteinen in `gui/parts.ts`. Karten, Abschnitte, Hinweise, Seitengerüste und Textfarben stehen nur dort; ein Test in `tests/gui-plugin.test.ts` lehnt eigene in `gui/init.ts` ab. Eigene Maße behalten dort die Kopfzeile, Avatare, Farbpunkte, Emojis und die Anordnung innerhalb einer Karte. Knöpfe, Felder, Plaketten und Dialoge zeichnet OpenCode.

| Baustein | Wofür |
| --- | --- |
| `heading` | Überschrift eines Abschnitts |
| `cardTitle` | Name der Sache, die eine Karte zeigt |
| `para` | Text, der gelesen werden soll |
| `label`, `labeled` | Name eines Felds; `labeled` gibt ihm diesen Namen auch für Screenreader |
| `hint`, `strongHint`, `problem` | Einzelheit, wichtige Einzelheit, Fehler einer Sache |
| `card` | Eine Sache in einer Liste. Mit `name` unterscheiden Screenreader gleichnamige Knöpfe verschiedener Karten; `urgent` für wartende Freigaben |
| `section` | Abschnitt eines Editors |
| `notice` | Hinweis zur ganzen Ansicht: `info`, `next` (nächster Schritt), `warning`, `danger` |
| `quote` | Fremder Text wie ein Befehl, unverändert und auswählbar |
| `loading`, `emptyState` | Laden, noch nichts vorhanden |
| `list`, `page`, `buttons` | Einträge eines Tabs, eigene Ansicht mit festem Kopf und Fuß, zusammengehörige Knöpfe |

## Regeln

- **Lesbar:** Schrift nur in `text-strong`, `text-base` und `status-danger-strong`. Alles andere ist zu blass (Messwerte in `docs/OPENCODE-API.md`).
- **Ein Hauptknopf je Ansicht oder Karte** (`contrast`). Alles Übrige ist `neutral` oder in Karten `ghost-muted`; Löschen und Ablehnen sind `danger`.
- **Zustand nie nur als Farbe:** Plaketten und Meldungen nennen ihn auch als Wort.
- **Tastatur:** Wer eine Ansicht verlässt oder einen Knopf benutzt, der kurz gesperrt wird, landet danach an einer sinnvollen Stelle (`focusReturn`, `continueAt`, `continueAfter`), außer er schreibt inzwischen im Chat oder in einem Feld.
