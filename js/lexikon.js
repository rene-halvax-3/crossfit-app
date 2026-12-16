// Übungslexikon: Abkürzungen und Begriffe aus den Plänen, kurz erklärt.
export const TERMS = [
  ['AMRAP', 'As many rounds/reps as possible: so viele Runden oder Wiederholungen wie möglich in der Zeit.'],
  ['EMOM', 'Every minute on the minute: zu Beginn jeder Minute die Aufgabe, der Rest der Minute ist Pause.'],
  ['For time', 'So schnell wie möglich fertig werden.'],
  ['TC', 'Time Cap: Zeitlimit.'],
  ['RX', 'Wie vorgeschrieben, ohne Skalierung.'],
  ['DB', 'Dumbbell (Kurzhantel).'],
  ['KB', 'Kettlebell.'],
  ['SB', 'Sandbag (Sandsack).'],
  ['T2B', 'Toes-to-Bar: Zehen an die Stange.'],
  ['C2B', 'Chest-to-Bar: Brust an die Stange.'],
  ['HSPU', 'Handstand Push-up (Handstand-Liegestütz).'],
  ['HS', 'Handstand.'],
  ['SU', 'Single Under: einfacher Seilsprung.'],
  ['DU', 'Double Under: Seil zweimal pro Sprung.'],
  ['BMU', 'Bar Muscle-up (an der Stange).'],
  ['RMU', 'Ring Muscle-up (an den Ringen).'],
  ['Sh2OH', 'Shoulder to Overhead: von der Schulter über Kopf – Press, Push Press oder Jerk, frei wählbar.'],
  ['SDHP', 'Sumo Deadlift High Pull: breiter Stand, Gewicht bis unters Kinn ziehen.'],
  ['bf', 'Bar-facing: Burpee quer zur Stange, beidbeinig darüber springen.'],
  ['alt', 'Alternierend: abwechselnd links und rechts.'],
  ['cal', 'Kalorien am Gerät (Rudern, Bike, Ski).'],
  ['Skierg', 'Ski-Ergometer.'],
  ['BikeErg', 'Fahrrad-Ergometer.'],
  ['Airbike', 'Air Bike (Assault Bike).'],
  ['Seal row', 'Rudern in Bauchlage auf einer erhöhten Bank.'],
  ['Devil press', 'Burpee auf zwei Kurzhanteln, dann beide in einem Zug über Kopf schwingen.'],
  ['Pistol', 'Einbeinige Kniebeuge.'],
  ['Goblet', 'Kniebeuge mit dem Gewicht vor der Brust.'],
  ['Wall walk', 'Aus der Bauchlage mit den Füßen die Wand hoch in den Handstand und zurück.'],
  ['Shoulder taps', 'Im Handstand oder Stütz abwechselnd die Schulter antippen.'],
  ['Shuttle run', 'Pendellauf hin und zurück.'],
  ['Complex', 'Mehrere Übungen direkt hintereinander, ohne die Stange abzulegen.'],
  ['hang below knee', 'Start aus dem Hang knapp unter dem Knie.'],
  ['Split jerk', 'Stoßen mit Ausfallschritt.'],
  ['Clean pull', 'Zug wie beim Umsetzen, ohne die Stange zu fangen.'],
  ['Snatch pull', 'Zug wie beim Reißen, ohne die Stange zu fangen.'],
  ['Wall sit', 'Wandsitzen: Rücken an der Wand, Knie etwa 90°.'],
  ['American', 'KB Swing American: Kettlebell bis über den Kopf schwingen.'],
  ['Burpee to target', 'Burpee mit Sprung, oben ein Ziel berühren.'],
  ['Box jump over', 'Auf oder über die Box springen, auf der anderen Seite landen.'],
  ['Strict', 'Ohne Schwung.'],
  ['Kipping', 'Mit Schwung aus der Hüfte.'],
  ['Tempo', 'Tempo z. B. 3-1-X-1: 3 Sek. absenken, 1 Sek. Pause unten, explosiv hoch, 1 Sek. oben halten.']
];

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function findTerms(text) {
  const t = ' ' + (text || '') + ' ';
  return TERMS.filter(([k]) =>
    new RegExp('(^|[^A-Za-z0-9])' + escRe(k) + '(?:s|es)?(?![A-Za-z0-9])', 'i').test(t));
}

// "3_1_X_1" -> verständlicher Text
export function tempoText(tempo) {
  const p = String(tempo || '').split(/[_\-\s]+/).filter(Boolean);
  if (p.length < 4) return '';
  const sek = (v) => (v.toUpperCase() === 'X' ? null : v);
  const out = [];
  out.push(`${p[0]} Sek. absenken`);
  out.push(`${p[1]} Sek. Pause unten`);
  out.push(sek(p[2]) === null ? 'explosiv hoch' : `${p[2]} Sek. hoch`);
  out.push(`${p[3]} Sek. oben`);
  return out.join(' · ');
}
