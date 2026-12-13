/* Tube Trainer - learn London zone 1-2 stations, lines and neighbours. Offline, no accounts. */
(() => {
'use strict';
const NET = window.NETWORK;
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- storage ---------- */
const KEY = 'tubetrainer.v1';
const S = Object.assign({ og: false, srs: {}, days: [], mapNamed: {}, lineBest: {}, rev: {}, branch: {}, qm: null, learnt: {} }, JSON.parse(localStorage.getItem(KEY) || '{}'));
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function markPractice() { const t = today(); if (!S.days.includes(t)) { S.days.push(t); S.days = S.days.slice(-400); save(); renderStreak(); } }
function streak() {
  const set = new Set(S.days); let n = 0; const d = new Date();
  if (!set.has(today())) d.setDate(d.getDate() - 1);
  for (;;) { const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; if (!set.has(k)) break; n++; d.setDate(d.getDate() - 1); }
  return n;
}
/* Spaced repetition (Leitner boxes 0-5) decides what comes up next. Mastery is separate: see qkey below. */
const GAP_DAYS = [0, 1, 2, 4, 8, 16];
function review(station, ok) {
  const r = S.srs[station] || { box: 0, due: 0, seen: 0, right: 0 };
  r.seen++; if (ok) { r.right++; r.box = Math.min(5, r.box + 1); } else r.box = 0;
  r.due = Date.now() + (ok ? GAP_DAYS[r.box] * 864e5 : 5 * 60e3);
  S.srs[station] = r; save(); markPractice();
}

/* ---------- network helpers (respect Overground toggle) ---------- */
const SUFFIX = /\s\((Bakerloo|Circle, District, H&C|H&C and Circle|District and Piccadilly|Central|Weaver)\)$/;
const base = n => n.replace(SUFFIX, '');
const visibleLines = () => NET.lines.filter(l => S.og || !l.overground);
function index() {
  const lines = {}, nbr = {};
  for (const l of visibleLines()) for (const seg of l.segments) seg.forEach((s, i) => {
    (lines[s] ||= new Set()).add(l.name);
    nbr[s] ||= new Set();
    if (i > 0) nbr[s].add(seg[i - 1]);
    if (i < seg.length - 1) nbr[s].add(seg[i + 1]);
  });
  return { lines, nbr };
}
let IDX = index();
const lineOf = name => NET.lines.find(l => l.name === name);
// Dark text on light line colours (Circle, H&C, W&C...) for contrast.
const fg = hex => { const n = parseInt(hex.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255; return (0.299 * r + 0.587 * g + 0.114 * b) > 160 ? '#000' : '#fff'; };
const DARK = window.matchMedia('(prefers-color-scheme: dark)');
// Northern is black; swap to light grey in dark mode so it stays visible.
const colour = name => (name === 'Northern' && DARK.matches) ? '#d1d1d6' : (lineOf(name)?.colour || '#888');
DARK.addEventListener?.('change', () => { MapTab.dirty = true; showTab(current); });
const corePool = () => Object.keys(NET.stations).filter(s => NET.stations[s].core && IDX.lines[s]);
// Quiz asks by plain name: same-name stations (e.g. the two Hammersmiths) become one question, so the
// name never gives the lines away. Keyed by the first member's name for progress.
function quizGroups() {
  const g = {};
  for (const s of corePool()) (g[base(s)] ||= []).push(s);
  return g;
}
/* Mastered = the last quiz answer for this station was perfect (every line and every neighbour).
   Keyed by name + the lines asked for, so turning Overground on asks again at stations it adds lines to,
   and Overground-only stations count once they are in the quiz. A miss un-masters it. */
let groupsMemo = null;
function qkey(st) {
  if (groupsMemo?.idx !== IDX) groupsMemo = { idx: IDX, g: quizGroups() };
  const b = base(st), members = groupsMemo.g[b] || [st];
  return b + '|' + [...new Set(members.flatMap(m => [...(IDX.lines[m] || [])]))].sort().join(',');
}
const mastered = st => !!S.qm[qkey(st)];
for (const k of Object.keys(S.mapNamed)) if (base(k) !== k) { S.mapNamed[base(k)] = 1; delete S.mapNamed[k]; } // older saves used the suffixed name
const isNamed = s => !!(S.mapNamed[base(s)] || S.mapNamed[s]); // by plain name: one Hammersmith names both dots
const lineCore = l => [...new Set(l.segments.flat())].filter(s => NET.stations[s].core);
// One-off: before mastery was tracked, a station's last answer was right if its box is above 0.
if (!S.qm) { S.qm = {}; for (const [s, r] of Object.entries(S.srs)) if (r.box > 0 && !isNamed(s) && NET.stations[s]) S.qm[qkey(s)] = 1; save(); }

/* ---------- fuzzy matching ---------- */
const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, 'and')
  .replace(/\bsaint\b/g, 'st').replace(/\bstreet\b/g, 'st').replace(/\broad\b/g, 'rd').replace(/[^a-z0-9]/g, '');
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 3) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
const tol = n => n.length <= 4 ? 0 : n.length <= 8 ? 1 : 2;
// Only full spellings count. Ignored: capitals, punctuation, "&"/"and", "St"/"Street"/"Saint", "Rd"/"Road".
// A same-name station with a suffix, e.g. "Hammersmith (District and Piccadilly)", also accepts plain "Hammersmith".
const ST_ALIAS = { highburyislington: 'Highbury & Islington', elephantcastle: 'Elephant & Castle' };
/* Return the candidate whose full name matches the typed text exactly (after normalising), or null. */
function matchStation(text, candidates) {
  const t = norm(text); if (!t) return null;
  for (const c of candidates) if (norm(c) === t || norm(base(c)) === t || ST_ALIAS[t] === c) return c;
  return null;
}
/* While typing, accept only a complete name that isn't the start of another possible answer
   (so "Stratford" waits in case you're typing "Stratford High Street"). */
function autoAccept(text, candidates) {
  const m = matchStation(text, candidates), t = norm(text); if (!m) return null;
  const longer = candidates.some(c => c !== m && [norm(c), norm(base(c))].some(f => f.length > t.length && f.startsWith(t)));
  return longer ? null : m;
}
const LINE_ALIAS = { met: 'Metropolitan', picc: 'Piccadilly', handc: 'Hammersmith & City', hc: 'Hammersmith & City', hammersmith: 'Hammersmith & City',
  hammersmithcity: 'Hammersmith & City', wandc: 'Waterloo & City', wc: 'Waterloo & City', waterloocity: 'Waterloo & City', waterloo: 'Waterloo & City',
  liz: 'Elizabeth', lizzy: 'Elizabeth', elizabethline: 'Elizabeth', crossrail: 'Elizabeth', docklands: 'DLR', docklandslightrailway: 'DLR', dlr: 'DLR', bakerloo: 'Bakerloo' };
function matchLine(text, candidates) {
  const t = norm(text); if (!t) return null;
  if (LINE_ALIAS[t] && candidates.includes(LINE_ALIAS[t])) return LINE_ALIAS[t];
  let best = null, bestD = 99;
  for (const c of candidates) {
    const f = norm(c); if (f === t || (t.length >= 4 && f.startsWith(t))) return c;
    const d = lev(t, f); if (d <= tol(f) && d < bestD) { best = c; bestD = d; }
  }
  return best;
}

/* ---------- UI shell ---------- */
const titles = { learn: 'Learn', map: 'Map', quiz: 'Quiz' };
let current = 'learn';
function showTab(name) {
  current = name;
  document.querySelectorAll('.tabbtn').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.id === 'tab-' + name));
  $('#title').textContent = titles[name];
  closeSheet(); Learn.closeBar(); Quiz.closeBar();
  if (name === 'learn') Learn.render();
  if (name === 'map') MapTab.render();
  if (name === 'quiz') Quiz.render();
}
document.querySelectorAll('.tabbtn').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
const CHECK = '<svg class="done-check" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="28"/><path d="M17 29l7 7 15-15"/></svg>';
const FLAME = '<svg class="flame" viewBox="0 0 16 16" aria-hidden="true"><path d="M8.3 1.2c.4 2.2-.6 3.4-1.7 4.6C5.4 7.1 4 8.5 4 10.6A4 4 0 0 0 8 14.8a4 4 0 0 0 4-4.2c0-1.7-.8-3-1.6-3.8.1 1.2-.4 2-1.1 2.3.4-2.6-.2-5.9-1-7.9z" fill="currentColor"/></svg>';
let shownStreak = null;
function renderStreak() {
  const n = streak(), el = $('#streak'); el.innerHTML = n ? `${FLAME}${n}` : ''; el.setAttribute('aria-label', n ? `${n} day streak` : '');
  if (shownStreak !== null && n > shownStreak) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  shownStreak = n;
}
function renderOg() { $('#ogToggle').setAttribute('aria-pressed', String(S.og)); $('#ogToggle').textContent = S.og ? 'Overground on' : 'Overground off'; }
$('#ogToggle').addEventListener('click', () => {
  S.og = !S.og; save(); IDX = index(); renderOg();
  toast(S.og ? 'Overground lines added' : 'Overground lines hidden');
  Learn.view = null; Quiz.reset(); MapTab.dirty = true; showTab(current);
});
// Progress bars: views re-render with innerHTML, so remember each bar's last value and grow from it.
// Composite-only (scaleX). Going backwards (a new test) jumps instead of shrinking.
const BARS = {};
function pbar(key, f) {
  f = Math.max(0, Math.min(1, f)); const from = BARS[key] ?? f; BARS[key] = f;
  return `<div class="pbar"><i style="transform:scaleX(${f < from ? f : from})" data-p="${f}"></i></div>`;
}
new MutationObserver(() => {
  const bars = document.querySelectorAll('.pbar > i[data-p]');
  if (!bars.length) return;
  requestAnimationFrame(() => bars.forEach(i => { getComputedStyle(i).transform; i.style.transform = `scaleX(${i.dataset.p})`; i.removeAttribute('data-p'); }));
}).observe(document.body, { childList: true, subtree: true });
let toastTimer;
// toast(msg) informs; toast(msg, { label, run }) adds one action (Undo) and stays up 5 seconds.
function toast(msg, action) {
  const t = $('#toast'); t.textContent = msg; t.classList.toggle('has-action', !!action);
  if (action) { const b = document.createElement('button'); b.textContent = action.label; b.onclick = () => { t.classList.remove('show'); action.run(); }; t.append(b); }
  t.classList.add('show'); clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), action ? 5000 : Math.min(4000, 1500 + 40 * msg.length));
}
function openSheet(html) { $('#sheet').innerHTML = '<div class="grab"></div><button class="close" aria-label="Close"><span>✕</span></button>' + html; $('#sheet .close').onclick = closeSheet; $('#sheet').classList.add('open'); $('#scrim').classList.add('open'); }
function closeSheet() { $('#sheet').classList.remove('open'); $('#scrim').classList.remove('open'); MapTab.select?.(null); }
$('#scrim').addEventListener('click', closeSheet);
(() => {
  const sh = $('#sheet'); let y0 = null, hist = [];
  sh.addEventListener('pointerdown', e => {
    if (e.target.closest('input, button')) return;
    y0 = e.clientY; hist = [[e.clientY, e.timeStamp]]; sh.setPointerCapture(e.pointerId); sh.style.transition = 'none';
  });
  sh.addEventListener('pointermove', e => {
    if (y0 == null) return;
    const dy = e.clientY - y0; hist.push([e.clientY, e.timeStamp]); if (hist.length > 5) hist.shift();
    sh.style.transform = `translateY(${dy > 0 ? dy : rubber(dy, sh.offsetHeight)}px)`;
  });
  const end = e => {
    if (y0 == null) return;
    const dy = e.clientY - y0, [ya, ta] = hist[0], [yb, tb] = hist[hist.length - 1];
    const v = (yb - ya) / Math.max(1, tb - ta); y0 = null;
    sh.style.transition = ''; sh.style.transform = '';
    if (dy > sh.offsetHeight * 0.25 || v > 0.4) closeSheet(); // a long drag or a quick flick closes it
  };
  sh.addEventListener('pointerup', end); sh.addEventListener('pointercancel', end);
})();
// Keyboard handling: iOS overlays the keyboard instead of resizing the page, so lift the answer bar
// above it using visualViewport, and hide the tab bar while typing.
function onViewport() {
  const vv = window.visualViewport; if (!vv) return;
  const kb = Math.round(Math.max(0, window.innerHeight - vv.height - vv.offsetTop));
  if (kb !== onViewport.kb) { onViewport.kb = kb; document.documentElement.style.setProperty('--kb', kb + 'px'); }
  // Place the answer bar from what is actually visible (top + height of the visual viewport), never from
  // window.innerHeight: after the keyboard closes and reopens, iOS can report innerHeight differently,
  // which put the bar behind the keyboard.
  const bar = document.querySelector('.answerbar'), root = document.documentElement.style;
  const vis = Math.round(vv.offsetTop) + ',' + Math.round(vv.height) + ',' + (bar ? bar.offsetHeight : 0);
  if (vis !== onViewport.vis) {
    onViewport.vis = vis;
    root.setProperty('--vvt', Math.round(vv.offsetTop) + 'px'); root.setProperty('--vvh', Math.round(vv.height) + 'px');
    if (bar) root.setProperty('--abt', Math.round(vv.offsetTop + vv.height - bar.offsetHeight) + 'px');
  }
  document.body.classList.toggle('kbd-open', kb > 80 || !!document.activeElement?.matches('.answerbar input'));
}
// While typing a quiz answer, keep the question card at the top of the visible area so the station
// and the answers so far stay on screen above the keyboard (iOS otherwise pans to blank space).
function pinCard() {
  const vv = window.visualViewport, tab = $('#tab-quiz'), card = $('#tab-quiz .qcard');
  if (!vv || !card || !document.activeElement?.matches('#qin')) return;
  onViewport();
  const delta = card.getBoundingClientRect().top - tab.getBoundingClientRect().top - 8;
  if (Math.abs(delta) > 2) tab.scrollTop += delta;
}
let pinTimers = [];
function schedulePin() { pinTimers.forEach(clearTimeout); pinTimers = [0, 120, 350, 700].map(t => setTimeout(pinCard, t)); }
window.visualViewport?.addEventListener('resize', schedulePin);
window.visualViewport?.addEventListener('scroll', () => { if (window.visualViewport.offsetTop > 0) schedulePin(); });
window.visualViewport?.addEventListener('resize', onViewport);
window.visualViewport?.addEventListener('scroll', onViewport);
document.addEventListener('focusin', onViewport);
// iOS doesn't always fire viewport events after it (or we) scroll the page, which left the answer bar
// placed for an old keyboard position, hidden behind the keyboard. While typing, re-place it every frame.
let vvLoop = 0;
function trackViewport() {
  cancelAnimationFrame(vvLoop);
  const tick = () => { onViewport(); if (document.activeElement?.matches('.answerbar input, .sheet input')) vvLoop = requestAnimationFrame(tick); };
  tick();
}
document.addEventListener('focusin', e => { if (e.target.matches('.answerbar input, .sheet input')) trackViewport(); });
document.addEventListener('focusin', e => { if (e.target.id === 'qin') schedulePin(); });
document.addEventListener('focusout', () => setTimeout(onViewport, 50));
// Tapping the page (not a control) puts the keyboard away, since iPhone keyboards have no hide key.
document.querySelector('main').addEventListener('pointerdown', e => {
  if (!e.target.closest('input, button, svg') && document.activeElement?.matches('input')) document.activeElement.blur();
});
// iOS Safari only applies :active (press feedback) when a touchstart listener exists.
document.addEventListener('touchstart', () => {}, { passive: true });
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');
// Apple's momentum projection: where a flick would come to rest.
const project = (v /* px per ms */, rate = 0.998) => v * rate / (1 - rate);
const rubber = (over, dim, c = 0.55) => (over * dim * c) / (dim + c * Math.abs(over));
function shake(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
const dots = st => [...(IDX.lines[st] || [])].map(l => `<i style="background:${colour(l)}"></i>`).join('');

/* ---------- LEARN ---------- */
const Learn = {
  view: null, // null = list, {line, mode:'study'|'test', ...}
  render() {
    // Content redraws into #lcontent; during a test the answer box sticks to the top of the tab above it,
    // so redraws never steal its focus and it can never sit under the iPhone keyboard.
    let el = $('#lcontent');
    if (!el) { el = document.createElement('div'); el.id = 'lcontent'; $('#tab-learn').append(el); }
    if (!this.view) {
      const rows = visibleLines().map(l => {
        const core = lineCore(l), nb = l.segments.length, d = learntCount(l.name);
        const status = d >= nb ? 'Learnt ✓' : nb > 1 ? `${d} of ${nb} branches learnt` : 'Not learnt yet';
        return `<button class="row" data-line="${esc(l.name)}"><span class="swatch" style="background:${colour(l.name)}"></span>
          <span class="grow"><div class="name">${esc(l.name)}</div><div class="sub">${core.length} stations · ${status}</div>
          ${pbar('row:' + l.name, d / nb)}</span><span class="chev">›</span></button>`;
      }).join('');
      // One obvious next step: carry on with the last line, or start with the first one.
      const lines = visibleLines(), next = lines.find(l => l.name === S.lastLine) || lines[0];
      const nc = this.current(next.name), sub = nc.branches > 1 ? this.branchLabel(nc.segments[0], false) : `${lineCore(next).length} stations`;
      el.innerHTML = `<button class="btn continue" id="lcont" style="--lc:${colour(next.name)}"><span class="swatch" style="background:${colour(next.name)}"></span>
          <span class="grow"><span class="ct">${S.lastLine ? 'Continue' : 'Start'}: ${esc(next.name)}</span><span class="cs">${esc(sub)}</span></span><span class="chev">›</span></button>
        <p class="muted" style="margin:14px 4px 10px">Or pick a line. Study it, then type the stations back from memory. About 2 minutes each.</p><div class="list">${rows}</div>`;
      const open = name => { S.lastLine = name; save(); this.view = { line: name, mode: 'study' }; this.render(); el.scrollTop = 0; };
      $('#lcont').onclick = () => open(next.name);
      el.querySelectorAll('.row').forEach(r => r.addEventListener('click', () => open(r.dataset.line)));
      return;
    }
    const l = this.current(this.view.line);
    if (this.view.mode === 'study') return this.study(el, l);
    return this.test(el, l);
  },
  // One branch at a time. Each branch can be learnt either way round.
  current(name) {
    const l0 = lineOf(name), bi = Math.min(S.branch[name] || 0, l0.segments.length - 1);
    const seg = S.rev[name] ? l0.segments[bi].slice().reverse() : l0.segments[bi];
    return { ...l0, segments: [seg], bi, branches: l0.segments.length };
  },
  branchLabel(seg, rev) { const a = base(seg[0]), b = base(seg[seg.length - 1]); return rev ? `${b} → ${a}` : `${a} → ${b}`; },
  branchBar(l) {
    const l0 = lineOf(l.name), rev = !!S.rev[l.name], c = colour(l.name);
    const chips = l0.segments.map((seg, i) => `<button class="chip pick ${i === l.bi ? 'on' : ''}" data-b="${i}" style="--lc:${c};--fg:${fg(c)}" aria-pressed="${i === l.bi}">${esc(this.branchLabel(seg, rev))}</button>`).join('');
    const info = l0.segments.length > 1 ? `<div class="muted small" style="margin:0 2px 6px">Branch ${l.bi + 1} of ${l0.segments.length} · swipe for more</div>` : '';
    return `${info}<div class="branchbar"><div class="chips">${chips}</div>
      <button class="revbtn" id="lrev" aria-label="Reverse direction"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v14M7 18l-3-3M7 18l3-3M17 20V6M17 6l-3 3M17 6l3 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Reverse</span></button></div>`;
  },
  bindBranchBar(l) {
    document.querySelectorAll('.branchbar .chip.pick').forEach(b => b.onclick = () => { S.branch[l.name] = +b.dataset.b; save(); this.view = { line: l.name, mode: 'study' }; this.render(); });
    $('#lrev').onclick = () => { S.rev[l.name] = !S.rev[l.name]; save(); this.render(); };
  },
  segTitle(seg) { return `${base(seg[0])} → ${base(seg[seg.length - 1])}`; },
  study(el, l) {
    const seg = l.segments[0];
    const stops = seg.map(s => {
      const st = NET.stations[s];
      return `<div class="stop ${st.core ? '' : 'out'}" style="--lc:${colour(l.name)}"><span class="sname">${esc(base(s))}</span><span class="dots">${dots(s)}</span><span class="zone">Z${esc(st.zone)}</span></div>`;
    }).join('');
    const best = S.lineBest[l.name];
    el.innerHTML = `<button class="back" id="lback">‹ Lines</button>
      <div class="linehead"><span class="bar" style="background:${colour(l.name)}"></span><h2>${esc(l.name)}</h2></div>
      ${this.branchBar(l)}
      <button class="btn" id="ltest" style="margin-bottom:12px">Test me on this branch</button>
      <div class="seg">${stops}</div>
      <p class="muted small" style="margin:0 4px 12px">Faded stations are outside zone 2 but count as neighbours.${best != null ? ` Best test score: ${best}%.` : ''}</p>`;
    this.bindBranchBar(l);
    document.querySelector('.branchbar .chip.on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
    $('#lback').onclick = () => { this.view = null; this.render(); };
    $('#ltest').onclick = () => { this.startTest(l); };
  },
  startTest(l) {
    // Walk the stretches in order. A station is shown for free only if it starts a stretch and
    // hasn't come up yet (an anchor); every other station is asked the first time it appears.
    const items = [], queue = [], anchors = new Set(), seen = new Set();
    l.segments.forEach((seg, si) => seg.forEach((s, i) => {
      if (seen.has(s)) return;
      seen.add(s);
      if (i === 0) anchors.add(s); else { const it = { si, i, s }; items.push(it); queue.push(it); }
    }));
    this.view = { line: l.name, mode: 'test', items, queue, anchors, pos: 0, state: {}, firstTry: 0, hints: 0 };
    this.render(); $('#tab-learn').scrollTop = 0;
  },
  test(el, l) {
    const v = this.view;
    const cur = v.queue[v.pos];
    const isGiven = (si, i) => v.anchors.has(l.segments[si][i]);
    const segs = l.segments.map((seg, si) => `<div class="seg"><div class="seg-title">${esc(this.branchLabel(seg, false))}</div>${seg.map((s, i) => {
      const key = si + ':' + i, stt = v.state[s];
      const isCur = cur && cur.si === si && cur.i === i;
      let cls = 'blank', label = '• • •';
      if (isGiven(si, i) || stt) { cls = stt === 'miss' ? 'miss' : stt === 'ok' ? 'ok' : ''; label = esc(base(s)); }
      if (isCur) { cls = 'current'; label = v.hint ? esc(base(s).slice(0, v.hint)) + '…' : 'Next station?'; }
      return `<div class="stop ${cls} ${NET.stations[s].core ? '' : 'out'}" id="st-${key.replace(':', '-')}" style="--lc:${colour(l.name)}"><span class="sname">${label}</span></div>`;
    }).join('')}</div>`).join('');
    const done = v.pos >= v.queue.length;
    const pct = v.queue.length ? Math.round(100 * v.firstTry / v.queue.length) : 100;
    el.innerHTML = `<button class="back" id="lback">‹ End test</button>
      <div class="linehead"><span class="bar" style="background:${colour(l.name)}"></span><h2>${esc(l.name)}</h2></div>
      <div class="card" style="padding:12px 16px"><div class="muted small" style="margin-bottom:6px">${done ? 'Done' : `Station ${v.pos + 1} of ${v.queue.length}`}</div>
      ${pbar('test', v.pos / Math.max(1, v.queue.length))}</div>
      ${done ? `<div class="qcard">${pct >= 80 ? CHECK : ''}<div class="kicker">Score</div><div class="big-stat">${pct}%</div><div class="muted">${v.firstTry} of ${v.queue.length} right first time</div>${pct > (S.lineBest[l.name] || 0) && S.lineBest[l.name] != null ? '<div class="newbest">New best</div>' : ''}
        <div class="btnrow" style="margin-top:16px"><button class="btn secondary" id="lflip">Test reversed</button><button class="btn" id="lagain">${l.branches > 1 ? 'Next branch' : 'Test again'}</button></div></div>` : ''}
      ${segs}<div style="height:120px"></div>`;
    $('#lback').onclick = () => {
      const prev = this.view, started = prev.pos > 0 && prev.pos < prev.queue.length;
      this.view = { line: l.name, mode: 'study' }; this.closeBar(); this.render();
      if (started) toast('Test stopped', { label: 'Undo', run: () => { this.view = prev; this.render(); } });
    };
    if (done) {
      this.closeBar();
      S.lineBest[l.name] = Math.max(S.lineBest[l.name] || 0, pct);
      // A branch is learnt when every station was right first time (either direction). All branches = line learnt.
      if (pct === 100) {
        const had = learntCount(l.name), list = S.learnt[l.name] ||= [];
        if (!list.includes(l.bi)) list.push(l.bi);
        if (had < l.branches && learntCount(l.name) >= l.branches) {
          const n = visibleLines().filter(x => learntCount(x.name) >= x.segments.length).length;
          celebrate([l.name], { title: `${l.name} learnt`, sub: `Every station in order, right first time`, count: `${n} of ${visibleLines().length} lines learnt` });
        }
      }
      save();
      $('#lflip').onclick = () => { S.rev[l.name] = !S.rev[l.name]; save(); this.startTest(this.current(l.name)); };
      $('#lagain').onclick = () => {
        if (l.branches > 1) { S.branch[l.name] = (l.bi + 1) % l.branches; save(); }
        this.startTest(this.current(l.name));
      };
      return;
    }
    this.openBar(l);
    const curEl = $(`#st-${cur.si}-${cur.i}`);
    // Centre the current stop in the space between the answer box and the bottom of the tab. Scroll only
    // the tab: scrollIntoView also moved <main>, which pushed the answer box off screen.
    if (curEl) {
      const tab = $('#tab-learn'), tr = tab.getBoundingClientRect(), bar = $('#learnBar');
      const top = bar ? bar.getBoundingClientRect().bottom : tr.top, r = curEl.getBoundingClientRect();
      document.querySelector('main').scrollTop = 0;
      tab.scrollTop += (r.top + r.height / 2) - (top + tr.bottom) / 2; // instant: typing cancels smooth scrolls, and this repeats every answer
    }
  },
  openBar(l) {
    let bar = $('#learnBar');
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'learnBar'; bar.className = 'answerbar inline sticky';
      bar.innerHTML = `<div class="inrow"><input id="lin" placeholder="Type the next station" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="go"></div>
        <div class="tools"><button id="lhint">Hint</button><span id="lmsg" class="qmsg" role="status"></span><button id="lreveal">Show me</button></div>`;
      $('#tab-learn').insertBefore(bar, $('#lcontent'));
      const input = $('#lin');
      input.addEventListener('keydown', e => { if (e.key === 'Enter') this.submit(input.value); });
      input.addEventListener('input', () => { $('#lmsg').textContent = ''; if (autoAccept(input.value, [this.view.queue[this.view.pos].s])) this.submit(input.value); });
      $('#lhint').addEventListener('pointerdown', e => { e.preventDefault(); const v = this.view; v.hint = Math.min((v.hint || 0) + 2, v.queue[v.pos].s.length); v.used = true; this.render(); });
      $('#lreveal').addEventListener('pointerdown', e => { e.preventDefault(); this.advance(false); });
    }
    if (document.activeElement?.id !== 'lin') $('#lin').focus({ preventScroll: true });
  },
  closeBar() { $('#learnBar')?.remove(); document.body.classList.remove('kbd-open'); },
  submit(text) {
    const v = this.view, cur = v.queue[v.pos];
    if (matchStation(text, [cur.s])) this.advance(!v.used && !v.wrong);
    else if (text.trim()) { v.wrong = true; $('#lmsg').textContent = 'Not this one. Try again, or tap Hint'; shake($('#learnBar')); $('#lin').select(); }
  },
  advance(ok) {
    const v = this.view, cur = v.queue[v.pos];
    v.state[cur.s] = ok ? 'ok' : 'miss';
    if (ok) v.firstTry++;
    if (NET.stations[cur.s].core && ok) markPractice();
    v.pos++; v.hint = 0; v.used = false; v.wrong = false;
    $('#lin').value = '';
    this.render();
  },
};

/* ---------- QUIZ ---------- */
const ROUND = 10;
const Quiz = {
  round: null,
  reset() { this.round = null; },
  pick(exclude) {
    const groups = quizGroups(), pool = Object.values(groups).map(m => m[0]).filter(s => !exclude.has(s)), now = Date.now();
    const due = pool.filter(s => S.srs[s] && S.srs[s].due <= now).sort((a, b) => S.srs[a].box - S.srs[b].box);
    const fresh = pool.filter(s => !S.srs[s]);
    const shuffle = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
    // Mix: due reviews first, then new stations, then the weakest of the rest.
    if (due.length && (Math.random() < .7 || !fresh.length)) return shuffle(due.slice(0, 5))[0];
    if (fresh.length) return shuffle(fresh)[0];
    return pool.sort((a, b) => (S.srs[a].box - S.srs[b].box) || (S.srs[a].due - S.srs[b].due))[0];
  },
  newRound() { this.round = { results: [], used: new Set() }; this.next(); },
  next() {
    const r = this.round;
    if (r.results.length >= ROUND) { r.q = null; return this.render(); }
    const s = this.pick(r.used); r.used.add(s);
    const members = quizGroups()[base(s)];
    const lines = [...new Set(members.flatMap(m => [...IDX.lines[m]]))];
    const nbrs = [...new Set(members.flatMap(m => [...IDX.nbr[m]]))].filter(n => !members.includes(n));
    r.q = { s, name: base(s), members, lines, nbrs, gotLines: [], wrongLines: [], picked: [], gotNbrs: [], phase: 'lines', revealed: false };
    this.render();
  },
  render() {
    // The card is redrawn into #qcontent; the answer box sits after it in the page (not a bar fixed to
    // the screen), so redraws never steal its focus and iPhone keeps it above the keyboard by itself.
    let el = $('#qcontent');
    if (!el) { el = document.createElement('div'); el.id = 'qcontent'; $('#tab-quiz').prepend(el); }
    if (!this.round) {
      const pool = Object.values(quizGroups()).map(m => m[0]), m = pool.filter(mastered).length, due = pool.filter(s => S.srs[s] && S.srs[s].due <= Date.now()).length;
      el.innerHTML = `<div class="qcard"><div class="kicker">Mastered</div><div class="big-stat">${m}<span class="muted" style="font-size:22px"> / ${pool.length}</span></div>
        <div style="margin:10px 0 6px">${pbar('quiz', m / pool.length)}</div>
        <div class="muted">${due ? `${due} due for review` : 'Nothing due. New stations next.'}</div></div>
        <div class="card"><div style="font-weight:600;margin-bottom:4px">How it works</div><div class="muted">I name a station. You tap every line it's on, then type every neighbouring station on those lines. ${ROUND} stations a round, about 3 minutes.</div></div>
        <button class="btn" id="qstart">Start round</button>`;
      $('#qstart').onclick = () => this.newRound();
      return this.closeBar();
    }
    const r = this.round, q = r.q;
    const prog = Array.from({ length: ROUND }, (_, i) => `<i class="${i < r.results.length ? (r.results[i] ? 'done' : 'fail') : i === r.results.length ? 'now' : ''}"></i>`).join('');
    if (!q) {
      const good = r.results.filter(Boolean).length;
      el.innerHTML = `<div class="qprog">${prog}</div><div class="qcard">${good >= ROUND * 0.8 ? CHECK : ''}<div class="kicker">Round done</div><div class="big-stat">${good} / ${ROUND}</div>
        <div class="muted">perfect answers${r.gained ? ` · +${r.gained} mastered` : ''}${streak() ? ` · ${streak()} day streak` : ''}</div>
        <div class="btnrow" style="margin-top:16px"><button class="btn secondary" id="qhome">Done</button><button class="btn" id="qagain">Another round</button></div></div>`;
      $('#qhome').onclick = () => { this.round = null; this.render(); };
      $('#qagain').onclick = () => this.newRound();
      return this.closeBar();
    }
    // Lines: tap to pick (no typing). After "Check": right ones solid, wrong ones struck out, missed ones dashed.
    const lineChips = q.phase === 'lines' && !q.revealed
      ? [['Underground', l => !l.overground && !['Elizabeth', 'DLR'].includes(l.name)], ['Elizabeth and DLR', l => ['Elizabeth', 'DLR'].includes(l.name)], ['Overground', l => l.overground]]
          .map(([label, test]) => [label, visibleLines().filter(test)]).filter(([, ls]) => ls.length)
          .map(([label, ls]) => `<div class="chipgroup"><div class="chiplabel">${label}</div>${ls.map(l => `<button class="chip pick ${q.picked.includes(l.name) ? 'on' : ''}" data-l="${esc(l.name)}" style="--lc:${colour(l.name)};--fg:${fg(colour(l.name))}" aria-pressed="${q.picked.includes(l.name)}"><i style="background:${colour(l.name)}"></i>${esc(l.name)}</button>`).join('')}</div>`).join('')
      : q.gotLines.map(l => `<span class="chip"><i style="background:${colour(l)}"></i>${esc(l)}</span>`).join('')
        + q.wrongLines.map(l => `<span class="chip wrong"><i style="background:${colour(l)}"></i>${esc(l)}</span>`).join('')
        + q.lines.filter(l => !q.gotLines.includes(l)).map(l => `<span class="chip missed"><i style="background:${colour(l)}"></i>${esc(l)}</span>`).join('');
    const fresh = q.fresh; q.fresh = null; // only the chip just earned pops in
    const nbrChips = q.gotNbrs.map(n => `<span class="chip ${n === fresh ? 'new' : ''}">${esc(base(n))}</span>`).join('')
      + (q.revealed ? q.nbrs.filter(n => !q.gotNbrs.includes(n)).map(n => `<span class="chip missed">${esc(base(n))}</span>`).join('') : '');
    const st = NET.stations[q.s];
    let result = '';
    if (q.revealed) {
      const perfect = this.perfect(q);
      result = `<div class="result ${perfect ? 'good' : 'bad'}">${perfect ? 'Perfect' : `${q.gotLines.length + q.gotNbrs.length} of ${q.lines.length + q.nbrs.length}${q.wrongLines.length ? `, ${q.wrongLines.length} wrong line${q.wrongLines.length > 1 ? 's' : ''}` : ''}. Missed ones are dashed.`}</div>`;
    }
    el.innerHTML = `<button class="back" id="qend">‹ End round</button><div class="qprog">${prog}</div>
      <div class="qcard"><div class="kicker">Zone ${esc(st.zone)}</div><div class="station">${esc(q.name)}</div>
        <div class="group ${q.phase === 'lines' && !q.revealed ? 'active' : ''}"><div class="ghead"><span>${q.phase === 'lines' && !q.revealed ? 'Tap every line it is on' : 'Lines'}</span><span>${q.phase === 'lines' && !q.revealed ? `${q.picked.length} picked` : `${q.gotLines.length} / ${q.lines.length}`}</span></div><div class="chips">${lineChips || '<span class="chip ph">?</span>'}</div></div>
        ${q.phase === 'lines' && !q.revealed ? `<div class="btnrow" style="margin-top:16px"><button class="btn ghost" id="qgive2">Give up</button><button class="btn" id="qcheck" ${q.picked.length ? '' : 'disabled'}>Check lines</button></div>` : `<div class="group ${q.phase === 'nbrs' && !q.revealed ? 'active' : ''}"><div class="ghead"><span>Neighbours</span><span>${q.gotNbrs.length} / ${q.nbrs.length}</span></div><div class="chips">${nbrChips || '<span class="chip ph">?</span>'}</div></div>`}
        ${result}</div>
      ${q.revealed ? `<button class="btn" id="qnext">${r.results.length >= ROUND ? 'See score' : 'Next station'}</button>` : ''}
      ${q.phase === 'nbrs' && !q.revealed ? '' : '<div style="height:130px"></div>'}`;
    $('#qend').onclick = () => {
      const prev = this.round; this.round = null; this.render();
      toast('Round ended', { label: 'Undo', run: () => { this.round = prev; this.render(); } });
    };
    if (q.phase === 'lines' && !q.revealed) {
      this.closeBar();
      el.querySelectorAll('.chip.pick').forEach(b => b.onclick = () => {
        const n = b.dataset.l; q.picked = q.picked.includes(n) ? q.picked.filter(x => x !== n) : [...q.picked, n]; this.render();
      });
      $('#qcheck').onclick = () => this.checkLines();
      $('#qgive2').onclick = () => { this.checkLines(); this.finish(); };
      return;
    }
    if (q.revealed) { this.closeBar(); $('#qnext').onclick = () => this.next(); $('#qnext').focus(); return; }
    this.openBar();
    schedulePin();
  },
  openBar() {
    const q = this.round.q;
    let bar = $('#quizBar');
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'quizBar'; bar.className = 'answerbar inline';
      bar.innerHTML = `<div class="inrow"><input id="qin" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="go"></div>
        <div class="tools"><button id="qskip"></button><span id="qmsg" class="qmsg" role="status"></span><button id="qgive">Give up</button></div>`;
      $('#tab-quiz').appendChild(bar);
      const input = $('#qin');
      input.addEventListener('keydown', e => { if (e.key === 'Enter') this.submit(input.value, true); });
      input.addEventListener('input', () => { $('#qmsg').textContent = ''; this.submit(input.value, false); });
      $('#qskip').addEventListener('pointerdown', e => { e.preventDefault(); this.skipPhase(); });
      $('#qgive').addEventListener('pointerdown', e => { e.preventDefault(); this.finish(); });
    }
    $('#qin').placeholder = 'Type a neighbouring station';
    $('#qskip').textContent = 'Done';
    if (document.activeElement?.id !== 'qin') $('#qin').focus({ preventScroll: true });
  },
  closeBar() { $('#quizBar')?.remove(); document.body.classList.remove('kbd-open'); },
  submit(text, enter) {
    const q = this.round.q, input = $('#qin');
    {
      const left = q.nbrs.filter(n => !q.gotNbrs.includes(n));
      const m = enter ? matchStation(text, left) : autoAccept(text, left);
      if (m) {
        q.gotNbrs.push(m); q.fresh = m; input.value = '';
        if (q.gotNbrs.length === q.nbrs.length) return this.finish();
        return this.render();
      }
      if (enter && text.trim()) {
        const any = matchStation(text, Object.keys(NET.stations));
        // Shown under the answer box, not as a toast over the station name.
        $('#qmsg').textContent = any ? (q.gotNbrs.includes(any) ? 'Already got that one' : `${base(any)} isn't a neighbour`) : 'Not a station name. Check the spelling';
        shake($('#quizBar')); input.select();
      }
    }
  },
  skipPhase() { this.finish(); },
  checkLines() {
    const q = this.round.q;
    q.gotLines = q.lines.filter(l => q.picked.includes(l));
    q.wrongLines = q.picked.filter(l => !q.lines.includes(l));
    q.phase = 'nbrs'; this.render();
  },
  perfect: q => q.gotLines.length === q.lines.length && !q.wrongLines.length && q.gotNbrs.length === q.nbrs.length,
  finish() {
    const r = this.round, q = r.q; if (q.revealed) return;
    q.revealed = true;
    const ok = this.perfect(q);
    r.results.push(ok); q.members.forEach(m => review(m, ok));
    const k = qkey(q.s); if (ok && !S.qm[k]) r.gained = (r.gained || 0) + 1; if (ok) S.qm[k] = 1; else delete S.qm[k]; save();
    this.render();
  },
};

