import { PHOTOS } from './photos.js';
import { glass } from './glass.js';
import { isUS, languageOf, localize, translator } from './i18n.js';

const $ = (s) => document.querySelector(s);
const store = chrome.storage.local;

const state = {
  bookmarks: [],
  tasks: [],
  timer: { minutes: 25 },
  settings: { name: '', city: null, hidden: [] },
  weather: null,
  ...(await store.get(['bookmarks', 'tasks', 'timer', 'settings', 'weather'])),
};
const lang = languageOf(state.settings);
const t = translator(lang);
const locale = lang === 'tr' ? 'tr-TR' : isUS ? 'en-US' : 'en-GB';
const hour12 = () => (state.settings.clock ?? (isUS ? '12' : '24')) === '12';
const fahrenheit = () => (state.settings.unit ?? (isUS ? 'f' : 'c')) === 'f';
document.documentElement.lang = lang;
localize(document.body, t);
document.documentElement.classList.add('ready');

const save = (key) => store.set({ [key]: state[key] });

function el(tag, props = {}, ...children) {
  const { dataset, ...rest } = props;
  const node = Object.assign(document.createElement(tag), rest);
  Object.assign(node.dataset, dataset);
  node.append(...children);
  return node;
}
function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const use = document.createElementNS(ns, 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.append(use);
  svg.setAttribute('aria-hidden', 'true');
  return svg;
}
const sameDay = (a, b) => a.toDateString() === b.toDateString();

/* ---------- Clock and scene ---------- */

// [hour, sky top, sky middle, horizon, far hill, middle hill, near hill]
const SKY = [
  [0, '#070d1c', '#0f1d38', '#1d3150', '#15263d', '#0e1b2c', '#08111d'],
  [5, '#0d1730', '#24345a', '#5b5672', '#25304a', '#172336', '#0c1522'],
  [7, '#24466f', '#6a7896', '#e2a37c', '#4c5a70', '#293a4b', '#14222e'],
  [10, '#1c5383', '#3d7fa9', '#a5c8d0', '#4b7780', '#2b5357', '#143237'],
  [16, '#1c5383', '#4580a3', '#c2c8ba', '#547880', '#2f5254', '#153035'],
  [18.5, '#26335f', '#74506f', '#e08a5c', '#523f57', '#2e2b40', '#161a29'],
  [20.5, '#0c142b', '#1f2a4c', '#4b4463', '#202a44', '#141e31', '#0a131f'],
  [24, '#070d1c', '#0f1d38', '#1d3150', '#15263d', '#0e1b2c', '#08111d'],
];
const mix = (a, b, t) => '#' + [1, 3, 5].map((i) => {
  const x = parseInt(a.slice(i, i + 2), 16);
  const y = parseInt(b.slice(i, i + 2), 16);
  return Math.round(x + (y - x) * t).toString(16).padStart(2, '0');
}).join('');

function paintScene(now) {
  const h = now.getHours() + now.getMinutes() / 60;
  const i = SKY.findIndex((k, n) => n < SKY.length - 1 && h < SKY[n + 1][0]);
  const [a, b] = [SKY[i], SKY[i + 1]];
  const t = (h - a[0]) / (b[0] - a[0]);
  const css = document.documentElement.style;
  ['sky1', 'sky2', 'sky3', 'hill1', 'hill2', 'hill3'].forEach((name, n) => css.setProperty(`--${name}`, mix(a[n + 1], b[n + 1], t)));
  const day = h >= 6 && h < 19;
  const p = day ? (h - 6) / 13 : ((h - 19 + 24) % 24) / 11;
  css.setProperty('--orb', day ? '#ffe0a0' : '#dfe6f2');
  css.setProperty('--ox', `${36 + p * 54}%`);
  css.setProperty('--oy', `${21 - Math.sin(p * Math.PI) * 5}%`);
  css.setProperty('--stars', h < 5 || h > 20.5 ? 0.8 : h < 7 ? (7 - h) * 0.4 : h > 18.5 ? (h - 18.5) * 0.4 : 0);
}

