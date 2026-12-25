# Leistung

Budgets und Messwerte vom 25.12.2026: OpenCode 2.6.7 auf einem Mac mit Apple-Chip, isolierter Host mit eigenen Ordnern. Aufgabe und Memory je Agent rund 4,6 KB.

| Was | Budget | Gemessen |
| --- | --- | --- |
| Start von OpenCode, bis das Plugin antwortet | 5 s mit 50 Agenten | 0,6 s mit 200 Agenten |
| Eine Abfragerunde der Oberfläche (alle 30 s) | 200 ms mit 50 Agenten und 100 Chats | 16 ms, mit 500 Chats 49 ms |
| Speicher bei dauernden Abfragen | wächst nicht immer weiter | flacht ab, siehe unten |
| Oberfläche in Ruhe | fast keine Last | höchstens 0,1 s Rechenzeit in 3 s |
| Lange Listen | Scrollen wird mit der Länge nicht langsamer | mit 50 und 200 Agenten gleich schnell |

`npm run test:host` prüft die ersten beiden Budgets mit 50 Agenten und je zwei Chats. Die übrigen wurden einmal von Hand gemessen.

- **Abfragen:** `list` allein brauchte 8 ms mit 50 und 25 ms mit 200 Agenten. Am stärksten wächst die Suche nach offenen Freigaben: Sie fragt OpenCode in jedem Chat, auch in früheren, und brauchte rund 0,1 ms je Chat. Zwischengespeichert wird dabei absichtlich nichts, damit keine veraltete Freigabe erscheint.
- **Speicher:** Der Prozess von OpenCode belegte mit 20 Agenten vor der ersten Abfrage 515 MB. Nach 1.200 Aufrufen der Sitzungsliste von OpenCode und 2.400 Abfragerunden, so vielen wie in 20 Stunden, waren es 802 MB, bei den letzten drei Messungen gleich viel. Die Agenten hatten dabei keine Chats. Wie viel davon auf das Plugin entfällt, ist nicht getrennt.
- **Datenmenge:** Eine Antwort von `list` hatte mit 10 Agenten 149 KB und mit 200 Agenten 2,8 MB, weil Aufgabe, Memory und eigene Skills darin stehen (hier je Agent ein Skill mit ebenfalls 4,6 KB). Auf dem Rechner selbst spielt das keine Rolle, über eine langsame Verbindung vom Handy schon.
- **Oberfläche:** Gemessen in Chromium ohne Grafikkarte. Beim Scrollen langer Listen waren es rund 40 Bilder pro Sekunde. In der Desktop-App wurde nicht gemessen.