/* ---------- MAP ---------- */
const MapTab = {
  dirty: true, vb: null, sel: null, peek: false,
  layout() {
    // Positions come from tools/layout.py (our own tube-style schematic).
    const P = {}; let maxX = 0, maxY = 0;
    for (const [n, st] of Object.entries(NET.stations)) { P[n] = [st.x + 40, st.y + 40]; maxX = Math.max(maxX, st.x); maxY = Math.max(maxY, st.y); }
    this.P = P; this.W = maxX + 80; this.H = maxY + 80;
  },
  build() {
    if (!this.P) this.layout();
    const P = this.P, lines = visibleLines(), W = 3.2;
    const edges = new Map();
    for (const l of lines) for (const seg of l.segments) for (let i = 0; i < seg.length - 1; i++) {
      const k = [seg[i], seg[i + 1]].sort().join('|'); if (!edges.has(k)) edges.set(k, []);
      if (!edges.get(k).includes(l.name)) edges.get(k).push(l.name);
    }
    let paths = '';
    for (const [k, ls] of edges) {
      const [a, b] = k.split('|'), [x1, y1] = P[a], [x2, y2] = P[b];
      const len = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
      ls.forEach((ln, i) => { const o = (i - (ls.length - 1) / 2) * W;
        paths += `<line x1="${(x1 + nx * o).toFixed(1)}" y1="${(y1 + ny * o).toFixed(1)}" x2="${(x2 + nx * o).toFixed(1)}" y2="${(y2 + ny * o).toFixed(1)}" stroke="${colour(ln)}" stroke-width="${W}" stroke-linecap="round"/>`; });
    }
    let dotsSvg = '', labels = '';
    for (const n of Object.keys(IDX.lines)) {
      const [x, y] = P[n], st = NET.stations[n], named = isNamed(n);
      const inter = IDX.lines[n].size > 1, r = inter ? 4.2 : 3;
      dotsSvg += `<g class="st" data-s="${esc(n)}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="14" fill="transparent"/><circle class="ring ${!st.core ? 'out' : named ? 'named' : ''}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}"/></g>`;
      if (!st.core || named || this.peek) labels += `<text class="lbl ${!named && st.core ? 'peek' : ''}" x="${(x + (st.lx ?? 6)).toFixed(1)}" y="${(y + (st.ly ?? 3)).toFixed(1)}">${esc(base(n))}</text>`;
    }
    return `<g>${paths}</g><g>${dotsSvg}</g><g>${labels}</g>`;
  },
  render() {
    const el = $('#tab-map');
    const pool = Object.keys(IDX.lines).filter(s => NET.stations[s].core), named = new Set(pool.filter(isNamed).map(base)).size;
    if (!el.firstChild || this.dirty) {
      if (!this.vb) { this.layout(); const [cx, cy] = this.P['Oxford Circus'] || [this.W / 2, this.H / 2]; this.vb = { x: cx - 150, y: cy - 200, w: 300, h: 400 }; }
      el.innerHTML = `<div class="mapwrap"><svg id="msvg" xmlns="http://www.w3.org/2000/svg">${this.build()}</svg></div>
        <div class="maphud"><span class="pill" id="mcount"></span><span class="hud-grow"></span><button class="pill btnp" id="mpeek"></button><button class="pill btnp" id="mreset">Reset</button></div>`;
      this.dirty = false; this.bind();
    }
    $('#mcount').textContent = named ? `${named} / ${new Set(pool.map(base)).size} named` : 'Tap a dot to name it';
    $('#mpeek').textContent = this.peek ? 'Hide names' : 'Peek';
    this.applyVB();
  },
  applyVB() {
    const svg = $('#msvg'); if (!svg) return;
    const r = svg.getBoundingClientRect(), v = this.vb;
    // keep aspect ratio of the screen
    if (r.width && r.height) { const asp = r.width / r.height; const cx = v.x + v.w / 2, cy = v.y + v.h / 2; v.h = v.w / asp; v.y = cy - v.h / 2; v.x = cx - v.w / 2; }
    svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`);
  },
  bind() {
    const svg = $('#msvg'), pts = new Map(); let start = null, moved = false, hist = [], anim = 0;
    const toSvg = (cx, cy) => { const r = svg.getBoundingClientRect(); return [this.vb.x + (cx - r.left) / r.width * this.vb.w, this.vb.y + (cy - r.top) / r.height * this.vb.h]; };
    const zoom = (f, cx, cy) => {
      const v = this.vb, nw = Math.min(Math.max(v.w * f, 120), fitW()); f = nw / v.w;
      const [px, py] = toSvg(cx, cy); v.x = px - (px - v.x) * f; v.y = py - (py - v.y) * f; v.w *= f; v.h *= f; this.applyVB();
    };
    // How far the view centre is past the map's edges (0 when inside).
    // Most zoomed-out view: the whole map just fits the screen (plus a small margin).
    const fitW = () => { const r = svg.getBoundingClientRect(), asp = r.width / r.height || 0.6; return Math.max(this.W, this.H * asp) * 1.05; };
    // How far the view has gone past the map (0 when fine). If the view is bigger than the map on an
    // axis, the map stays centred on that axis; otherwise the view's edges can't pass the map's edges.
    const axis = (pos, size, total) => size >= total ? pos - (total - size) / 2 : pos < 0 ? pos : pos + size > total ? pos + size - total : 0;
    const over = () => { const v = this.vb; return [axis(v.x, v.w, this.W), axis(v.y, v.h, this.H)]; };
    const stop = () => { cancelAnimationFrame(anim); anim = 0; };
    // After release: glide with the finger's speed (decaying), then ease back inside the edges.
    const glide = (vx, vy) => {
      let last = performance.now();
      const step = now => {
        const dt = Math.min(32, now - last); last = now;
        const decay = Math.pow(0.998, dt), r = svg.getBoundingClientRect(), k = this.vb.w / r.width;
        const [ox, oy] = over();
        vx *= ox ? decay * 0.9 : decay; vy *= oy ? decay * 0.9 : decay;
        this.vb.x -= vx * dt * k + ox * 0.15; this.vb.y -= vy * dt * k + oy * 0.15;
        this.applyVB();
        const [nx, ny] = over();
        if (Math.hypot(vx, vy) > 0.02 || Math.hypot(nx, ny) > 0.5) anim = requestAnimationFrame(step); else anim = 0;
      };
      if (REDUCED.matches) { const [ox, oy] = over(); this.vb.x -= ox; this.vb.y -= oy; this.applyVB(); return; }
      anim = requestAnimationFrame(step);
    };
    svg.addEventListener('pointerdown', e => {
      stop(); // grabbing the map stops any glide instantly
      svg.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 1) { start = { x: e.clientX, y: e.clientY, t: Date.now(), target: e.target.closest('.st') }; moved = false; hist = [[e.clientX, e.clientY, e.timeStamp]]; }
    });
    svg.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      const prev = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
      const r = svg.getBoundingClientRect();
      if (pts.size === 1) {
        if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) moved = true;
        hist.push([e.clientX, e.clientY, e.timeStamp]); if (hist.length > 5) hist.shift();
        if (moved) {
          // 1:1 tracking inside the map; resistance past the edges (rubber band)
          const [ox, oy] = over(), rx = ox ? 0.4 : 1, ry = oy ? 0.4 : 1;
          this.vb.x -= (e.clientX - prev[0]) / r.width * this.vb.w * rx; this.vb.y -= (e.clientY - prev[1]) / r.height * this.vb.h * ry; this.applyVB();
        }
      } else if (pts.size === 2) {
        moved = true; hist = [];
        const [a, b] = [...pts.values()], other = a === pts.get(e.pointerId) ? b : a;
        const dPrev = Math.hypot(prev[0] - other[0], prev[1] - other[1]), dNow = Math.hypot(e.clientX - other[0], e.clientY - other[1]);
        if (dPrev > 0) zoom(dPrev / dNow, (e.clientX + other[0]) / 2, (e.clientY + other[1]) / 2);
      }
    });
    const up = e => {
      pts.delete(e.pointerId);
      if (pts.size === 0 && start && !moved && start.target) this.ask(start.target.dataset.s);
      if (pts.size === 0) {
        let vx = 0, vy = 0;
        if (moved && hist.length > 1) { const [x0, y0, t0] = hist[0], [x1, y1, t1] = hist[hist.length - 1], dt = Math.max(1, t1 - t0);
          if (e.timeStamp - t1 < 80) { vx = (x1 - x0) / dt; vy = (y1 - y0) / dt; } }
        if (moved) glide(vx, vy);
        start = null;
      }
    };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    svg.addEventListener('wheel', e => { e.preventDefault(); stop(); zoom(Math.exp(e.deltaY * 0.002), e.clientX, e.clientY); }, { passive: false });
    $('#mpeek').onclick = () => { this.peek = !this.peek; this.dirty = true; this.render(); };
    $('#mreset').onclick = () => {
      const prev = S.mapNamed; if (!Object.keys(prev).length) return;
      S.mapNamed = {}; save(); this.dirty = true; this.render();
      toast('Map cleared', { label: 'Undo', run: () => { S.mapNamed = prev; save(); this.dirty = true; this.render(); } });
    };
    window.addEventListener('resize', () => this.applyVB());
  },
  select(n) {
    document.querySelectorAll('#msvg .ring.sel').forEach(c => c.classList.remove('sel'));
    this.sel = n; if (!n) return;
    const g = [...document.querySelectorAll('#msvg .st')].find(g => g.dataset.s === n); g?.querySelector('.ring').classList.add('sel');
  },
  ask(n) {
    const st = NET.stations[n];
    if (!st.core) { toast(`${base(n)} is outside zone 2`); return; }
    if (isNamed(n)) { toast(`${base(n)} · ${[...IDX.lines[n]].join(', ')}`); return; }
    this.select(n);
    const chips = [...IDX.lines[n]].map(l => `<span class="chip"><i style="background:${colour(l)}"></i>${esc(l)}</span>`).join('');
    openSheet(`<h3>Which station is this?</h3><div class="muted small">Zone ${esc(st.zone)} · lines:</div><div class="chips" style="margin-top:6px">${chips}</div>
      <div class="inrow"><input id="min" placeholder="Station name" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="go"></div>
      <div class="btnrow"><button class="btn ghost" id="mshow">Show me</button><button class="btn" id="mok">Check</button></div>`);
    const input = $('#min'); setTimeout(() => input.focus({ preventScroll: true }), 50);
    const check = () => {
      if (matchStation(input.value, [n])) {
        const before = mapDoneLines();
        S.mapNamed[base(n)] = 1; save(); review(n, true); closeSheet(); this.dirty = true; this.render();
        const fresh = mapDoneLines().filter(l => !before.includes(l));
        if (fresh.length) celebrate(fresh); else toast(`✓ ${base(n)}`);
      }
      else { shake($('#sheet')); input.select(); }
    };
    input.addEventListener('keydown', e => { if (e.key === 'Enter') check(); });
    $('#mok').onclick = check;
    $('#mshow').onclick = () => { review(n, false); toast(base(n)); input.value = base(n); input.focus(); };
  },
};


/* ---------- map: line complete celebration ---------- */
// A line is complete on the map when every one of its zone 1-2 stations is named. A station is one
// dot however many lines it is on, so naming Bank counts for every line through Bank.
function mapDoneLines() { return visibleLines().filter(l => lineCore(l).every(isNamed)).map(l => l.name); }
const learntCount = name => (S.learnt[name] || []).length;
function celebrate(names, text = {}) {
  document.querySelector('.celebrate')?.remove();
  const c = colour(names[0]);
  const title = esc(text.title || (names.length === 1 ? `${names[0]} complete` : `${names.length} lines complete`));
  const sub = esc(text.sub || (names.length === 1 ? `Every station named: ${lineCore(lineOf(names[0])).length} of ${lineCore(lineOf(names[0])).length}` : names.join(' · ')));
  const count = esc(text.count || `${mapDoneLines().length} of ${visibleLines().length} lines done on the map`);
  const dots = REDUCED.matches ? '' : Array.from({ length: 18 }, (_, i) => {
    const a = i / 18 * Math.PI * 2, d = 120 + (i % 3) * 40;
    return `<i style="--x:${Math.round(Math.cos(a) * d)}px;--y:${Math.round(Math.sin(a) * d)}px;background:${colour(names[i % names.length])};animation-delay:${(i % 3) * 30}ms"></i>`;
  }).join('');
  const el = document.createElement('div');
  el.className = 'celebrate'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); 
  el.style.setProperty('--lc', c); el.style.setProperty('--fg', fg(c));
  el.innerHTML = `<div class="cel-burst">${dots}</div>
    <svg class="cel-check" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="28"/><path d="M17 29l7 7 15-15"/></svg>
    <div class="cel-title">${title}</div><div class="cel-sub">${sub}</div>
    <div class="cel-count">${count}</div>
    <button class="btn cel-btn">Keep going</button>`;
  el.setAttribute('aria-label', el.querySelector('.cel-title').textContent);
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add('in'));
  // Ignore taps/keys in the first 400ms: the Enter that named the station would otherwise close it at once.
  const opened = performance.now();
  const close = () => { if (performance.now() - opened < 400) return; el.classList.remove('in'); el.classList.add('out'); setTimeout(() => el.remove(), 200); };
  el.addEventListener('click', close);
  el.querySelector('.cel-btn').focus({ preventScroll: true });
}

/* ---------- resume after iPhone closes the app ---------- */
// Home-screen apps get killed in the background. Keep the open test or round and the tab, and put the
// user straight back there (within 12 hours).
const SESSION = 'tubetrainer.session';
const toJSON = (k, v) => v instanceof Set ? { __set: [...v] } : v;
const fromJSON = (k, v) => v && v.__set ? new Set(v.__set) : v;
function saveSession() {
  try { localStorage.setItem(SESSION, JSON.stringify({ t: Date.now(), og: S.og, tab: current, learn: Learn.view, quiz: Quiz.round }, toJSON)); } catch {}
}
function restoreSession() {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION) || 'null', fromJSON);
    if (!s || Date.now() - s.t > 12 * 36e5 || s.og !== S.og) return 'learn';
    if (s.learn && lineOf(s.learn.line)) Learn.view = s.learn;
    if (s.quiz) Quiz.round = s.quiz;
    return titles[s.tab] ? s.tab : 'learn';
  } catch { return 'learn'; }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveSession(); });
window.addEventListener('pagehide', saveSession);

/* ---------- boot ---------- */
renderOg(); renderStreak(); showTab(restoreSession());
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
window.__tt = { S, IDX: () => IDX, matchStation, autoAccept, matchLine, Quiz, Learn, MapTab };
})();