// Odometer: every digit always rolls forward along a 0-9 strip
const DIGITS = '0123456789';
const reels = [];
let digitWidths = null;
await document.fonts.load('100px Clock', DIGITS).catch(() => {});
function buildClock() {
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.font = '100px Clock, "Avenir Next", sans-serif';
  digitWidths = [...DIGITS].map((d) => ctx.measureText(d).width / 100);
  const parts = [0, 1, 2, 3].map((i) => {
    const strip = el('span', { className: 'strip' }, ...[...DIGITS, ...DIGITS].map((d) => el('i', { textContent: d })));
    const box = el('span', { className: 'reel' }, strip);
    strip.style.transitionDelay = `${(3 - i) * 70}ms`;
    reels.push({ box, strip, at: 0 });
    return box;
  });
  parts.splice(2, 0, el('span', { className: 'colon', textContent: ':' }));
  $('#reels').replaceChildren(...parts);
}
function renderClock(time) {
  if (!reels.length) buildClock();
  $('#clock-text').textContent = time;
  [...time.replace(/\D/g, '')].map(Number).forEach((digit, i) => {
    const reel = reels[i];
    if (reel.at % 10 === digit && reel.box.style.width) return;
    const move = (n) => { reel.at = n; reel.strip.style.transform = `translateY(${-n * 5}%)`; };
    if (reel.at >= 10) {
      // On the second lap: jump back one lap without a visible change
      reel.strip.style.transition = 'none';
      move(reel.at - 10);
      reel.strip.offsetHeight;
      reel.strip.style.transition = '';
    }
    reel.box.offsetHeight;
    move(digit < reel.at ? digit + 10 : digit);
    reel.box.style.width = `${digitWidths[digit]}em`;
  });
}

let shownMinute = '';
let shownDay = new Date();
function tick() {
  const now = new Date();
  const h = now.getHours();
  const pad = (n) => String(n).padStart(2, '0');
  const time = `${pad(hour12() ? h % 12 || 12 : h)}:${pad(now.getMinutes())}`;
  const half = hour12() ? (h < 12 ? 'AM' : 'PM') : '';
  renderTimer();
  if (time + half === shownMinute) return;
  shownMinute = time + half;
  $('#ampm').textContent = half;
  renderClock(time);
  $('#date').textContent = now.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
  renderGreeting(now);
  paintScene(now);
  if (!sameDay(now, shownDay)) {
    shownDay = now;
    calMonth = firstOfMonth(now);
    renderCalendar();
  }
  refreshWeather();
}
function renderGreeting(now = new Date()) {
  const h = now.getHours();
  const text = h < 5 ? t('Good night') : h < 12 ? t('Good morning') : h < 18 ? t('Good afternoon') : h < 23 ? t('Good evening') : t('Good night');
  $('#greeting').textContent = state.settings.name ? `${text}, ${state.settings.name}` : text;
}

/* ---------- Random photo ---------- */
// The next photo is downloaded ahead, so a new tab opens without waiting.

const CACHE = 'photos';
const photoMode = () => state.settings.background !== 'scene';
const photoKey = (id) => `https://picsum.photos/id/${id}`;
let photoUrl = null;
let photoBusy = false;

