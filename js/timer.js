// Workout-Timer: AMRAP, For Time (mit Time Cap), EMOM, Intervalle (z. B. 40/20) und Countdown.
let audio;
function beep(freq = 880, dur = 0.15) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.frequency.value = freq;
    o.connect(g); g.connect(audio.destination);
    g.gain.setValueAtTime(0.35, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    o.start(); o.stop(audio.currentTime + dur);
  } catch (e) { /* kein Ton möglich */ }
}

export function timerLabel(t) {
  if (!t) return '';
  switch (t.type) {
    case 'amrap': return `AMRAP ${t.minutes}:00`;
    case 'fortime': return t.cap ? `For Time · TC ${t.cap} Min.` : 'For Time (Stoppuhr)';
    case 'emom': return `EMOM ${t.rounds} × ${t.every} s`;
    case 'interval': return `${t.work}/${t.rest} s × ${t.rounds}`;
    case 'countdown': return `${t.minutes} Min.`;
    default: return 'Timer';
  }
}

function buildPhases(t) {
  const st = (i) => (t.stations && t.stations.length ? t.stations[i % t.stations.length] : '');
  const P = [{ label: 'Gleich geht’s los', dur: 10, kind: 'pre' }];
  if (t.type === 'amrap') P.push({ label: 'AMRAP', dur: t.minutes * 60, kind: 'work' });
  else if (t.type === 'countdown') P.push({ label: 'Arbeit', dur: t.minutes * 60, kind: 'work' });
  else if (t.type === 'fortime') P.push({ label: 'For Time', dur: t.cap ? t.cap * 60 : null, kind: 'work', up: true });
  else if (t.type === 'emom') {
    for (let i = 0; i < t.rounds; i++) P.push({ label: `Intervall ${i + 1} / ${t.rounds}`, dur: t.every, kind: 'work', station: st(i) });
  } else if (t.type === 'interval') {
    for (let i = 0; i < t.rounds; i++) {
      P.push({ label: `Runde ${i + 1} / ${t.rounds}`, dur: t.work, kind: 'work', station: st(i) });
      if (i < t.rounds - 1) P.push({ label: 'Pause', dur: t.rest, kind: 'rest', station: st(i + 1) ? 'Als Nächstes: ' + st(i + 1) : '' });
    }
  }
  return P;
}

const mmss = (sec) => {
  sec = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
};

// onDone({ time: Sekunden } | { rounds })
export function openTimer(t, title, onDone) {
  const P = buildPhases(t);
  let idx = 0, start = Date.now(), pausedAt = null, rounds = 0, lastBeep = null, done = false, lock = null;
  if (navigator.wakeLock) navigator.wakeLock.request('screen').then((l) => (lock = l)).catch(() => {});
  beep(660, 0.05); // Audio am iPhone durch Antippen freischalten

  const el = document.createElement('div');
  el.className = 'timer';
  el.innerHTML = `
    <div class="timer-top"><span>${title || ''}</span><button class="tbtn ghost" data-t="close" aria-label="Timer schließen">Schließen</button></div>
    <div class="timer-phase"></div>
    <div class="timer-clock">00:00</div>
    <div class="timer-station"></div>
    <div class="timer-rounds"></div>
    <div class="timer-actions"></div>`;
  document.body.appendChild(el);
  const $ = (s) => el.querySelector(s);

  function actions() {
    const a = [];
    if (!done) a.push(`<button class="tbtn" data-t="pause">${pausedAt ? 'Weiter' : 'Pause'}</button>`);
    if (!done && t.type === 'amrap') a.push(`<button class="tbtn primary" data-t="round">+1 Runde</button>`);
    if (!done && t.type === 'fortime') a.push(`<button class="tbtn primary" data-t="finish">Fertig</button>`);
    if (done) a.push(`<button class="tbtn primary" data-t="close">Ergebnis übernehmen</button>`);
    $('.timer-actions').innerHTML = a.join('');
  }

  function finish(result) {
    if (done) return;
    done = true;
    beep(440, 0.8);
    el.classList.add('done');
    $('.timer-phase').textContent = 'Fertig!';
    el._result = result;
    actions();
  }

  function tick() {
    if (done || pausedAt) return;
    const now = Date.now();
    let ph = P[idx];
    let elapsed = (now - start) / 1000;
    while (ph && ph.dur != null && elapsed >= ph.dur) {
      start += ph.dur * 1000;
      elapsed = (now - start) / 1000;
      idx++;
      ph = P[idx];
      if (!ph) {
        const workTotal = P.filter((p) => p.kind !== 'pre').reduce((s, p) => s + (p.dur || 0), 0);
        return finish(t.type === 'amrap' ? { rounds } : t.type === 'fortime' ? { time: workTotal, capped: true } : {});
      }
      beep(ph.kind === 'rest' ? 520 : 990, 0.45);
    }
    const remain = ph.dur != null ? ph.dur - elapsed : null;
    const shown = ph.up ? elapsed : remain;
    $('.timer-clock').textContent = mmss(ph.up ? shown : Math.ceil(shown));
    $('.timer-phase').textContent = ph.label + (ph.up && ph.dur ? ` · Cap ${mmss(ph.dur)}` : '');
    $('.timer-station').textContent = ph.station || '';
    $('.timer-rounds').textContent = t.type === 'amrap' && ph.kind === 'work' ? `Runden: ${rounds}` : '';
    el.dataset.kind = ph.kind;
    if (remain != null) {
      const s = Math.ceil(remain);
      if (s <= 3 && s >= 1 && s !== lastBeep) { lastBeep = s; beep(880, 0.12); }
      if (s > 3) lastBeep = null;
    }
  }

  const iv = setInterval(tick, 100);
  tick(); actions();

  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]');
    if (!b) return;
    const a = b.dataset.t;
    if (a === 'pause') {
      if (pausedAt) { start += Date.now() - pausedAt; pausedAt = null; } else pausedAt = Date.now();
      actions();
    } else if (a === 'round') { rounds++; beep(1200, 0.06); tick(); }
    else if (a === 'finish') {
      const ph = P[idx];
      const elapsed = ph && ph.kind === 'work' ? (Date.now() - start) / 1000 : 0;
      finish({ time: Math.round(elapsed) });
    } else if (a === 'close') {
      clearInterval(iv);
      if (lock) lock.release().catch(() => {});
      el.remove();
      if (el._result && onDone) onDone(el._result);
    }
  });
}
