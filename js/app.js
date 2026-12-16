import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_KEY, COACH, NAMES, BOX } from './config.js';
import { findTerms, tempoText } from './lexikon.js';
import { openTimer, timerLabel } from './timer.js';

export const VERSION = 1;
const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
const $app = document.getElementById('app');

const LEVELS = ['Beginner', 'Intermediate', 'RX'];
const FOCI = ['Weightlifting', 'Strength', 'Skill', 'Capacity', 'Metcon', 'Health'];
const LIFTS = [
  ['back_squat', 'Back Squat'], ['front_squat', 'Front Squat'], ['deadlift', 'Deadlift'],
  ['bench_press', 'Bench Press'], ['strict_press', 'Strict Press'], ['push_press', 'Push Press'],
  ['clean', 'Clean'], ['power_clean', 'Power Clean'], ['clean_and_jerk', 'Clean & Jerk'],
  ['snatch', 'Snatch'], ['power_snatch', 'Power Snatch'], ['strict_pullup', 'Strict Pull-up (Zusatzgewicht)']
];
const SKILLS = [
  ['strict_pullup', 'Strict Pull-ups'], ['c2b', 'Chest-to-Bar'], ['t2b', 'Toes-to-Bar'],
  ['hspu_strict', 'Strict HSPU'], ['hspu', 'HSPU (any style)'], ['wall_walk', 'Wall Walks'],
  ['hs_walk', 'Handstand Walk (m)'], ['bmu', 'Bar Muscle-ups'], ['rmu', 'Ring Muscle-ups'],
  ['du', 'Double Unders'], ['pistol', 'Pistols je Seite']
];
const LIFT_NAME = Object.fromEntries(LIFTS);

const S = {
  user: null, me: null, profiles: {}, sessions: [], plans: [], results: [], att: [],
  tab: 'heute', date: null, week: null, level: null, err: '', info: '', loginMode: 'login', dbMissing: false
};