function shuffled(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
async function loadPhoto(id) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(photoKey(id));
  if (hit) return hit.blob();
  const [, max] = PHOTOS.find((p) => p[0] === id);
  const px = Math.max(screen.width, screen.height) * devicePixelRatio;
  const width = Math.min(max, px <= 1920 ? 1920 : px <= 2560 ? 2560 : 3200);
  const res = await fetch(`${photoKey(id)}/${width}/${Math.round(width / 1.6)}`, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  await cache.put(photoKey(id), res.clone());
  return res.blob();
}
async function cachedIds() {
  const keys = await (await caches.open(CACHE)).keys();
  return keys.map((k) => Number(k.url.split('/').pop())).filter((id) => PHOTOS.some((p) => p[0] === id));
}
function showScene() {
  $('.scene').hidden = false;
  $('#photo').classList.remove('on');
  $('#credit').hidden = true;
  document.body.classList.remove('has-photo');
}
async function displayPhoto(id, blob) {
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.src = url;
  await img.decode();
  if (!photoMode()) return URL.revokeObjectURL(url);
  const box = $('#photo');
  box.style.backgroundImage = `url(${url})`;
  box.classList.add('on');
  if (photoUrl) URL.revokeObjectURL(photoUrl);
  photoUrl = url;
  const [, , author, page] = PHOTOS.find((p) => p[0] === id);
  $('#credit-link').textContent = author;
  $('#credit-link').href = page;
  $('#credit').hidden = false;
  document.body.classList.add('has-photo');
  $('.scene').hidden = true;
}
async function nextPhoto() {
  $('#next-photo').hidden = !photoMode();
  if (!photoMode()) return showScene();
  if (photoBusy) return;
  photoBusy = true;
  try {
    // No photo repeats until the deck runs out
    const { photoDeck = [] } = await store.get('photoDeck');
    let deck = photoDeck.filter((id) => PHOTOS.some((p) => p[0] === id));
    if (deck.length < 2) deck = [...deck, ...shuffled(PHOTOS.map((p) => p[0]).filter((id) => !deck.includes(id)))];
    const cached = await cachedIds();
    let [id] = deck;
    if (!cached.includes(id) && !photoUrl) showScene();
    try {
      await displayPhoto(id, await loadPhoto(id));
      deck.shift();
      await store.set({ photoDeck: deck });
    } catch {
      // Offline: show a photo that is still cached, otherwise keep the drawn scene
      [id] = cached.filter((c) => c !== id);
      if (id && !photoUrl) await displayPhoto(id, await loadPhoto(id));
      return;
    }
    await loadPhoto(deck[0]);
    const cache = await caches.open(CACHE);
    for (const old of await cachedIds()) if (old !== id && old !== deck[0]) await cache.delete(photoKey(old));
  } catch { /* retried on the next open */ } finally {
    photoBusy = false;
  }
}
$('#next-photo').onclick = nextPhoto;

/* ---------- Search ---------- */

$('#search').addEventListener('click', () => $('#q').focus());
$('#search').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('#q').value.trim();
  if (text) chrome.search.query({ text, disposition: 'CURRENT_TAB' });
});

/* ---------- Weather (open-meteo.com) ---------- */

const WMO = [
  [[0], 'Clear', 'sun'], [[1], 'Mostly clear', 'part'], [[2], 'Partly cloudy', 'part'], [[3], 'Overcast', 'cloud'],
  [[45, 48], 'Foggy', 'fog'], [[51, 53, 55, 56, 57], 'Drizzle', 'rain'], [[61, 63, 65, 66, 67], 'Rain', 'rain'],
  [[71, 73, 75, 77], 'Snow', 'snow'], [[80, 81, 82], 'Showers', 'rain'], [[85, 86], 'Snow showers', 'snow'],
  [[95, 96, 99], 'Thunderstorm', 'storm'],
];
const describe = (code) => WMO.find(([codes]) => codes.includes(code)) ?? [[], 'Unknown', 'cloud'];
const WEATHER_TTL = 30 * 60e3;
let weatherTriedAt = 0;
let weatherError = false;

