// SUMO QUBES site. The address follows the state:
//   (none) or #planet   the planet from far
//   #home #news #fighters #town #seasons #factory   standing on a face
//   #news/<slug>   an article          #news-list   every story
//   #season/<id>   a season            #about #rules #support #legal #menu #fame-pass #archive #hall   panels
// Back and forward in the browser walk through these.
import { FACES, ORDER } from './faces.js';
import { FIGHTERS } from './qubes.js';
import { loadArticles, esc, titleHtml, plainTitle, excerpt, day, clean } from './news.js';

const PLAY_URL = 'https://sumoqubes-br.sumoqubes.workers.dev/';
const PANELS = ['about', 'rules', 'support', 'legal', 'menu', 'fame-pass', 'archive', 'hall', 'factory-info', 'news-list'];
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const params = new URLSearchParams(location.search);
const STILL = params.has('still');            // screenshots: no animation loop
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || params.has('reduce');
const body = document.body;

$$('.js-play').forEach((a) => { a.href = PLAY_URL; });
$$('[data-company]').forEach((el) => el.append($('#company').content.cloneNode(true)));

// ---------- sound effects only, no music; nothing plays before the first tap ----------
const SFX = { shove: 'sfx_attack', hit: 'sfx_attack', ringout: 'sfx_heavy_attack', boom: 'sfx_heavy_attack', land: 'sfx_dodge', turn: 'sfx_dodge', select: 'UI_button_sound', paper: 'UI_button_sound', win: 'sq_victory' };
let audio = null, soundOn = true;
const buffers = new Map();
try { soundOn = localStorage.getItem('sq-site-sound') !== 'off'; } catch { /* storage blocked */ }
const soundBtn = $('#sound');
const paintSound = () => { soundBtn.setAttribute('aria-pressed', String(soundOn)); soundBtn.title = soundOn ? 'Sound on' : 'Sound off'; };
paintSound();
function unlock() {
  if (!audio) {
    try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    new Set(Object.values(SFX)).forEach((n) => fetch(`assets/audio/${n}.mp3`).then((r) => r.arrayBuffer()).then((b) => audio.decodeAudioData(b)).then((buf) => buffers.set(n, buf)).catch(() => {}));
  }
  if (audio.state === 'suspended') audio.resume().catch(() => {});
}
function sfx(kind, rate = 1, vol = 0.6) {
  if (!soundOn || !audio) return;
  const buf = buffers.get(SFX[kind]);
  if (!buf) return;
  const src = audio.createBufferSource(), gain = audio.createGain();
  src.buffer = buf; src.playbackRate.value = rate; gain.gain.value = vol;
  src.connect(gain).connect(audio.destination);
  src.start();
}
soundBtn.addEventListener('click', () => {
  soundOn = !soundOn; paintSound(); unlock();
  try { localStorage.setItem('sq-site-sound', soundOn ? 'on' : 'off'); } catch { /* storage blocked */ }
  sfx('select');
});
addEventListener('pointerdown', unlock, { once: true });
addEventListener('keydown', unlock, { once: true });

// ---------- comic bursts ----------
const fx = $('#fx');
function burst(text, x, y, { s = 48, c = '#8e4cdc', cls = '' } = {}) {
  if (reduce) return;
  const el = document.createElement('div');
  el.className = `burst ${cls}`;
  el.textContent = text;
  el.style.cssText = `left:${x}px;top:${y}px;--s:${s}px;--c:${c};--r:${(Math.random() * 14 - 7).toFixed(1)}deg`;
  fx.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
  setTimeout(() => el.remove(), 2000);
}