// ---------- Hilfen ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const todayISO = () => iso(new Date());
const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); };
const weekStart = (s) => { const d = parseISO(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const WDL = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MON = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const fmtShort = (s) => { const d = parseISO(s); return `${WD[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}.`; };
const fmtLong = (s) => { const d = parseISO(s); return `${WDL[d.getDay()]}, ${d.getDate()}. ${MON[d.getMonth()]}`; };
const num = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const fmtNum = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
const mmss = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
const nameOf = (p) => NAMES[p] || p;
const initials = (p) => nameOf(p).slice(0, 1).toUpperCase();

function defaultProfile(person) {
  return { sex: person === 'nadine' ? 'f' : 'm', level: 'Intermediate', bw: null, prs: {}, skills: {} };
}
const prof = (p = S.me) => ({ ...defaultProfile(p), ...(S.profiles[p] || {}) });
const myLevel = () => S.level || prof().level || 'Intermediate';
const isCoach = () => S.me === COACH;

const icon = {
  heute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/></svg>',
  woche: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
  ranking: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 21V11M12 21V4M18 21v-7"/></svg>',
  profil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/></svg>',
  coach: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z"/></svg>',
  reload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/></svg>'
};

// ---------- Daten ----------
async function loadPlans() {
  const idx = await fetch('plans/index.json', { cache: 'no-store' }).then((r) => r.json());
  const sessions = [];
  S.plans = [];
  for (const f of idx.plans || []) {
    try {
      const p = await fetch('plans/' + f.file, { cache: 'no-store' }).then((r) => r.json());
      S.plans.push({ file: f.file, cycle: p.cycle, weekNo: p.weekNo, from: p.from, to: p.to, sessions: p.sessions.length });
      for (const s of p.sessions) sessions.push({ ...s, cycle: p.cycle, weekNo: p.weekNo });
    } catch (e) { console.warn('Plan nicht lesbar', f.file, e); }
  }
  sessions.sort((a, b) => (a.date + (a.time || '99:99')).localeCompare(b.date + (b.time || '99:99')));
  S.sessions = sessions;
}

async function loadData() {
  const since = addDays(todayISO(), -180);
  const [p, r, a] = await Promise.all([
    sb.from('cf_profiles').select('*'),
    sb.from('cf_results').select('*').gte('date', since),
    sb.from('cf_attendance').select('*')
  ]);
  const err = p.error || r.error || a.error;
  if (err) {
    S.dbMissing = /cf_|relation|does not exist|schema cache/i.test(err.message || '');
    throw err;
  }
  S.dbMissing = false;
  S.profiles = Object.fromEntries(p.data.map((x) => [x.person, x.data]));
  S.results = r.data;
  S.att = a.data;
}

async function loadAll() {
  await loadPlans();
  try { await loadData(); S.err = ''; } catch (e) { S.err = S.dbMissing ? '' : 'Daten konnten nicht geladen werden: ' + (e.message || e); }
  if (!S.date) S.date = defaultDate();
  if (!S.week) S.week = weekStart(S.date);
}

const sessionDates = () => [...new Set(S.sessions.map((s) => s.date))];
function defaultDate() {
  const t = todayISO();
  const ds = sessionDates();
  return ds.find((d) => d >= t) || ds[ds.length - 1] || t;
}
const sessionsOn = (d) => S.sessions.filter((s) => s.date === d);
const sessionById = (id) => S.sessions.find((s) => s.id === id);
const going = (sid, person = S.me) => S.att.some((a) => a.session_id === sid && a.person === person);
const goers = (sid) => S.att.filter((a) => a.session_id === sid).map((a) => a.person);
const resultOf = (sid, part, person = S.me) => S.results.find((r) => r.session_id === sid && r.part === part && r.person === person);

function lastResult(lift, beforeDate) {
  if (!lift) return null;
  return S.results
    .filter((r) => r.person === S.me && r.lift === lift && r.date < beforeDate)
    .sort((a, b) => b.date.localeCompare(a.date))[0] || null;
}

// ---------- Darstellung ----------
function render() {
  if (!S.user) return renderLogin();
  if (!S.me) {
    $app.innerHTML = `<div class="page"><h1>Kein Zugang</h1><p class="muted">Die E-Mail-Adresse ${esc(S.user.email)} ist für die Beta nicht freigeschaltet.</p><button class="btn" data-act="logout">Abmelden</button></div>`;
    return;
  }
  const tabs = [['heute', 'Heute'], ['woche', 'Woche'], ['ranking', 'Ranking'], ['profil', 'Profil']];
  if (isCoach()) tabs.push(['coach', 'Coach']);
  const body = S.dbMissing ? viewDbMissing()
    : S.tab === 'woche' ? viewWoche()
    : S.tab === 'ranking' ? viewRanking()
    : S.tab === 'profil' ? viewProfil()
    : S.tab === 'coach' && isCoach() ? viewCoach()
    : viewHeute();
  const y = window.scrollY;
  $app.innerHTML = `
    <main class="page">${S.err ? `<div class="alert">${esc(S.err)}</div>` : ''}${S.info ? `<div class="info">${esc(S.info)}</div>` : ''}${body}</main>
    <nav class="nav" style="grid-template-columns:repeat(${tabs.length},1fr)" aria-label="Hauptnavigation">
      ${tabs.map(([k, l]) => `<button class="${S.tab === k ? 'on' : ''}" data-act="tab" data-tab="${k}">${icon[k]}<span>${l}</span></button>`).join('')}
    </nav>`;
  window.scrollTo(0, y);
}

function renderLogin() {
  const reg = S.loginMode === 'register';
  $app.innerHTML = `
    <main class="page login">
      <div class="brand">WOD</div>
      <h1>${reg ? 'Konto anlegen' : 'Anmelden'}</h1>
      <p class="muted">Beta für ${esc(BOX)}. Gleiche Zugangsdaten wie beim Essensplaner.</p>
      ${S.err ? `<div class="alert">${esc(S.err)}</div>` : ''}
      <form id="login" class="stack">
        <label>E-Mail<input type="email" name="email" autocomplete="username" required></label>
        <label>Passwort<input type="password" name="pw" autocomplete="${reg ? 'new-password' : 'current-password'}" required minlength="6"></label>
        <button class="btn primary big" type="submit">${reg ? 'Konto anlegen' : 'Anmelden'}</button>
      </form>
      <button class="link" data-act="loginmode">${reg ? 'Ich habe schon ein Konto' : 'Noch kein Konto? Hier anlegen'}</button>
    </main>`;
}

function header(title, sub, extra = '') {
  return `<header class="head"><div><div class="sub">${sub}</div><h1>${title}</h1></div>
    <div class="head-r">${extra}<button class="iconbtn" data-act="reload" aria-label="Neu laden">${icon.reload}</button></div></header>`;
}

function levelSwitch() {
  const l = myLevel();
  return `<div class="seg" role="group" aria-label="Leistungsstufe">${LEVELS.map((x) =>
    `<button class="${x === l ? 'on' : ''}" data-act="level" data-level="${x}">${x}</button>`).join('')}</div>`;
}

function dayChips(selected) {
  const ws = weekStart(selected);
  const days = sessionDates().filter((d) => weekStart(d) === ws);
  const t = todayISO();
  return `<div class="chips">
    <button class="chip" data-act="shiftday" data-dir="-1" aria-label="Vorherige Einheit">‹</button>
    ${days.map((d) => `<button class="chip ${d === selected ? 'on' : ''} ${d === t ? 'today' : ''}" data-act="day" data-date="${d}">${fmtShort(d)}</button>`).join('')}
    <button class="chip" data-act="shiftday" data-dir="1" aria-label="Nächste Einheit">›</button>
  </div>`;
}

function viewHeute() {
  if (!S.sessions.length) return header('Heute', esc(BOX)) + `<div class="card"><p>Noch kein Plan geladen.</p></div>`;
  const list = sessionsOn(S.date);
  const s0 = list[0];
  return header(esc(s0 ? s0.title : 'Kein Training'), `${fmtLong(S.date)} · ${esc(BOX)}`) +
    dayChips(S.date) + levelSwitch() +
    (list.length ? list.map(viewSession).join('') : `<div class="card"><p class="muted">An diesem Tag ist keine Einheit geplant.</p></div>`);
}

function viewSession(s) {
  const g = going(s.id);
  const who = goers(s.id);
  return `<section class="sess">
    <div class="sess-h">
      <div><div class="sub">${s.time ? esc(s.time) + ' · ' : ''}${s.kind === 'metcon' ? 'Metcon-Kurs' : 'Einheit'}${s.weekNo ? ` · Zyklus ${esc(s.cycle || '')} Woche ${s.weekNo}` : ''}</div>
      <h2>${esc(s.title)}</h2>
      <div class="tags">${(s.focus || []).map((f) => `<span class="tag">${esc(f)}</span>`).join('')}</div></div>
      <button class="btn small ${g ? 'on' : ''}" data-act="att" data-s="${esc(s.id)}">${g ? 'Dabei ✓' : 'Dabei?'}</button>
    </div>
    ${who.length ? `<div class="who">${who.map((p) => `<span class="av" title="${esc(nameOf(p))}">${esc(initials(p))}</span>`).join('')}<span class="muted">${who.map(nameOf).join(', ')} ${who.length === 1 ? 'ist' : 'sind'} dabei</span></div>` : ''}
    ${s.note ? `<p class="muted small">${esc(s.note)}</p>` : ''}
    ${s.parts.map((p) => viewPart(s, p)).join('')}
  </section>`;
}

function weightFor(w, lvl, sex) {
  const t = w[lvl] || w.Intermediate || Object.values(w)[0];
  if (!t) return null;
  return Array.isArray(t) ? (sex === 'f' ? t[1] : t[0]) : t;
}

function suggest(l, lvl, p) {
  const [a, b] = l.range;
  let v = lvl === 'Beginner' ? a : lvl === 'RX' ? b : Math.round((a + b) / 2);
  const sk = l.skill && num(p.skills?.[l.skill]);
  if (sk) v = Math.max(a, Math.min(b, Math.round(sk * 0.6)));
  return v;
}

function viewLine(l, lvl, p) {
  let hint = '';
  if (l.w) { const kg = weightFor(l.w, lvl, p.sex); if (kg != null) hint = `${fmtNum(kg)} kg`; }
  else if (l.mf) hint = `${p.sex === 'f' ? l.mf[1] : l.mf[0]}${l.unit ? ' ' + esc(l.unit) : ''}`;
  else if (l.range) hint = `Vorschlag: ${suggest(l, lvl, p)}`;
  return `<div class="line"><span>${esc(l.text)}</span>${hint ? `<span class="hint">${hint}</span>` : ''}</div>`;
}

const TYPE_LABEL = { skill: 'Skill', strength: 'Strength', weightlifting: 'Weightlifting', workout: 'Workout', metcon: 'Metcon', capacity: 'Capacity' };

function viewPart(s, part) {
  const p = prof();
  const lvl = myLevel();
  const terms = findTerms([part.title, part.scheme, ...(part.lines || []).map((l) => l.text)].join(' '));
  let extra = '';
  if (part.tempo) {
    extra += `<div class="tempo"><b>Tempo ${esc(part.tempo.replace(/_/g, '-'))}</b><span>${esc(tempoText(part.tempo))}</span></div>`;
  }
  if (part.pct && part.lift) {
    const pr = num(p.prs?.[part.lift]);
    extra += pr
      ? `<div class="big"><span class="muted">Dein Gewicht (${part.pct} % von ${fmtNum(pr)} kg)</span><b>${fmtNum(Math.round(pr * part.pct / 100 / 2.5) * 2.5)} kg</b></div>`
      : `<div class="muted small">Trag im Profil dein 1RM für ${esc(LIFT_NAME[part.lift] || part.lift)} ein, dann steht hier dein Gewicht.</div>`;
  }
  if (part.lift && (part.score === 'load')) {
    const last = lastResult(part.lift, s.date);
    if (last) extra += `<div class="last">Letztes Mal (${fmtShort(last.date)}): <b>${esc(last.data.display)}</b></div>`;
  }
  return `<div class="part">
    <div class="part-h"><span class="lbl">${esc(part.label)} · ${esc(TYPE_LABEL[part.type] || part.type || '')}</span>${part.format ? `<span class="fmt">${esc(part.format)}</span>` : ''}</div>
    <div class="part-t">${esc(part.title)}</div>
    ${part.scheme ? `<div class="scheme">${esc(part.scheme)}</div>` : ''}
    ${(part.lines || []).map((l) => viewLine(l, lvl, p)).join('')}
    ${part.note ? `<p class="muted small">${esc(part.note)}</p>` : ''}
    ${extra}
    ${terms.length ? `<div class="terms">${terms.map(([k, v]) => `<details><summary>${esc(k)}</summary><span>${esc(v)}</span></details>`).join('')}</div>` : ''}
    ${part.timer ? `<button class="btn ghost" data-act="timer" data-s="${esc(s.id)}" data-p="${esc(part.label)}">Timer starten · ${esc(timerLabel(part.timer))}</button>` : ''}
    ${viewResultForm(s, part)}
  </div>`;
}

const SCORE_LABEL = { load: 'Gewicht', time: 'Zeit', rounds: 'Runden', reps: 'Wiederholungen' };

function viewResultForm(s, part) {
  if (!part.score || part.score === 'none') return '';
  const r = resultOf(s.id, part.label);
  const d = r ? r.data : {};
  const pre = S.prefill?.[s.id + '|' + part.label] || {};
  let fields = '';
  if (part.score === 'load') fields = `<label class="f">${esc(part.scoreLabel || 'Gewicht (kg)')}<input name="kg" inputmode="decimal" value="${esc(d.kg ?? '')}"></label>`;
  if (part.score === 'time') fields = `<label class="f">Zeit (mm:ss)<input name="time" inputmode="numeric" placeholder="z. B. 7:45" value="${esc(pre.time != null ? mmss(pre.time) : d.time != null ? mmss(d.time) : '')}"></label>
    <label class="chk"><input type="checkbox" name="capped" ${d.capped || pre.capped ? 'checked' : ''}> Time Cap erreicht</label>`;
  if (part.score === 'rounds') fields = `<label class="f">Runden<input name="r" inputmode="numeric" value="${esc(pre.rounds ?? d.r ?? '')}"></label><label class="f">+ Wdh.<input name="x" inputmode="numeric" value="${esc(d.x ?? '')}"></label>`;
  if (part.score === 'reps') fields = `<label class="f">Wiederholungen<input name="n" inputmode="numeric" value="${esc(d.n ?? '')}"></label>`;
  return `<div class="res" data-s="${esc(s.id)}" data-p="${esc(part.label)}">
    <div class="res-h">Dein Ergebnis${r ? ` <span class="ok">gespeichert: ${esc(d.display)} (${esc(d.level || '')})</span>` : ''}</div>
    <div class="res-f">${fields}</div>
    <label class="f wide">Notiz<input name="note" value="${esc(d.note ?? '')}" placeholder="optional, z. B. Skalierung"></label>
    <button class="btn primary" data-act="save" data-s="${esc(s.id)}" data-p="${esc(part.label)}">${r ? 'Ändern' : 'Speichern'}</button>
  </div>`;
}

function parseTime(v) {
  v = String(v || '').trim();
  if (!v) return null;
  if (v.includes(':')) { const [m, s] = v.split(':').map((x) => parseInt(x, 10)); return (m || 0) * 60 + (s || 0); }
  const n = num(v); return n == null ? null : Math.round(n * 60);
}

// ---------- Woche ----------
function attendedIds(person = S.me) {
  return new Set([
    ...S.att.filter((a) => a.person === person).map((a) => a.session_id),
    ...S.results.filter((r) => r.person === person).map((r) => r.session_id)
  ]);
}

function balance(person = S.me, days = 28) {
  const t = todayISO(), from = addDays(t, -days);
  const ids = attendedIds(person);
  const counts = Object.fromEntries(FOCI.map((f) => [f, 0]));
  let n = 0;
  for (const s of S.sessions) {
    if (s.date < from || s.date > t || !ids.has(s.id)) continue;
    n++;
    for (const f of s.focus || []) if (f in counts) counts[f]++;
  }
  return { counts, n };
}

function weakFoci() {
  const { counts, n } = balance();
  if (!n) return [];
  const present = new Set(S.sessions.filter((s) => weekStart(s.date) === S.week).flatMap((s) => s.focus || []));
  return FOCI.filter((f) => present.has(f) && f !== 'Health').sort((a, b) => counts[a] - counts[b]).slice(0, 2);
}

function viewWoche() {
  const ws = S.week;
  const days = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  const weekSessions = S.sessions.filter((s) => weekStart(s.date) === ws);
  const plan = weekSessions[0];
  const { counts, n } = balance();
  const max = Math.max(1, ...Object.values(counts));
  const weak = weakFoci();
  const t = todayISO();
  const mine = weekSessions.filter((s) => going(s.id)).length;
  const balanceHtml = n
    ? `${FOCI.map((f) => `<div class="bar"><span>${f}</span><div><i style="width:${Math.round(counts[f] / max * 100)}%" class="${weak.includes(f) ? 'weak' : ''}"></i></div><b>${counts[f]}</b></div>`).join('')}
       ${weak.length ? `<p class="small blue">Zu wenig zuletzt: ${weak.join(' und ')}</p>` : ''}`
    : `<p class="muted small">Noch keine Daten. Trag dich bei Einheiten mit „Dabei“ ein oder speichere Ergebnisse, dann siehst du hier deine Schwerpunkte.</p>`;
  return header(`Woche ${plan?.weekNo ? plan.weekNo : ''}`.trim(), `${fmtShort(ws)} – ${fmtShort(addDays(ws, 6))}${plan?.cycle ? ' · Zyklus ' + esc(plan.cycle) : ''}`) +
    `<div class="chips"><button class="chip" data-act="week" data-dir="-7">‹ Vorwoche</button><button class="chip" data-act="week" data-dir="0">Diese Woche</button><button class="chip" data-act="week" data-dir="7">Nächste ›</button></div>
    <section class="card"><div class="cap">Deine Balance · letzte 4 Wochen · ${n} Einheiten</div>${balanceHtml}</section>
    <div class="row-h"><span class="cap">Diese Woche einteilen</span><span class="muted small">${mine} eingeplant</span></div>
    ${weekSessions.length ? days.map((d) => sessionsOn(d).map((s) => {
      const g = going(s.id);
      const rec = s.date >= t && (s.focus || []).some((f) => weak.includes(f));
      return `<div class="wrow ${rec ? 'rec' : ''}">
        <button class="wday" data-act="open" data-date="${s.date}"><b>${WD[parseISO(s.date).getDay()]}</b><span>${parseISO(s.date).getDate()}.${parseISO(s.date).getMonth() + 1}.</span></button>
        <div class="wmid" data-act="open" data-date="${s.date}">
          <div class="wt">${s.time ? esc(s.time) + ' · ' : ''}${esc(s.title)}</div>
          <div class="tags">${(s.focus || []).map((f) => `<span class="tag">${esc(f)}</span>`).join('')}</div>
          ${rec ? '<div class="small green">Empfohlen für deine Balance</div>' : ''}
          ${goers(s.id).length ? `<div class="small muted">${goers(s.id).map(nameOf).join(', ')}</div>` : ''}
        </div>
        <button class="btn small ${g ? 'on' : ''}" data-act="att" data-s="${esc(s.id)}">${g ? 'Dabei ✓' : 'Dabei?'}</button>
      </div>`;
    }).join('')).join('') : `<div class="card"><p class="muted">Für diese Woche ist noch kein Plan da.</p></div>`}`;
}

// ---------- Ranking ----------
function sortResults(kind, rs) {
  const v = (r) => r.data.value ?? 0;
  return rs.sort((a, b) => {
    if (kind === 'time') {
      const ca = a.data.capped ? 1 : 0, cb = b.data.capped ? 1 : 0;
      return ca - cb || v(a) - v(b);
    }
    return v(b) - v(a);
  });
}

function viewRanking() {
  const list = sessionsOn(S.date);
  const blocks = list.flatMap((s) => s.parts.filter((p) => p.score && p.score !== 'none').map((p) => {
    const rs = sortResults(p.score, S.results.filter((r) => r.session_id === s.id && r.part === p.label));
    return `<section class="card">
      <div class="cap">${esc(s.time ? s.time + ' · ' : '')}${esc(p.label)} · ${esc(p.title)}</div>
      ${rs.length ? rs.map((r, i) => `<div class="rank ${r.person === S.me ? 'me' : ''}"><span class="pos">${i + 1}</span><span class="nm">${esc(nameOf(r.person))} <small>${esc(r.data.level || '')}</small></span><b>${esc(r.data.display)}</b></div>`).join('')
        : '<p class="muted small">Noch keine Ergebnisse.</p>'}
    </section>`;
  }));
  return header('Ranking', fmtLong(S.date)) + dayChips(S.date) +
    (blocks.length ? blocks.join('') : `<div class="card"><p class="muted">An diesem Tag gibt es nichts zu werten.</p></div>`);
}

// ---------- Profil ----------
function viewProfil() {
  const p = prof();
  const hist = LIFTS.map(([k, name]) => {
    const rs = S.results.filter((r) => r.person === S.me && r.lift === k).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
    return rs.length ? `<div class="hist"><b>${esc(name)}</b><span>${rs.map((r) => `${fmtShort(r.date)} ${esc(r.data.display)}`).join(' · ')}</span></div>` : '';
  }).join('');
  const { n } = balance(S.me, 28);
  return header(esc(nameOf(S.me)), `${esc(BOX)} · ${esc(p.level)}${isCoach() ? ' · Coach' : ''}`) +
    `<form id="profile" class="stack">
      <section class="card stack">
        <div class="cap">Grunddaten</div>
        <div class="grid2">
          <label>Geschlecht (für Gewichte)<select name="sex"><option value="m" ${p.sex === 'm' ? 'selected' : ''}>Mann</option><option value="f" ${p.sex === 'f' ? 'selected' : ''}>Frau</option></select></label>
          <label>Stufe<select name="level">${LEVELS.map((l) => `<option ${p.level === l ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        </div>
        <label>Körpergewicht (kg, optional, nur für faire Challenges)<input name="bw" inputmode="decimal" value="${esc(p.bw ?? '')}"></label>
        <p class="muted small">${n} Einheiten in den letzten 4 Wochen</p>
      </section>
      <section class="card stack">
        <div class="cap">PRs (1RM in kg)</div>
        <div class="grid2">${LIFTS.map(([k, name]) => `<label>${esc(name)}<input name="pr_${k}" inputmode="decimal" value="${esc(p.prs?.[k] ?? '')}"></label>`).join('')}</div>
      </section>
      <section class="card stack">
        <div class="cap">Skills (max. am Stück)</div>
        <div class="grid2">${SKILLS.map(([k, name]) => `<label>${esc(name)}<input name="sk_${k}" inputmode="numeric" value="${esc(p.skills?.[k] ?? '')}"></label>`).join('')}</div>
        <p class="muted small">Daraus schlägt die App dir Wiederholungen innerhalb der Spanne vom Coach vor.</p>
      </section>
      <button class="btn primary big" type="submit">Profil speichern</button>
    </form>
    ${hist ? `<section class="card"><div class="cap">Deine Kraftwerte</div>${hist}</section>` : ''}
    <div class="foot"><button class="btn ghost" data-act="logout">Abmelden</button><span class="muted small">Beta-Version ${VERSION}</span></div>`;
}

// ---------- Coach ----------
function viewCoach() {
  const t = todayISO();
  const upcoming = S.sessions.filter((s) => s.date >= t).slice(0, 8);
  const athletes = Object.keys(NAMES);
  return header('Coach', esc(BOX)) +
    `<section class="card">
      <div class="cap">Neuer Wochenplan</div>
      <p class="small">Schick das PDF vom Coach an Claude. Claude wandelt es um und lädt es hoch, danach erscheint die Woche hier und bei allen unter „Heute“ und „Woche“.</p>
    </section>
    <section class="card"><div class="cap">Geladene Pläne</div>
      ${S.plans.map((p) => `<div class="hist"><b>${esc(p.cycle || 'Plan')} · Woche ${esc(p.weekNo ?? '')}</b><span>${p.from ? fmtShort(p.from) + ' – ' + fmtShort(p.to) : ''} · ${p.sessions} Einheiten</span></div>`).join('') || '<p class="muted small">Keine.</p>'}
    </section>
    <section class="card"><div class="cap">Wer kommt</div>
      ${upcoming.map((s) => `<div class="hist"><b>${fmtShort(s.date)}${s.time ? ' ' + esc(s.time) : ''} · ${esc(s.title)}</b><span>${goers(s.id).map(nameOf).join(', ') || '–'}</span></div>`).join('') || '<p class="muted small">Keine kommenden Einheiten.</p>'}
    </section>
    <section class="card"><div class="cap">Athleten</div>
      ${athletes.map((a) => {
        const p = prof(a);
        const sk = SKILLS.filter(([k]) => p.skills?.[k]).map(([k, n]) => `${n} ${p.skills[k]}`).join(' · ');
        return `<div class="hist"><b>${esc(nameOf(a))} · ${esc(p.level)} · ${balance(a).n} Einheiten/4 Wo.</b><span>${esc(sk || 'noch keine Skills eingetragen')}</span></div>`;
      }).join('')}
    </section>`;
}

function viewDbMissing() {
  return header('Fast fertig', 'Einrichtung') +
    `<section class="card stack"><p>Die Datenbank-Tabellen für die CrossFit-App fehlen noch.</p>
    <p class="small">Supabase öffnen → SQL Editor → New query → Inhalt von <b>supabase/schema.sql</b> einfügen → Run. Danach hier neu laden.</p>
    <button class="btn primary" data-act="reload">Neu laden</button></section>`;
}

// ---------- Aktionen ----------
async function upsertProfile(data) {
  const { error } = await sb.from('cf_profiles').upsert({ person: S.me, data, updated_at: new Date().toISOString() });
  if (error) throw error;
  S.profiles[S.me] = data;
}

async function toggleAtt(sid) {
  if (going(sid)) {
    const { error } = await sb.from('cf_attendance').delete().match({ session_id: sid, person: S.me });
    if (error) throw error;
    S.att = S.att.filter((a) => !(a.session_id === sid && a.person === S.me));
  } else {
    const row = { session_id: sid, person: S.me, date: sessionById(sid)?.date };
    const { error } = await sb.from('cf_attendance').insert(row);
    if (error) throw error;
    S.att.push(row);
  }
}

async function saveResult(sid, label, box) {
  const s = sessionById(sid);
  const part = s.parts.find((p) => p.label === label);
  const v = (n) => box.querySelector(`[name="${n}"]`)?.value;
  const data = { kind: part.score, level: myLevel(), note: (v('note') || '').trim() };
  if (part.score === 'load') {
    const kg = num(v('kg')); if (kg == null) throw new Error('Bitte ein Gewicht eintragen.');
    Object.assign(data, { kg, value: kg, display: `${fmtNum(kg)} kg` });
  } else if (part.score === 'time') {
    const sec = parseTime(v('time')); if (sec == null) throw new Error('Bitte die Zeit als mm:ss eintragen.');
    const capped = box.querySelector('[name="capped"]')?.checked || false;
    Object.assign(data, { time: sec, capped, value: sec, display: capped ? `Cap (${mmss(sec)})` : mmss(sec) });
  } else if (part.score === 'rounds') {
    const r = parseInt(v('r'), 10); const x = parseInt(v('x') || '0', 10);
    if (!Number.isFinite(r)) throw new Error('Bitte die Runden eintragen.');
    Object.assign(data, { r, x, value: r * 1000 + (x || 0), display: x ? `${r} + ${x}` : `${r} Runden` });
  } else if (part.score === 'reps') {
    const n = parseInt(v('n'), 10); if (!Number.isFinite(n)) throw new Error('Bitte die Wiederholungen eintragen.');
    Object.assign(data, { n, value: n, display: `${n} Wdh.` });
  }
  const row = { session_id: sid, part: label, person: S.me, date: s.date, lift: part.lift || null, data, updated_at: new Date().toISOString() };
  const { error } = await sb.from('cf_results').upsert(row);
  if (error) throw error;
  S.results = S.results.filter((r) => !(r.session_id === sid && r.part === label && r.person === S.me));
  S.results.push(row);
  if (S.prefill) delete S.prefill[sid + '|' + label];
}

function flash(msg) { S.info = msg; render(); setTimeout(() => { if (S.info === msg) { S.info = ''; render(); } }, 2500); }

document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const a = b.dataset.act;
  try {
    if (a === 'tab') { S.tab = b.dataset.tab; S.err = ''; render(); window.scrollTo(0, 0); }
    else if (a === 'level') { S.level = b.dataset.level; render(); }
    else if (a === 'day') { S.date = b.dataset.date; render(); }
    else if (a === 'open') { S.date = b.dataset.date; S.tab = 'heute'; render(); window.scrollTo(0, 0); }
    else if (a === 'shiftday') {
      const ds = sessionDates(); const i = ds.indexOf(S.date); const dir = +b.dataset.dir;
      const n = i < 0 ? (dir > 0 ? ds.find((d) => d > S.date) : [...ds].reverse().find((d) => d < S.date)) : ds[i + dir];
      if (n) { S.date = n; render(); }
    }
    else if (a === 'week') { const d = +b.dataset.dir; S.week = d === 0 ? weekStart(todayISO()) : addDays(S.week, d); render(); }
    else if (a === 'att') { b.disabled = true; await toggleAtt(b.dataset.s); render(); }
    else if (a === 'save') {
      b.disabled = true;
      await saveResult(b.dataset.s, b.dataset.p, b.closest('.res'));
      flash('Ergebnis gespeichert');
    }
    else if (a === 'timer') {
      const s = sessionById(b.dataset.s); const part = s.parts.find((p) => p.label === b.dataset.p);
      openTimer(part.timer, `${part.label} · ${part.title}`, (res) => {
        if (res && (res.time != null || res.rounds != null)) {
          S.prefill = S.prefill || {};
          S.prefill[s.id + '|' + part.label] = res;
          render();
        }
      });
    }
    else if (a === 'reload') { S.info = ''; await loadAll(); render(); flash('Aktualisiert'); }
    else if (a === 'logout') { await sb.auth.signOut(); S.user = null; S.me = null; render(); }
    else if (a === 'loginmode') { S.loginMode = S.loginMode === 'login' ? 'register' : 'login'; S.err = ''; render(); }
  } catch (err) {
    S.err = err.message || String(err); render();
  }
});

document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  try {
    if (f.id === 'login') {
      const email = f.email.value.trim(), password = f.pw.value;
      const res = S.loginMode === 'register'
        ? await sb.auth.signUp({ email, password })
        : await sb.auth.signInWithPassword({ email, password });
      if (res.error) throw res.error;
      if (!res.data.session) { S.err = 'Konto angelegt – bitte die Bestätigungs-Mail öffnen und dann anmelden.'; S.loginMode = 'login'; return render(); }
      S.err = ''; await start(res.data.session);
    } else if (f.id === 'profile') {
      const fd = new FormData(f);
      const p = prof();
      const data = { ...p, sex: fd.get('sex'), level: fd.get('level'), bw: num(fd.get('bw')), prs: {}, skills: {} };
      for (const [k] of LIFTS) { const v = num(fd.get('pr_' + k)); if (v != null) data.prs[k] = v; }
      for (const [k] of SKILLS) { const v = num(fd.get('sk_' + k)); if (v != null) data.skills[k] = v; }
      await upsertProfile(data);
      S.level = null;
      flash('Profil gespeichert');
    }
  } catch (err) { S.err = err.message || String(err); render(); }
});

async function start(session) {
  S.user = session?.user || null;
  if (!S.user) return render();
  const { data, error } = await sb.from('members').select('person').ilike('email', S.user.email).maybeSingle();
  S.me = error ? null : data?.person || null;
  await loadAll();
  render();
}

document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState === 'visible' && S.me && !document.querySelector('.timer')) {
    try { await loadData(); render(); } catch (e) { /* still */ }
  }
});

sb.auth.getSession().then(({ data }) => start(data.session)).catch((e) => { S.err = e.message; render(); });