async function getJSON(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
async function refreshWeather(force = false) {
  const { city, hidden } = state.settings;
  if (!city || hidden.includes('weather')) return;
  if (!force) {
    if (state.weather && Date.now() - state.weather.at < WEATHER_TTL) return;
    if (Date.now() - weatherTriedAt < 5 * 60e3) return;
  }
  weatherTriedAt = Date.now();
  try {
    const data = await getJSON('https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({
      latitude: city.lat, longitude: city.lon, timezone: 'auto', forecast_days: 5,
      current: 'temperature_2m,apparent_temperature,weather_code,is_day',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min',
    }));
    if (state.settings.city !== city && state.settings.city?.lat !== city.lat) return;
    state.weather = { at: Date.now(), current: data.current, daily: data.daily };
    weatherError = false;
    save('weather');
  } catch {
    weatherError = true;
  }
  renderWeather();
}
function renderWeather() {
  const box = $('#weather');
  const { city } = state.settings;
  if (!city) {
    const pick = el('button', { className: 'btn primary', textContent: t('Choose city'), dataset: { nav: '' } });
    pick.onclick = () => openSettings('#set-city');
    return box.replaceChildren(el('p', { className: 'empty', textContent: t('Choose your city to see the forecast.') }), pick);
  }
  if (!state.weather) {
    const parts = [el('p', { className: 'empty', textContent: weatherError ? t('Could not load the weather. Check your internet connection.') : t('Loading {city}', { city: city.name }) })];
    if (weatherError) {
      const retry = el('button', { className: 'btn', textContent: t('Try again'), dataset: { nav: '' } });
      retry.onclick = () => refreshWeather(true);
      parts.push(retry);
    }
    return box.replaceChildren(...parts);
  }
  const { current, daily, at } = state.weather;
  const deg = (n) => `${Math.round(fahrenheit() ? n * 1.8 + 32 : n)}°`;
  const [, text, name] = describe(current.weather_code);
  const stale = Date.now() - at > 2 * 3600e3;
  const when = new Date(at).toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const days = daily.time.slice(1, 5).map((d, i) => {
    const day = describe(daily.weather_code[i + 1]);
    const svg = icon(day[2]);
    return el('div', { title: t(day[1]) },
      new Date(`${d}T12:00`).toLocaleDateString(locale, { weekday: 'short' }), svg,
      `${deg(daily.temperature_2m_max[i + 1])} `, el('i', { textContent: deg(daily.temperature_2m_min[i + 1]) }));
  });
  box.replaceChildren(
    el('div', {},
      el('div', { className: 'now' }, icon(name === 'sun' && !current.is_day ? 'moon' : name), el('b', { textContent: deg(current.temperature_2m) }),
        el('div', {}, t(text), el('span', { textContent: t('Feels like {temp}', { temp: deg(current.apparent_temperature) }) }))),
      el('p', { className: 'place', textContent: stale ? t('{city} (as of {time})', { city: city.name, time: when }) : city.name })),
    el('div', { className: 'days' }, ...days));
}

/* ---------- Calendar ---------- */

const firstOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
const WEEK_START = isUS && lang === 'en' ? 0 : 1;
const DAY_NAMES = lang === 'tr' ? ['Pz', 'Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct'] : ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const WEEKDAYS = [...DAY_NAMES.slice(WEEK_START), ...DAY_NAMES.slice(0, WEEK_START)];
let calMonth = firstOfMonth(new Date());
function renderCalendar() {
  const y = calMonth.getFullYear();
  const m = calMonth.getMonth();
  $('#cal-title').textContent = calMonth.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  const cells = WEEKDAYS.map((d) => el('span', { className: 'dow', textContent: d }));
  for (let i = (calMonth.getDay() - WEEK_START + 7) % 7; i > 0; i--) cells.push(el('span'));
  const count = new Date(y, m + 1, 0).getDate();
  for (let d = 1; d <= count; d++) {
    const today = sameDay(new Date(y, m, d), new Date());
    const cell = el('span', { className: today ? 'today' : '', textContent: d });
    if (today) cell.setAttribute('aria-current', 'date');
    cells.push(cell);
  }
  $('#cal').replaceChildren(...cells);
}
const moveMonth = (n) => { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + n, 1); renderCalendar(); };
$('#cal-prev').onclick = () => moveMonth(-1);
$('#cal-next').onclick = () => moveMonth(1);

/* ---------- To-do ---------- */

function renderTasks() {
  const items = state.tasks.map((task) => {
    const box = el('input', { type: 'checkbox', checked: task.done, dataset: { nav: '' } });
    box.onchange = () => { task.done = box.checked; box.closest('li').className = task.done ? 'done' : ''; save('tasks'); };
    const del = el('button', { className: 'icon', title: t('Delete') }, icon('x'));
    del.setAttribute('aria-label', t('Delete: {name}', { name: task.text }));
    del.onclick = () => removeWithUndo('tasks', task, t('Task deleted'), renderTasks);
    return el('li', { className: task.done ? 'done' : '' }, el('label', {}, box, el('span', { textContent: task.text })), del);
  });
  $('#tasks').replaceChildren(...(items.length ? items : [el('li', { className: 'empty', textContent: t('Nothing to do.') })]));
}
$('#task-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('#task-input').value.trim();
  if (!text) return;
  state.tasks.push({ id: crypto.randomUUID(), text, done: false });
  $('#task-input').value = '';
  save('tasks');
  renderTasks();
  $('#tasks').scrollTop = $('#tasks').scrollHeight;
});