// ---------- content: news, fighters, seasons, hall of fame ----------
const articlesP = loadArticles();
const champsP = fetch('hall-of-fame.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : [])).then((d) => (Array.isArray(d) ? d : [])).catch(() => []);
let articles = [];
articlesP.then((list) => {
  articles = list;
  $('#story-list').innerHTML = list.length
    ? list.map((a) => `<li><a href="#news/${encodeURIComponent(a.slug)}">${titleHtml(a.title)}</a></li>`).join('')
    : '<li>The presses are quiet. Check back soon.</li>';
  $('#news-grid').innerHTML = list.map((a) => `
    <a href="#news/${encodeURIComponent(a.slug)}">
      <figure>${a.image ? `<img src="${esc(a.image)}" alt="" loading="lazy">` : ''}</figure>
      <b>${titleHtml(a.title)}</b><small>${esc(day(a.date))}</small>
      <p>${esc(a.subheader || excerpt(a.content, 100))}</p>
    </a>`).join('');
  route();
});
champsP.then((list) => {
  if (!list.length) return;
  $('#hall-body').innerHTML = `<ul class="champs">${list.map((c) => `<li>${esc(c.name)}<br><small>${esc(c.title || '')} ${esc(c.date || '')}</small></li>`).join('')}</ul>`;
});
$('#fighter-list').innerHTML = FIGHTERS.map((f) => `<li><button type="button" data-fighter="${f.id}">${esc(f.name)}</button></li>`).join('');
function showFighter(f) {
  $('#fc-name').textContent = f.name;
  $$('#fighter-list button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.fighter === f.id)));
}
showFighter(FIGHTERS[0]);
$('#fighter-list').addEventListener('click', (e) => {
  const b = e.target.closest('[data-fighter]');
  if (!b) return;
  stage?.selectFighter(b.dataset.fighter);
  if (!stage) showFighter(FIGHTERS.find((f) => f.id === b.dataset.fighter));
});

// Lucha and QLOW are announced, not built. QLOW (Qubic Ladies of Wrestling) is a working title.
const SEASONS = {
  alpha: { name: 'Season Alpha', tag: 'Playing now', color: '#00a8e0', about: 'The season you can play right now: the classic sumo ring, the seven Qubes, shoves and ring outs.', open: true },
  lucha: { name: 'Lucha', tag: 'Special edition #1 · coming soon', color: '#da2f6a', about: 'The ring goes lucha libre: masks, capes and high-flying flair.' },
  qlow: { name: 'QLOW', tag: 'Special edition #2 · coming soon', color: '#8b3fbf', about: 'Qubic Ladies of Wrestling (working title): belts, spotlights and big entrances.' },
};

// ---------- panels ----------
const panels = $('#panels');
let lastFocus = null;
function showPanel(id) {
  $$('.panel', panels).forEach((p) => { p.hidden = p.id !== `p-${id}`; });
  if (panels.hidden) lastFocus = document.activeElement;
  panels.hidden = false;
  body.classList.add('panel-open');
  const p = $(`#p-${id}`);
  p.scrollTop = 0;
  $('.close', p)?.focus({ preventScroll: true });
}
function hidePanels() {
  if (panels.hidden) return;
  panels.hidden = true;
  body.classList.remove('panel-open');
  lastFocus?.focus?.({ preventScroll: true });
}
function openArticle(slug) {
  const a = articles.find((x) => x.slug === slug);
  if (!a) return false;
  $('#reader-title').innerHTML = titleHtml(a.title);
  $('#reader-sub').textContent = a.subheader || '';
  $('#reader-date').textContent = day(a.date);
  const im = $('#reader-img');
  im.parentElement.hidden = !a.image;
  if (a.image) im.src = a.image;
  $('#reader-body').innerHTML = clean(a.content);
  document.title = `${plainTitle(a.title)} · SUMO QUBES`;
  showPanel('reader');
  sfx('paper', 1, 0.5);
  return true;
}
function openSeason(id) {
  const s = SEASONS[id];
  if (!s) return false;
  $('#season-body').innerHTML = `
    <div class="season-cover" style="--c:${s.color}"><h2 class="ptitle" id="season-title">${esc(s.name)}</h2><p>${esc(s.tag)}</p></div>
    <p>${esc(s.about)}</p>
    <p>Every Fame Pass item is cosmetic. Nothing you unlock gives an advantage in the fight.</p>
    ${s.open ? `<p><a class="cta" href="${PLAY_URL}" target="_blank" rel="noopener">Play Now!</a></p>`
             : '<p>Hear it first on <a href="https://discord.gg/dDKCuJZM" target="_blank" rel="noopener">Discord</a>.</p>'}`;
  showPanel('season');
  return true;
}
panels.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closePanel(); });
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (!panels.hidden) closePanel(); else if (face) nav('#planet'); return; }
  if (!panels.hidden || e.target.closest?.('input,textarea,select')) return;
  if (face && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) step(e.key === 'ArrowRight' ? 1 : -1);
});
// Closing a panel goes back to the face (or the planet) it was opened from.
function closePanel() { nav(face ? `#${face}` : '#planet'); }

