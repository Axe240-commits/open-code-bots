# Pull Request

## Was & Warum
<!-- 2–4 Sätze: Was ändert sich, warum? Welcher PLAN.md-Punkt? -->

## Wie getestet (Beweis, nicht Behauptung)
<!-- Output von `npm run check` einfügen; bei UI: kurzer Praxis-Test in OpenCode Desktop -->

```
(Output von: npm run check)
```

## Checkliste (Autor füllt aus, Reviewer prüft)

- [ ] Branch vom aktuellen `main`, Scope eingehalten, keine Drive-by-Änderungen
- [ ] `npm run check` lokal grün (Lint, Typecheck inkl. GUI, Tests)
- [ ] Neues Verhalten testabgedeckt (Happy Path + min. 1 Negativ-/Missbrauchsfall)
- [ ] Keine Secrets/Logs/persönlichen Daten im Diff; gitleaks sauber
- [ ] Neue Dependencies begründet; `npm audit --omit=dev --audit-level=high` grün
- [ ] Bestehende Agenten/Teams/Sessions und Datenpfade nicht gebrochen (oder Migration vorhanden)
- [ ] `PLAN.md` / `STATUS.md` / `README.md` aktualisiert, falls nötig
- [ ] GUI-Änderung: `plugin.toml`/Contract-Typecheck (`gui/tsconfig.json`) und Icon-/Manifest-Tests grün; Desktop-Smoke-Test dokumentiert
- [ ] Hindsight nicht doppelt angebunden

## Review (Nicht-Autor, andere Modellfamilie)
- [ ] Reviewer-Bot `bot-repo-reviewer-0sxab` (OpenAI GPT-6.3 Astra high) hat geprüft
- [ ] Bericht unter `docs/reviews/` abgelegt und hier verlinkt
- [ ] Kritische/wichtige Findings behoben oder vom Owner akzeptiert
- [ ] CI-Job `quality` grün

## Bekannte Lücken / offene Punkte (ehrlich!)
<!-- Leer nur, wenn wirklich nichts offen ist. -->