/* ---------- Timer ---------- */
// timer: { minutes, endsAt? (running), left? (paused, ms), done? }

function setTimer(timer) {
  state.timer = timer;
  save('timer');
  if (timer.endsAt) chrome.alarms.create('timer', { when: timer.endsAt });
  else chrome.alarms.clear('timer');
  renderTimer();
}
function renderTimer() {
  const { minutes, endsAt, left, done } = state.timer;
  const total = minutes * 60e3;
  const ms = done ? 0 : Math.max(0, endsAt ? endsAt - Date.now() : left ?? total);
  const s = Math.ceil(ms / 1000);
  const text = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const running = Boolean(endsAt) && ms > 0;
  $('#timer-time').textContent = text;
  $('#timer-bar').style.width = `${(1 - ms / total) * 100}%`;
  $('#timer-toggle').textContent = running ? t('Pause') : ms === 0 ? t('Start again') : left != null ? t('Resume') : t('Start');
  document.title = running ? `${text} · TellyTab` : 'TellyTab';
  for (const b of $('#presets').children) b.setAttribute('aria-pressed', Number(b.value) === minutes);
}
$('#presets').append(...[5, 15, 25, 50].map((n) => {
  const b = el('button', { value: n, textContent: t('{n} min', { n }), dataset: { nav: '' } });
  b.onclick = () => setTimer({ minutes: n });
  return b;
}));
$('#timer-toggle').onclick = () => {
  const { minutes, endsAt, left } = state.timer;
  const remaining = endsAt ? endsAt - Date.now() : 0;
  if (remaining > 0) setTimer({ minutes, left: remaining });
  else setTimer({ minutes, endsAt: Date.now() + (left ?? minutes * 60e3) });
};
$('#timer-reset').onclick = () => setTimer({ minutes: state.timer.minutes });

/* ---------- Bookmarks ---------- */

let editing = false;
let editTarget = null;
let dragged = null;

