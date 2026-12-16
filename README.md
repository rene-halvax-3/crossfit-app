# WOD – CrossFit-App Beta (THE 100 Athletics)

Beta-Version **1** – Test durch René (als Coach und Athlet) und Nadine.

App-Adresse: https://rene-halvax-3.github.io/crossfit-app/

Web-App für Handy (iPhone und Android) und PC. Läuft ohne Build-Schritt direkt auf GitHub Pages und nutzt dasselbe Supabase-Projekt wie der Essensplaner (gleiche Konten).

## Was Beta 1 kann
- **Heute:** Einheit des Tages mit Teilen A/B/C/D, Stufe (Beginner / Intermediate / RX), persönliche Gewichte nach Stufe und Geschlecht, Vorschläge innerhalb von Wiederholungs-Spannen (aus den Skills im Profil), Tempo erklärt, „Letztes Mal“ bei Kraftübungen, Übungslexikon zum Antippen, Timer (AMRAP, For Time mit Cap, EMOM, 40/20-Intervalle, Countdown) mit Tönen, Ergebnis eintragen.
- **Woche:** Wochenplan, „Dabei“ eintragen, wer kommt, Balance der letzten 4 Wochen nach Schwerpunkt, Empfehlungen für Einheiten, die Lücken schließen.
- **Ranking:** Ergebnisse je Teil, sortiert (Zeit aufsteigend, Runden/Gewicht absteigend).
- **Profil:** Geschlecht, Stufe, Körpergewicht, PRs (1RM), Skills, Verlauf der Kraftwerte.
- **Coach** (nur René): geladene Pläne, wer kommt, Athleten-Überblick.

## Aufbau
- `index.html`, `css/app.css`, `js/app.js` – die App
- `js/timer.js` – Workout-Timer
- `js/lexikon.js` – Abkürzungen und Tempo-Erklärung
- `js/config.js` – Supabase-Zugang, Coach, Namen
- `plans/index.json` + `plans/<Montag>.json` – Wochenpläne (Claude erstellt sie aus dem PDF des Coaches)
- `supabase/schema.sql` – Tabellen `cf_profiles`, `cf_results`, `cf_attendance` mit Zugriffsregeln

## Neuer Wochenplan
René schickt das PDF an Claude → Claude legt `plans/<Datum des Montags>.json` an und trägt die Datei in `plans/index.json` ein → hochladen → in der App „Neu laden“.

## Einrichtung (einmalig)
1. Supabase (Projekt des Essensplaners) → SQL Editor → New query → `supabase/schema.sql` einfügen → Run.
2. GitHub Pages ist aktiv (Branch `main`, Ordner `/ (root)`).
3. Am Handy die App-Adresse öffnen → „Zum Home-Bildschirm“ → mit den Essensplaner-Zugangsdaten anmelden.

## Plan-Format (Kurzfassung)
Einheit: `id, date, time?, kind (metcon|class), title, focus[], parts[]`.
Teil: `label, type, title, format?, scheme?, tempo?, lift?, pct?, lines[], timer?, score (load|time|rounds|reps|none), scoreLabel?, note?`.
Zeile: `text` plus optional `w` (Gewicht je Stufe `[Mann, Frau]`), `mf` (`[Mann, Frau]` + `unit`), `range` (`[von, bis]`, optional `skill`).
Timer: `amrap{minutes}`, `fortime{cap?}`, `emom{every, rounds, stations?}`, `interval{work, rest, rounds, stations?}`, `countdown{minutes}`.