// ---------- routing ----------
let face = null;            // the face we stand on, or null for the far view
let stage = null;
const nav = (hash) => { if (location.hash !== hash) location.hash = hash; else route(); };
function step(dir) {
  const i = ORDER.indexOf(face || 'home');
  nav(`#${ORDER[(i + dir + ORDER.length) % ORDER.length]}`);
}
function setFace(f, opts) {
  face = f;
  body.classList.toggle('is-face', !!f);
  body.classList.toggle('is-far', !f);
  $('#out').hidden = !f;
  const i = ORDER.indexOf(f || 'home');
  const prev = FACES[ORDER[(i + ORDER.length - 1) % ORDER.length]], next = FACES[ORDER[(i + 1) % ORDER.length]];
  $('#edge-prev b').textContent = prev.name; $('#edge-prev').setAttribute('aria-label', `Go to ${prev.name}`);
  $('#edge-next b').textContent = next.name; $('#edge-next').setAttribute('aria-label', `Go to ${next.name}`);
  if (!stage) return;
  if (reduce && !opts?.instant) {
    // Reduced motion: no camera travel; a short fade, then the new place.
    fade.classList.add('on');
    setTimeout(() => { stage.go(f, { instant: true }); fade.classList.remove('on'); }, 180);
  } else stage.go(f, opts);
}
const fade = document.createElement('div');
fade.className = 'fade';
body.appendChild(fade);

function route(opts) {
  const h = decodeURIComponent(location.hash.slice(1));
  const [head, rest] = [h.split('/')[0], h.split('/').slice(1).join('/')];
  document.title = 'SUMO QUBES';
  if (FACES[head] || head === 'planet' || head === '') {
    hidePanels();
    if (head === 'news' && rest) { setFace('news', opts); if (!openArticle(rest) && articles.length) nav('#news'); return; }
    setFace(FACES[head] ? head : null, opts);
    if (FACES[head]) document.title = `${FACES[head].name} · SUMO QUBES`;
    return;
  }
  if (head === 'season') { if (!face) setFace('seasons', opts); openSeason(rest); return; }
  if (PANELS.includes(head)) { if (opts?.first) setFace(null, opts); showPanel(head === 'factory-info' ? 'factory' : head); return; }
  setFace(null, opts);
}
addEventListener('hashchange', () => route());

$('#out').addEventListener('click', () => nav('#planet'));
$('#menu-btn').addEventListener('click', () => nav('#menu'));
$('#edge-prev').addEventListener('click', () => step(-1));
$('#edge-next').addEventListener('click', () => step(1));

// ---------- the world ----------
const hooks = {
  sfx, burst, unlock,
  articles: articlesP, champs: champsP,
  openArticle: (slug) => nav(`#news/${encodeURIComponent(slug)}`),
  openNewsList: () => nav('#news-list'),
  openSeason: (id) => nav(`#season/${id}`),
  openPanel: (id) => nav(`#${id === 'factory' ? 'factory-info' : id}`),
  openLink: (href) => { window.open(href, '_blank', 'noopener'); },
  onFighter: (f) => showFighter(f),
  // Taps on the planet (and swipes) choose a face: put it in the address.
  goFace: (f) => nav(f ? `#${f}` : '#planet'),
  onLanded() {
    sfx('boom', 0.55, 1);
    burst('BOOM!', innerWidth / 2, innerHeight * 0.55, { cls: 'boom', c: '#f94802' });
    if (!reduce) { $('#world').classList.add('shake'); setTimeout(() => $('#world').classList.remove('shake'), 500); }
    body.classList.remove('is-intro');
  },
};

function webgl() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

async function boot() {
  const firstHash = location.hash.slice(1);
  if (!webgl() || params.has('nogl')) { body.classList.add('no-gl'); body.classList.remove('is-intro'); route({ first: true }); return; }
  await document.fonts.load('40px Porkys').catch(() => {});
  try {
    const { createStage } = await import('./stage.js');
    stage = await createStage({ canvas: $('#world'), skyEl: $('#sky'), hooks, reduce, still: STILL });
  } catch (e) {
    console.warn('[site] 3D off', e);
    body.classList.add('no-gl'); body.classList.remove('is-intro');
    route({ first: true });
    return;
  }
  window.sq = stage; // for the screenshot script
  if (STILL) { body.classList.remove('is-intro'); document.documentElement.dataset.ready = '1'; return; }
  stage.start();
  // Landing from a link to a place, or with reduced motion: no intro, straight there.
  if (firstHash || reduce) {
    stage.drop(true);
    body.classList.remove('is-intro');
    route({ first: true, instant: true });
    return;
  }
  const intro = $('#intro');
  intro.focus({ preventScroll: true });
  const drop = () => {
    if (intro.classList.contains('dropping')) return;
    intro.classList.add('dropping');
    unlock();
    stage.drop();
  };
  intro.addEventListener('click', drop);
  intro.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); drop(); } });
}
boot();
