import '@fontsource/baloo-2/latin-600.css';
import '@fontsource/baloo-2/latin-800.css';
import './style.css';
import { Sound } from './audio';
import { APP, BPM, READY_SEC, REST_CHOICES, UNLOCKS, type UnlockId } from './config';
import { canStayAwake, installed, installEvent, isAndroid, isApple, isWeChat, reducedMotion, stayAwake, watchUpdates } from './device';
import { Engine, type SetResult } from './engine';
import { TEXT } from './i18n';
import { CHEER, IDLE, SLEEP, WAVE, type Move } from './moves';
import { loopSec, standard } from './program';
import { Stage } from './stage';
import { fromCode, Store, toCode } from './store';
import { canRest, card, localDate, offsetOf, stampFor, streak, unlocked, weekOf, type Stamp } from './streak';

declare const __VERSION__: string;
const $ = <T extends Element = HTMLElement>(q: string, root: ParentNode = document) => root.querySelector<T>(q)!;
const clock = () => performance.now() / 1000;

const store = new Store(navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en');
const set = store.data.settings;
const sound = new Sound(); sound.on = set.sound; sound.music = set.music;
const t = () => TEXT[set.lang];
const total = () => card(store.data.stamps).total;
const wearing = (u: UnlockId) => unlocked(total()).includes(u) && !set.off.includes(u);
const stage = new Stage($<HTMLCanvasElement>('#stage'), { has: wearing });
const app = $('#app'), dialogs = $('#dialogs');
const plan = standard();

type Screen = 'home' | 'session' | 'finish';
let screen: Screen = 'home';
let engine: Engine | null = null;
let greetUntil = clock() + 3;

const FISH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12c3-5 7-6 10-6 4 0 6.500 2.500 8 4.500L23 7v10l-3-3.500C18.500 15.500 16 18 12 18c-3 0-7-1-10-6z" fill="#33104f"/><circle cx="7.500" cy="11" r="1.500" fill="#ffe14a"/></svg>';
const esc = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const name = (m: Move) => (set.lang === 'zh' ? m.zh : m.en), other = (m: Move) => (set.lang === 'zh' ? m.en : m.zh);

/* ---------- shared pieces ---------- */
function cardHtml(fresh = false) {
  const c = card(store.data.stamps), used = c.slots.filter(Boolean).length;
  return `<div class="status"><h2>${t().card(c.number)}</h2><span class="soft">${t().of(used)}</span></div>
    <div class="card" role="img" aria-label="${esc(t().of(used))}">${c.slots.map((s, i) => {
      const goal = c.number === 1 && UNLOCKS.some(u => u.at === i + 1);
      return s ? `<span class="${s.kind}${fresh && i === used - 1 ? ' new' : ''}">${FISH}</span>` : `<span class="${goal ? 'goal' : ''}">${i + 1}</span>`;
    }).join('')}</div>`;
}
function weekHtml(today: string) {
  const by = new Map(store.data.stamps.map(s => [s.date, s.kind]));
  return `<div class="week">${weekOf(today).map((d, i) => { const k = by.get(d); return `<div class="${d === today ? 'now' : ''}">${t().week[i]}<i class="${k ?? ''}">${k === 'rest' ? 'zz' : k ? '✓' : ''}</i></div>`; }).join('')}</div>`;
}
function paint(html: string) { app.innerHTML = html; document.documentElement.lang = set.lang === 'zh' ? 'zh-CN' : 'en'; fit(); }
function fit() { const a = app.querySelector('.arena'); if (a) stage.fit(a.getBoundingClientRect()); }

/* ---------- home ---------- */
function home() {
  screen = 'home'; engine = null; sound.hush(0.6); void stayAwake(false);
  const now = new Date(), today = localDate(now), d = store.data, mine = d.stamps.find(s => s.date === today)?.kind, n = streak(d.stamps, today);
  if (d.current && d.current.date !== today) { d.current = null; store.save(); }
  const from = d.current ? d.current.sets.length : 0, canGo = from > 0 && from < plan.length;
  paint(`<section class="screen home">
    <div class="top"><h1>${set.lang === 'zh' ? APP.zh : APP.en}</h1><button id="settings">${t().settings}</button></div>
    <div class="arena"></div>
    <div class="panel">
      ${store.durable ? '' : `<p class="note">${t().noSave}</p>`}
      <div class="status"><b>${n ? t().streak(n) : t().noStreak}</b><span class="soft">${mine === 'full' ? t().full : mine === 'half' ? t().half : mine === 'rest' ? t().resting : t().open}</span></div>
      <button class="go" id="start">${canGo ? t().cont(from + 1) : mine === 'full' ? t().again : t().start}</button>
      ${canGo ? `<button id="fresh">${t().start}</button>` : ''}
      ${weekHtml(today)}
      ${cardHtml()}
      ${canRest(d.stamps, today) ? `<div class="row"><button id="rest">${t().rest}</button><span class="soft" style="flex:1;font-size:15px">${t().restNote}</span></div>` : ''}
    </div></section>`);
  $('#settings').onclick = openSettings;
  $('#start').onclick = () => start(canGo ? from : 0);
  const fresh = app.querySelector<HTMLElement>('#fresh'); if (fresh) fresh.onclick = () => start(0);
  const rest = app.querySelector<HTMLElement>('#rest'); if (rest) rest.onclick = () => { store.addStamps([{ date: today, kind: 'rest', offset: offsetOf(now) }]); home(); };
  applyUpdate();
}

/* ---------- session ---------- */
function start(from: number) {
  if (!installed() && !set.installSeen && (isApple || (isAndroid && installEvent))) return openInstall(from);
  sound.unlock(); void stayAwake(true); void navigator.storage?.persist?.().catch(() => {});
  const d = store.data, now = new Date();
  if (!from || !d.current) d.current = { date: localDate(now), offset: offsetOf(now), startedAt: +now, finishedAt: null, sets: [] };
  store.save();
  engine = new Engine(clock, plan, set.restSec, READY_SEC);
  engine.onSet = (_r, i) => { record(engine!.results); if (i < plan.length - 1) sound.cue('set'); };
  engine.onPhase = p => { if (p === 'work') sound.cue('go'); if (p === 'done') finish(true); else layout(); };
  screen = 'session';
  paint(`<section class="screen session">
    <header><div class="bar" aria-hidden="true">${plan.map(() => '<i></i>').join('')}</div><div class="top"><div><h1 id="title"></h1><p class="soft" id="sub"></p></div><button id="mute"></button></div></header>
    <div class="arena" id="tap"></div>
    <div class="count" id="count"><b></b><span></span></div>
    <div class="row" id="controls"></div>
    <div class="over" id="over" hidden></div></section><p id="say" aria-live="polite" style="position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden"></p>`);
  $('#tap').onclick = pause;
  engine.begin(from, from ? d.current.sets : []);
}
/** Saves after every set and stamps the day as soon as enough sets are finished. */
function record(sets: SetResult[]) {
  const c = store.data.current; if (!c) return;
  const now = new Date(), before = stampFor(c.sets, plan.length), kind = stampFor(sets, plan.length);
  c.sets = [...sets];
  if (kind && !before) { c.date = localDate(now); c.offset = offsetOf(now); } // one session never stamps two dates
  if (kind) store.addStamps([{ date: c.date, kind, offset: c.offset } satisfies Stamp]); else store.save();
}
function layout() {
  if (screen !== 'session' || !engine) return;
  const e = engine, m = e.phase === 'rest' ? e.next!.move : e.set.move, resting = e.phase === 'rest', ready = e.phase === 'ready', target = resting ? e.next! : e.set;
  $('#title').textContent = name(m);
  $('#sub').textContent = ready || resting ? `${ready ? t().ready : t().next} · ${t().target(target.target, m.kind === 'time')}` : `${other(m)} · ${t().move(e.index + 1)}`;
  $('#count span').textContent = ready ? t().ready : resting ? `${t().restTitle}, ${t().restLeft}` : m.kind === 'time' ? t().secs : t().reps;
  $('#controls').innerHTML = `<button class="go" id="pause">${t().pause}</button>${resting ? `<button id="more">${t().more}</button>` : ''}<button id="skip">${resting ? t().skipRest : t().skip}</button>`;
  $('#mute').textContent = set.sound ? t().soundOn : t().soundOff;
  $('#pause').onclick = pause; $('#skip').onclick = () => engine?.skip();
  const more = app.querySelector<HTMLElement>('#more'); if (more) more.onclick = () => engine?.addRest(15);
  $('#mute').onclick = () => { set.sound = !set.sound; sound.setOn(set.sound); store.save(); layout(); };
  $('#say').textContent = resting ? `${t().restTitle}. ${t().next}: ${name(m)}` : `${name(m)}, ${t().target(target.target, m.kind === 'time')}`;
  shown = ''; fit();
}
function pause() {
  if (screen !== 'session' || !engine || engine.hold === 'paused') return;
  engine.pause(); sound.hush(0.25);
  const o = $('#over'); o.hidden = false;
  o.innerHTML = `<h1>${t().paused}</h1><button class="go" id="resume">${t().resume}</button><button id="end">${t().end}</button>`;
  $('#resume').onclick = () => { sound.unlock(); void stayAwake(true); engine!.resume(); o.innerHTML = `<b id="in"></b><p>${t().getSet}</p>`; };
  $('#end').onclick = () => { engine!.stop(); if (engine!.results.length) finish(false); else home(); };
  $('#resume').focus({ preventScroll: true });
}

/* ---------- finish ---------- */
let earned: 'full' | 'half' | null = null;
function finish(whole: boolean) {
  const d = store.data, c = d.current, sets = engine?.results ?? [];
  earned = stampFor(sets, plan.length); const wasFull = d.sessions.some(s => s.date === c?.date && stampFor(s.sets, plan.length) === 'full');
  const now = total(), gift = earned && !wasFull ? UNLOCKS.find(u => u.at === now) : undefined;
  if (c && whole) { d.sessions.push({ ...c, finishedAt: Date.now() }); d.current = null; store.save(); }
  const days = streak(d.stamps, localDate(new Date()));
  engine = null; screen = 'finish'; sound.hush(4); if (earned) sound.cue('finish'); void stayAwake(false);
  paint(`<section class="screen finish">
    <header><h1>${earned === 'full' ? t().finFull : t().finHalf}</h1><p class="soft">${earned === 'full' ? t().finFullSub : earned ? t().finHalfSub : t().finNone}</p></header>
    <div class="arena"></div>
    <div class="panel">${gift ? `<div class="gift"><span>${t().unlocked}</span><b>${t().items[gift.id]}</b></div>` : ''}
      <div class="status"><b>${days ? t().streak(days) : t().noStreak}</b></div>
      ${cardHtml(!!earned)}<button class="go" id="ok">${t().done}</button></div></section>`);
  $('#ok').onclick = home;
}

/* ---------- dialogs ---------- */
function dialog(html: string): HTMLDialogElement {
  dialogs.innerHTML = `<dialog>${html}</dialog>`; const d = $<HTMLDialogElement>('dialog', dialogs);
  d.addEventListener('close', () => { d.remove(); if (screen === 'home') home(); }); d.showModal(); return d;
}
function openSettings() {
  const choice = (id: string, list: [string, string, boolean][]) => `<div class="row">${list.map(([v, l, on]) => `<button data-${id}="${v}" aria-pressed="${on}">${l}</button>`).join('')}</div>`;
  const have = unlocked(total());
  const d = dialog(`<div class="top"><h2>${t().settings}</h2><button id="x">${t().close}</button></div>
    <section><h2>${t().lang}</h2>${choice('lang', [['zh', '中文', set.lang === 'zh'], ['en', 'English', set.lang === 'en']])}</section>
    <section><h2>${t().restLen}</h2>${choice('rest', REST_CHOICES.map(r => [String(r), `${r} s`, set.restSec === r]))}</section>
    <section><h2>${t().sound}</h2>${choice('sound', [['1', t().soundOn, set.sound], ['0', t().soundOff, !set.sound]])}
      <h2>${t().music}</h2>${choice('music', [['1', t().lofi, set.music], ['0', t().noMusic, !set.music]])}<p class="soft">${t().musicNote}</p>${canStayAwake ? '' : `<p class="soft">${t().awake}</p>`}</section>
    <section><h2>${t().outfit}</h2><div class="row">${UNLOCKS.map(u => have.includes(u.id) ? `<button data-item="${u.id}" aria-pressed="${!set.off.includes(u.id)}">${t().items[u.id]}</button>` : '').join('')}</div>
      ${have.length < UNLOCKS.length ? `<p class="soft">${t().items[UNLOCKS[have.length].id]}: ${t().unlockAt(UNLOCKS[have.length].at)}</p>` : ''}</section>
    <section><h2>${t().backup}</h2><p class="soft">${t().backupNote}</p><div class="row"><button id="copy">${t().copy}</button></div>
      <label for="code">${t().paste}</label><textarea id="code" rows="3" autocomplete="off" autocapitalize="off" spellcheck="false" aria-describedby="msg"></textarea>
      <div class="row"><button id="restore">${t().restore}</button></div><p id="msg" aria-live="polite"></p></section>
    <section><p class="soft">${t().version} ${__VERSION__}</p></section>`);
  const msg = $('#msg', d), code = $<HTMLTextAreaElement>('#code', d);
  d.onclick = e => {
    const b = (e.target as Element).closest<HTMLElement>('button'); if (!b) return; const { lang, rest, sound: snd, music, item } = b.dataset;
    if (lang) set.lang = lang as 'zh' | 'en';
    if (rest) set.restSec = +rest;
    if (snd) { set.sound = snd === '1'; sound.setOn(set.sound); }
    if (music) { set.music = music === '1'; sound.setMusic(set.music); }
    if (item) set.off = set.off.includes(item as UnlockId) ? set.off.filter(x => x !== item) : [...set.off, item as UnlockId];
    if (lang || rest || snd || music || item) { store.save(); if (lang) { d.close(); setTimeout(openSettings); } else { b.parentElement!.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', item ? String(!set.off.includes(x.dataset.item as UnlockId)) : String(x === b))); fit(); } }
  };
  $('#x', d).onclick = () => d.close();
  $('#copy', d).onclick = async () => { const text = toCode(store.data.stamps); try { await navigator.clipboard.writeText(text); msg.textContent = t().copied; } catch { code.value = text; code.select(); } };
  $('#restore', d).onclick = () => { const s = fromCode(code.value); if (!s) { msg.textContent = t().badCode; return; } store.addStamps(s); code.value = ''; msg.textContent = t().restored(store.data.stamps.length); };
}
function openInstall(from: number) {
  const d = dialog(`<div style="display:grid;gap:14px"><h2>${t().install}</h2><p>${t().installWhy}</p>
    ${isApple ? `<ol>${t().iosSteps.map(s => `<li>${s}</li>`).join('')}</ol>` : `<button class="go" id="inst">${t().installBtn}</button>`}<button id="any">${t().anyway}</button></div>`);
  const inst = d.querySelector<HTMLElement>('#inst'); if (inst) inst.onclick = () => { void installEvent?.prompt(); d.close(); };
  $('#any', d).onclick = () => { set.installSeen = true; store.save(); d.close(); start(from); };
}
function openWeChat() {
  const d = dialog(`<div style="display:grid;gap:14px"><h2>${t().wechat}</h2><p>${t().wechatSub}</p><button id="look">${t().look}</button></div>`);
  $('#look', d).onclick = () => d.close();
}

/* ---------- frame loop ---------- */
let shown = '';
function frame() {
  const now = clock(), still = reducedMotion(), beat = 60 / BPM;
  let move: Move = IDLE, pos = now / loopSec(IDLE), phase = (now / beat) % 1;
  if (screen === 'home') { move = store.data.stamps.some(s => s.kind === 'rest' && s.date === localDate(new Date())) ? SLEEP : now < greetUntil ? WAVE : IDLE; pos = now / loopSec(move); }
  if (screen === 'finish') { move = earned ? CHEER : IDLE; pos = now / loopSec(move); }
  if (screen === 'session' && engine) {
    engine.tick();
    const e = engine; // finish() may have cleared it
    if (e && screen === 'session') {
      const el = e.elapsed(), left = e.left(), run = e.hold === 'none', target = e.phase === 'rest' ? e.next! : e.set;
      move = target.move; pos = e.phase === 'work' ? el / loopSec(move) : e.phase === 'rest' ? (el * 0.6) / loopSec(move) : 0; phase = (el / beat) % 1;
      if (String(left) !== shown) {
        const box = $('#count'), near = left > 0 && left <= (e.phase === 'work' ? 5 : 3);
        $('b', box).textContent = shown = String(left); box.classList.remove('last'); if (near) { void box.offsetWidth; box.classList.add('last'); if (run) sound.cue('tick'); }
      }
      app.querySelectorAll<HTMLElement>('.bar i').forEach((b, i) => { const r = e.results[i]; b.style.setProperty('--v', r ? '1' : i === e.index && e.phase === 'work' ? String(el / e.duration()) : '0'); b.className = r?.status === 'skipped' ? 'skipped' : ''; });
      const o = $('#over'); if (e.hold === 'countin') { const n = app.querySelector('#in'); if (n) n.textContent = String(Math.ceil(e.countIn())); } else if (run && !o.hidden) o.hidden = true;
      if (run) sound.play(e.phase === 'work' ? 'move' : 'calm', e.phaseStart + (e.phase === 'ready' ? READY_SEC : 0), now);
      stage.draw(move, pos, phase, now);
    }
  }
  if (screen !== 'session') stage.draw(move, still ? 0 : pos, still ? 0 : phase, still ? 0 : now, still);
  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); else if (screen === 'home' && !dialogs.firstChild) home(); });
addEventListener('keydown', e => { if (e.key === ' ' && screen === 'session' && (e.target as Element).tagName !== 'BUTTON') { e.preventDefault(); pause(); } });
new ResizeObserver(fit).observe(document.documentElement);
void document.fonts?.ready.then(fit);
const applyUpdate = watchUpdates(() => screen === 'home' && !dialogs.querySelector('dialog'));
home();
if (isWeChat) openWeChat();
requestAnimationFrame(frame);
setTimeout(() => sound.prepare(), 900);