// "example.com" -> https, "localhost:3000" / "device.local" / IP -> http
function parseUrl(raw) {
  let text = raw.trim();
  if (!text) return null;
  if (!/^[a-z][a-z\d+.-]*:\/\//i.test(text)) {
    const host = text.split(/[/:?#]/)[0];
    const local = !host.includes('.') || host.endsWith('.local') || /^\d+(\.\d+){3}$/.test(host);
    text = `${local ? 'http' : 'https'}://${text}`;
  }
  try {
    const url = new URL(text);
    return /^https?:$/.test(url.protocol) && url.hostname ? url : null;
  } catch {
    return null;
  }
}

const faviconUrl = (page) => chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(page)}&size=64`);
async function readIcon(page) {
  const img = new Image();
  img.src = faviconUrl(page);
  await img.decode();
  const canvas = el('canvas', { width: 32, height: 32 });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, 32, 32);
  return { img, data: ctx.getImageData(0, 0, 32, 32).data };
}
// The generic icon Chrome returns for unknown sites; on a match a letter is shown instead.
const genericIcon = readIcon('https://simge-yok.invalid/').then((r) => r.data.join(), () => '');

function hueOf(data) {
  // Mean hue of the coloured pixels, weighted by saturation
  let x = 0, y = 0, weight = 0;
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b, a] = data.subarray(i, i + 4);
    const max = Math.max(r, g, b), c = max - Math.min(r, g, b);
    if (a < 128 || c < 40) continue;
    const h = (max === r ? ((g - b) / c + 6) % 6 : max === g ? (b - r) / c + 2 : (r - g) / c + 4) * Math.PI / 3;
    x += Math.cos(h) * c; y += Math.sin(h) * c; weight += c;
  }
  return weight > 3000 ? Math.round((Math.atan2(y, x) * 180 / Math.PI + 360) % 360) : null;
}
function isLight(data) {
  let sum = 0, weight = 0;
  for (let i = 0; i < data.length; i += 4) {
    sum += (data[i] * 0.21 + data[i + 1] * 0.72 + data[i + 2] * 0.07) * data[i + 3];
    weight += data[i + 3];
  }
  return weight > 0 && sum / weight > 185;
}
function hashHue(text) {
  let n = 0;
  for (const ch of text) n = (n * 31 + ch.codePointAt(0)) % 360;
  return n;
}
async function paintTile(face, bm) {
  const host = new URL(bm.url).hostname;
  face.style.setProperty('--tile', `hsl(${hashHue(host)} 38% 30%)`);
  face.textContent = [...bm.name][0].toLocaleUpperCase(lang);
  try {
    const { img, data } = await readIcon(bm.url);
    if (data.join() === await genericIcon) return;
    const hue = hueOf(data);
    // The tile contrasts with its icon: light icons sit on a dark tile
    face.style.setProperty('--tile', isLight(data) ? `hsl(${hue ?? 210} 30% 18%)` : hue === null ? '#e4e7ea' : `hsl(${hue} 45% 88%)`);
    img.alt = '';
    face.replaceChildren(img);
  } catch { /* the letter stays */ }
}

function moveBookmark(id, to) {
  const from = state.bookmarks.findIndex((b) => b.id === id);
  if (from < 0 || to < 0 || to >= state.bookmarks.length || from === to) return;
  state.bookmarks.splice(to, 0, ...state.bookmarks.splice(from, 1));
  save('bookmarks');
  renderBookmarks();
}
function renderBookmarks() {
  const tiles = state.bookmarks.map((bm, index) => {
    const face = el('span', { className: 'face' });
    const tile = el('a', { className: 'tile', href: bm.url, title: bm.url, draggable: true, dataset: { nav: '', id: bm.id } },
      face, el('span', { className: 'name', textContent: bm.name }), el('span', { className: 'pen' }, icon('pen')));
    paintTile(face, bm);
    tile.onclick = (e) => { if (editing) { e.preventDefault(); openBookmark(bm); } };
    tile.onkeydown = (e) => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!editing || !e.shiftKey || !step) return;
      e.preventDefault();
      e.stopPropagation();
      moveBookmark(bm.id, index + step);
      document.querySelector(`[data-id="${bm.id}"]`).focus();
    };
    tile.ondragstart = (e) => { dragged = bm.id; e.dataTransfer.effectAllowed = 'copyMove'; tile.classList.add('drag'); };
    tile.ondragend = () => { dragged = null; tile.classList.remove('drag'); };
    tile.ondragover = (e) => { if (dragged && dragged !== bm.id) { e.preventDefault(); tile.classList.add('over'); } };
    tile.ondragleave = () => tile.classList.remove('over');
    tile.ondrop = (e) => { if (dragged) { e.preventDefault(); moveBookmark(dragged, index); } };
    return tile;
  });
  const add = el('button', { className: 'tile add', dataset: { nav: '' } }, el('span', { className: 'face' }, icon('plus')), el('span', { className: 'name', textContent: t('Add bookmark') }));
  add.onclick = () => openBookmark(null);
  $('#bookmarks').replaceChildren(...tiles, add);
  $('#bm-edit').hidden = !state.bookmarks.length;
  if (!state.bookmarks.length) setEditing(false);
}
function setEditing(on) {
  editing = on;
  $('#bookmarks').classList.toggle('editing', on);
  $('#bm-hint').hidden = !on;
  $('#bm-edit').textContent = on ? t('Done') : t('Edit');
  $('#bm-edit').setAttribute('aria-pressed', on);
}
$('#bm-edit').onclick = () => setEditing(!editing);

function openBookmark(bm) {
  editTarget = bm;
  $('#bm-dialog-title').textContent = bm ? t('Edit bookmark') : t('Add bookmark');
  $('#bm-url').value = bm?.url ?? '';
  $('#bm-name').value = bm?.name ?? '';
  $('#bm-error').textContent = '';
  $('#bm-delete').hidden = !bm;
  $('#bm-dialog').showModal();
  $('#bm-url').focus();
}
$('#bm-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const url = parseUrl($('#bm-url').value);
  if (!url) {
    $('#bm-error').textContent = t('Enter a valid web address, such as example.com.');
    return $('#bm-url').focus();
  }
  const data = { url: url.href, name: $('#bm-name').value.trim() || url.hostname.replace(/^www\./, '') };
  // Another tab may have replaced the list, so find the entry by id
  const existing = editTarget && state.bookmarks.find((b) => b.id === editTarget.id);
  if (existing) Object.assign(existing, data);
  else state.bookmarks.push({ id: crypto.randomUUID(), ...data });
  save('bookmarks');
  renderBookmarks();
  $('#bm-dialog').close();
});
$('#bm-delete').onclick = () => {
  $('#bm-dialog').close();
  removeWithUndo('bookmarks', editTarget, t('{name} deleted', { name: editTarget.name }), renderBookmarks);
};

/* ---------- Undo ---------- */

let toastTimer;
function removeWithUndo(key, item, message, render) {
  const index = state[key].findIndex((x) => x.id === item.id);
  if (index < 0) return;
  const [removed] = state[key].splice(index, 1);
  save(key);
  render();
  const toast = $('#toast');
  toast.querySelector('span').textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 7000);
  toast.querySelector('button').onclick = () => {
    state[key].splice(index, 0, removed);
    save(key);
    render();
    toast.hidden = true;
  };
}

/* ---------- Settings ---------- */

function applyWidgets() {
  const { hidden } = state.settings;
  for (const card of document.querySelectorAll('[data-widget]')) card.hidden = hidden.includes(card.dataset.widget);
  $('.widgets').hidden = hidden.length === 4;
}
function openSettings(focus) {
  $('#set-name').value = state.settings.name;
  $('#set-city').value = state.settings.city?.name ?? '';
  $('#city-results').replaceChildren();
  $('#set-error').textContent = '';
  for (const box of document.querySelectorAll('#set-widgets input')) box.checked = !state.settings.hidden.includes(box.value);
  $(`#set-background [value=${photoMode() ? 'photo' : 'scene'}]`).checked = true;
  $('#set-language').value = state.settings.language ?? '';
  $('#set-clock').value = hour12() ? '12' : '24';
  $('#set-unit').value = fahrenheit() ? 'f' : 'c';
  $('#settings').showModal();
  if (focus) $(focus).focus();
}
$('#open-settings').onclick = () => openSettings();
$('#set-name').oninput = () => { state.settings.name = $('#set-name').value.trim(); save('settings'); renderGreeting(); };
$('#set-widgets').onchange = () => {
  state.settings.hidden = [...document.querySelectorAll('#set-widgets input:not(:checked)')].map((b) => b.value);
  save('settings');
  applyWidgets();
  refreshWeather();
};
$('#set-language').onchange = async (e) => {
  state.settings.language = e.target.value || undefined;
  await save('settings');
  location.reload();
};
$('#set-clock').onchange = (e) => { state.settings.clock = e.target.value; save('settings'); tick(); };
$('#set-unit').onchange = (e) => { state.settings.unit = e.target.value; save('settings'); renderWeather(); };
$('#set-background').onchange = (e) => {
  state.settings.background = e.target.value;
  save('settings');
  nextPhoto();
};
$('#city-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $('#set-city').value.trim();
  const out = $('#city-results');
  if (!name) return;
  out.replaceChildren(t('Searching'));
  try {
    const { results = [] } = await getJSON('https://geocoding-api.open-meteo.com/v1/search?' + new URLSearchParams({ name, count: 5, language: lang }));
    if (!results.length) return out.replaceChildren(t('No results. Check the spelling or try a larger place nearby.'));
    out.replaceChildren(...results.map((r) => {
      const b = el('button', { type: 'button', textContent: [r.name, r.admin1 !== r.name && r.admin1, r.country].filter(Boolean).join(', ') });
      b.onclick = () => {
        state.settings.city = { name: r.name, lat: r.latitude, lon: r.longitude };
        state.weather = null;
        weatherError = false;
        save('settings');
        save('weather');
        $('#set-city').value = r.name;
        out.replaceChildren(t('{city} selected.', { city: r.name }));
        renderWeather();
        refreshWeather(true);
      };
      return b;
    }));
  } catch {
    out.replaceChildren(t('City search failed. Check your internet connection and try again.'));
  }
});

$('#export').onclick = () => {
  const { bookmarks, tasks, settings } = state;
  const url = URL.createObjectURL(new Blob([JSON.stringify({ app: 'tellytab', bookmarks, tasks, settings }, null, 2)], { type: 'application/json' }));
  el('a', { href: url, download: `tellytab-backup-${new Date().toLocaleDateString('sv')}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$('#import').onclick = () => $('#import-file').click();
$('#import-file').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!['tellytab', 'ana-ekran'].includes(data.app) || !Array.isArray(data.bookmarks) || !Array.isArray(data.tasks)) throw new Error();
    const bookmarks = data.bookmarks.flatMap((b) => {
      const url = parseUrl(String(b.url));
      return url ? [{ id: crypto.randomUUID(), url: url.href, name: String(b.name || url.hostname) }] : [];
    });
    const tasks = data.tasks.map((task) => ({ id: crypto.randomUUID(), text: String(task.text), done: Boolean(task.done) }));
    const s = data.settings ?? {};
    const city = Number.isFinite(s.city?.lat) && Number.isFinite(s.city?.lon) ? { name: String(s.city.name), lat: s.city.lat, lon: s.city.lon } : null;
    const settings = { name: String(s.name ?? ''), city, hidden: Array.isArray(s.hidden) ? s.hidden : [], background: s.background === 'scene' ? 'scene' : 'photo' };
    if (['en', 'tr'].includes(s.language)) settings.language = s.language;
    if (['12', '24'].includes(s.clock)) settings.clock = s.clock;
    if (['c', 'f'].includes(s.unit)) settings.unit = s.unit;
    await store.set({ bookmarks, tasks, settings, weather: null });
    location.reload();
  } catch {
    $('#set-error').textContent = t('This file is not a TellyTab backup. Your current data was not changed.');
  }
};
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();

/* ---------- Remote control: arrow key navigation ---------- */

document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey) return;
  const active = document.activeElement;
  const typing = active.matches('input:not([type=checkbox])');
  if (e.key === '/' && !typing) { e.preventDefault(); return $('#q').focus(); }
  if (e.key === 'Escape') {
    if (editing) setEditing(false);
    return active.blur();
  }
  const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!dir || (typing && dir[0])) return;
  e.preventDefault();
  if (!active.matches('[data-nav]')) return document.querySelector('#bookmarks [data-nav]').focus();
  const center = (n) => { const r = n.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const [x, y] = center(active);
  let best, bestScore = Infinity;
  for (const node of document.querySelectorAll('[data-nav]')) {
    if (node === active || !node.offsetParent) continue;
    const [nx, ny] = center(node);
    const along = (nx - x) * dir[0] + (ny - y) * dir[1];
    const across = Math.abs((nx - x) * dir[1]) + Math.abs((ny - y) * dir[0]);
    if (along < 8 || (dir[0] && across > 60)) continue;
    const score = along + across * 2;
    if (score < bestScore) { best = node; bestScore = score; }
  }
  if (best) {
    best.focus({ focusVisible: true });
    best.scrollIntoView({ block: 'nearest' });
  }
});

/* ---------- Sync with other tabs ---------- */

const renderers = {
  bookmarks: renderBookmarks, tasks: renderTasks, timer: renderTimer, weather: renderWeather,
  settings: () => { applyWidgets(); renderGreeting(); renderWeather(); tick(); },
};
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  for (const [key, { newValue }] of Object.entries(changes)) {
    if (!renderers[key] || newValue === undefined || JSON.stringify(newValue) === JSON.stringify(state[key])) continue;
    state[key] = newValue;
    renderers[key]();
  }
});

nextPhoto();
glass('.card, #search, .round');
applyWidgets();
renderCalendar();
renderTasks();
renderBookmarks();
renderWeather();
tick();
setInterval(tick, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
