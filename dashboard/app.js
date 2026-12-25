'use strict';
{
const $ = id => document.getElementById(id);
const { years: YEARS, states: STATES, times: TIMES, cities: CITIES } = DATA;
const LAST = YEARS[YEARS.length - 1];
const MIN = 1000; // below this many accidents, rates are too unstable to compare

const METRICS = {
  rate:      { label: 'Deaths per 100', long: 'deaths per 100 accidents', hue: 'var(--red)' },
  accidents: { label: 'Accidents',      long: 'accidents',                hue: 'var(--blue)' },
  killed:    { label: 'Deaths',         long: 'deaths',                   hue: 'var(--red)' },
};

// Tile position on the map: [short name, column, row]
const TILES = {
  'J&K': ['JK', 3, 1], 'Ladakh': ['LA', 4, 1],
  'Punjab': ['PB', 2, 2], 'Chandigarh': ['CH', 3, 2], 'Himachal Pradesh': ['HP', 4, 2], 'Uttarakhand': ['UK', 5, 2],
  'Rajasthan': ['RJ', 2, 3], 'Haryana': ['HR', 3, 3], 'Delhi': ['DL', 4, 3], 'Uttar Pradesh': ['UP', 5, 3],
  'Bihar': ['BR', 6, 3], 'Sikkim': ['SK', 7, 3], 'Arunachal Pradesh': ['AR', 9, 3],
  'Gujarat': ['GJ', 2, 4], 'Madhya Pradesh': ['MP', 3, 4], 'Chhattisgarh': ['CG', 4, 4], 'Jharkhand': ['JH', 5, 4],
  'West Bengal': ['WB', 6, 4], 'Meghalaya': ['ML', 7, 4], 'Assam': ['AS', 8, 4], 'Nagaland': ['NL', 9, 4],
  'Daman & Diu': ['DD', 1, 5], 'Dadra & Nagar Haveli': ['DN', 2, 5], 'Maharashtra': ['MH', 3, 5],
  'Telangana': ['TG', 4, 5], 'Odisha': ['OD', 5, 5], 'Tripura': ['TR', 7, 5], 'Mizoram': ['MZ', 8, 5], 'Manipur': ['MN', 9, 5],
  'Goa': ['GA', 2, 6], 'Karnataka': ['KA', 3, 6], 'Andhra Pradesh': ['AP', 4, 6],
  'Lakshadweep': ['LD', 1, 7], 'Kerala': ['KL', 2, 7], 'Tamil Nadu': ['TN', 3, 7], 'Puducherry': ['PY', 4, 7],
  'Andaman & Nicobar Islands': ['AN', 7, 7],
};

const state = { year: LAST, metric: 'rate', place: null, sort: 'rate', desc: true, all: false };

/* ---------- helpers ---------- */
const nf = new Intl.NumberFormat('en-US');
const fmt = (v, metric) => v == null ? 'n/a' : metric === 'rate' ? v.toFixed(1) : nf.format(v);
const short = v => v == null ? 'n/a' : v >= 1e5 ? Math.round(v / 1e3) + 'K' : v >= 1e3 ? (v / 1e3).toFixed(1) + 'K' : String(v);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const pct = (now, before) => now == null || !before ? null : 100 * (now - before) / before;
const change = p => p == null ? 'n/a' : (p > 0 ? '+' : p < 0 ? '\u2212' : '') + Math.abs(p).toFixed(1) + '%';

const sum = (key, y) => Object.values(STATES).reduce((t, s) => t + (s[key][y] || 0), 0);
const INDIA = { accidents: {}, killed: {} };
for (const y of YEARS) { INDIA.accidents[y] = sum('accidents', y); INDIA.killed[y] = sum('killed', y); }

function value(place, metric, y) {
  const s = place ? STATES[place] : INDIA;
  const a = s.accidents[y], k = s.killed[y];
  if (metric !== 'rate') return s[metric][y] ?? null;
  return a && k != null ? 100 * k / a : null;
}
const isSmall = (place, y) => (STATES[place].accidents[y] || 0) < MIN;

// One scale for all years, so colours stay comparable while the years play.
const MAX = {};
for (const m in METRICS) MAX[m] = Math.max(...Object.keys(STATES).flatMap(p =>
  YEARS.filter(y => m !== 'rate' || !isSmall(p, y)).map(y => value(p, m, y) || 0)));

const calm = matchMedia('(prefers-reduced-motion:reduce)');
function countTo(el, to, metric) {
  const from = Number(el.dataset.v || 0), start = performance.now();
  el.dataset.v = to;
  if (calm.matches || document.hidden) { el.textContent = fmt(to, metric); return; }
  const step = now => {
    if (Number(el.dataset.v) !== to) return; // a newer value took over
    const t = Math.min(1, (now - start) / 600), e = 1 - (1 - t) ** 3, v = from + (to - from) * e;
    el.textContent = fmt(t === 1 ? to : metric === 'rate' ? v : Math.round(v), metric);
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ---------- tooltip ---------- */
const tip = $('tip');
function showTip(html, x, y) {
  tip.innerHTML = html; tip.hidden = false;
  const b = tip.getBoundingClientRect();
  tip.style.left = Math.max(8, Math.min(x + 14, innerWidth - b.width - 8)) + 'px';
  tip.style.top = (y - b.height - 14 < 8 ? y + 18 : y - b.height - 14) + 'px';
}
const hideTip = () => { tip.hidden = true; };
function hover(box, html) {
  const at = e => {
    const el = e.target.closest('[data-tip]');
    if (!el) return hideTip();
    const r = el.getBoundingClientRect();
    showTip(html(el.dataset.tip), e.clientX ?? r.right, e.clientY ?? r.top);
  };
  box.addEventListener('pointermove', at);
  box.addEventListener('focusin', at);
  box.addEventListener('pointerleave', hideTip);
  box.addEventListener('focusout', hideTip);
}
addEventListener('scroll', hideTip, { passive: true });

function placeTip(p) {
  const y = state.year;
  if (value(p, 'accidents', y) == null) return `<b>${esc(p)}</b>Not reported in ${y}`;
  return `<b>${esc(p)}</b>${fmt(value(p, 'accidents', y))} accidents<br>${fmt(value(p, 'killed', y))} deaths<br>` +
    `${fmt(value(p, 'rate', y), 'rate')} deaths per 100 accidents` + (isSmall(p, y) ? '<br>Few accidents, so the rate is unstable' : '');
}

/* ---------- build once ---------- */
$('years').innerHTML = YEARS.map(y => `<button type="button" data-y="${y}">${y}</button>`).join('');
$('metrics').innerHTML = Object.entries(METRICS).map(([k, m]) => `<button type="button" data-m="${k}">${m.label}</button>`).join('');
$('stones').innerHTML = [['accidents', 'Accidents'], ['killed', 'Deaths'], ['rate', 'Deaths per 100 accidents'], ['day', 'Deaths per day']]
  .map(([k, l]) => `<div class="stone ${k === 'accidents' ? '' : 'dead'}"><b>${l}</b><span id="n-${k}"></span><small id="d-${k}"></small></div>`).join('');
$('tiles').innerHTML = Object.entries(TILES).sort((a, b) => a[1][2] - b[1][2] || a[1][1] - b[1][1]).map(([p, [s, c, r]]) =>
  `<button type="button" class="tile" data-tip="${esc(p)}" style="grid-area:${r}/${c}"><b>${s}</b><span></span></button>`).join('');
const SLOTS = TIMES.filter(t => t.year === LAST && t.period !== 'Unknown').sort((a, b) => a.slot.localeCompare(b.slot));
const hour = h => { h = Number(h) % 24; return (h % 12 || 12) + (h < 12 ? ' am' : ' pm'); };
$('clock').innerHTML = SLOTS.map(t => {
  const [a, b] = t.slot.split('-');
  return `<div class="slot ${t.period === 'Night' ? 'night' : ''}" data-tip="${t.slot}"><div><span></span><i></i></div><p>${hour(a.slice(0, 2))} to ${hour(b.slice(0, 2))}</p></div>`;
}).join('');
const SLOT_MAX = Math.max(...TIMES.map(t => t.accidents));

/* ---------- draw ---------- */
function drawHero() {
  const y = state.year, before = YEARS.includes(y - 1) ? y - 1 : null;
  const days = y % 4 ? 365 : 366, dead = INDIA.killed[y];
  $('headline').textContent = `In ${y}, India's roads killed one person every ${(days * 1440 / dead).toFixed(1)} minutes`;
  const now = { accidents: INDIA.accidents[y], killed: dead, rate: value(null, 'rate', y), day: Math.round(dead / days) };
  for (const k in now) countTo($('n-' + k), now[k], k);
  for (const k of ['accidents', 'killed']) $('d-' + k).textContent = before ? `${change(pct(now[k], INDIA[k][before]))} from ${before}` : 'First year of data';
  $('d-rate').textContent = before ? `${value(null, 'rate', before).toFixed(1)} in ${before}` : 'First year of data';
  $('d-day').textContent = before ? `${Math.round(INDIA.killed[before] / (before % 4 ? 365 : 366))} in ${before}` : 'First year of data';
}

function drawMap() {
  const { year: y, metric: m } = state, hue = METRICS[m].hue;
  const mix = p => `color-mix(in oklab,${hue} ${p}%,var(--field))`;
  for (const el of $('tiles').children) {
    const p = el.dataset.tip, v = value(p, m, y), weak = m === 'rate' && isSmall(p, y);
    const share = v == null ? 0 : Math.round(100 * v / MAX[m]);
    el.className = 'tile' + (v == null ? ' none' : weak ? ' small' : '');
    el.style.background = v == null || weak ? '' : mix(share);
    el.style.color = v == null || weak ? '' : share > 70 ? '#fff' : 'var(--ink)';
    el.lastChild.textContent = m === 'rate' ? (v == null ? 'n/a' : v.toFixed(0)) : short(v);
    el.setAttribute('aria-pressed', p === state.place);
    el.setAttribute('aria-label', `${p}: ${v == null ? 'not reported' : fmt(v, m) + ' ' + METRICS[m].long}`);
  }
  $('key').innerHTML = `<span>0</span><i style="background:linear-gradient(90deg,${mix(0)},${mix(100)})"></i><span>${fmt(MAX[m], m)} ${METRICS[m].long}</span>` +
    (m === 'rate' ? `<span>Outlined tiles had fewer than 1,000 accidents or no report</span>` : '');
}

function drawPanel() {
  const { place, year: y } = state, a = value(place, 'accidents', y);
  const bars = key => {
    const top = Math.max(...YEARS.map(t => value(place, key, t) || 0), 1);
    return `<div class="cap"><b>${METRICS[key].label}</b></div><div class="cols">` + YEARS.map(t => {
      const v = value(place, key, t);
      return `<button type="button" data-y="${t}" aria-pressed="${t === y}" aria-label="${t}: ${v == null ? 'not reported' : nf.format(v)} ${METRICS[key].long}">` +
        `<span>${short(v)}</span><i style="height:${v == null ? 0 : 100 * v / top}%;background:${METRICS[key].hue}"></i><span>${t}</span></button>`;
    }).join('') + '</div>';
  };
  let text;
  if (a == null) text = `No figures were reported for ${y}.`;
  else {
    const p = pct(a, value(place, 'accidents', y - 1)), r = value(place, 'rate', y);
    text = `${nf.format(a)} accidents and ${nf.format(value(place, 'killed', y))} deaths in ${y}, or ${r.toFixed(1)} deaths per 100 accidents.`;
    if (p != null) text += ` Accidents changed by ${change(p)} from ${y - 1}.`;
    if (place) {
      const rank = 1 + Object.keys(STATES).filter(s => (value(s, 'accidents', y) || 0) > a).length;
      text += ` It ranks ${rank} of ${Object.keys(STATES).filter(s => value(s, 'accidents', y) != null).length} for accidents.`;
    }
  }
  $('panel').innerHTML = `<div class="top"><h3>${esc(place || 'All India')}</h3>${place ? '<button type="button" class="plain" data-clear>Show all India</button>' : ''}</div><p>${text}</p>${bars('accidents')}${bars('killed')}`;
}

function drawTime() {
  const now = TIMES.filter(t => t.year === state.year), known = now.filter(t => t.period !== 'Unknown');
  const total = now.reduce((s, t) => s + t.accidents, 0), base = known.reduce((s, t) => s + t.accidents, 0);
  const night = known.filter(t => t.period === 'Night').reduce((s, t) => s + t.accidents, 0);
  const peak = known.reduce((a, b) => b.accidents > a.accidents ? b : a), [from, to] = peak.slot.split('-');
  $('h-time').textContent = `${hour(from.slice(0, 2))} to ${hour(to.slice(0, 2))} is when the most accidents happen`;
  $('time-note').textContent = `${nf.format(peak.accidents)} accidents, or ${(100 * peak.accidents / total).toFixed(1)}% of the ${state.year} total. ` +
    `Of accidents with a known time, ${(100 * night / base).toFixed(1)}% happened between 6 pm and 6 am.`;
  for (const el of $('clock').children) {
    const v = known.find(t => t.slot === el.dataset.tip).accidents;
    el.classList.toggle('peak', el.dataset.tip === peak.slot);
    el.querySelector('span').textContent = short(v);
    el.querySelector('i').style.height = 82 * v / SLOT_MAX + '%';
  }
}

const COLS = [['name', 'State'], ['accidents', 'Accidents'], ['killed', 'Deaths'], ['rate', 'Per 100'], ['change', 'Change']];
function drawTable() {
  const { year: y, sort, desc } = state, q = $('find-state').value.trim().toLowerCase();
  let list = Object.keys(STATES).map(name => ({
    name, accidents: value(name, 'accidents', y), killed: value(name, 'killed', y), rate: value(name, 'rate', y),
    change: pct(value(name, 'accidents', y), value(name, 'accidents', y - 1)),
  })).filter(r => q ? r.name.toLowerCase().includes(q) : !$('big').checked || r.accidents >= MIN);
  list.sort((a, b) => {
    if (sort === 'name') return a.name.localeCompare(b.name) * (desc ? -1 : 1);
    if (a[sort] == null || b[sort] == null) return (a[sort] == null) - (b[sort] == null);
    return (a[sort] - b[sort]) * (desc ? -1 : 1);
  });
  const top = Math.max(...list.map(r => Math.abs(r[sort]) || 0), 1), total = list.length;
  if (!state.all && !q) list = list.slice(0, 10);
  $('cols').innerHTML = COLS.map(([k, l]) => `<th scope="col" ${k === sort ? `aria-sort="${desc ? 'descending' : 'ascending'}"` : ''}><button type="button" data-s="${k}">${l}</button></th>`).join('');
  $('rows').innerHTML = list.map(r => `<tr class="${r.name === state.place ? 'sel' : ''}"><td><button type="button" data-p="${esc(r.name)}">${esc(r.name)}</button></td>` +
    COLS.slice(1).map(([k]) => `<td ${k === sort && k !== 'change' ? `class="on" style="--w:${100 * (r[k] || 0) / top}%;--hue:${METRICS[k].hue}"` : ''}>${k === 'change' ? change(r[k]) : fmt(r[k], k)}</td>`).join('') + '</tr>').join('')
    || '<tr><td colspan="5">No state matches that search. Try a shorter name.</td></tr>';
  $('more').hidden = !!q || total <= 10;
  $('more').textContent = state.all ? 'Show the first 10' : `Show all ${total} states`;
}

/* Cities: the source report covers 2022 and 2023 only */
const cityYear = () => state.year === 2022 ? 2022 : 2023;
const cityList = () => CITIES.map(c => {
  const y = cityYear(), a = c['accidents_' + y], k = c['killed_' + y];
  return { city: c.city, a, k, inj: c['injured_' + y], rate: 100 * k / a };
}).sort((x, z) => z.rate - x.rate);

function drawCities() {
  const y = cityYear(), list = cityList();
  $('city-note').textContent = `Each dot is a city of a million or more people, ${y}. ` +
    (state.year === y ? '' : `The source has no city figures for ${state.year}. `) + 'Dots high on the chart are deadlier; dots to the right have more accidents.';
  $('h-top').textContent = `Most deaths per 100 accidents, ${y}`;
  $('top').innerHTML = list.slice(0, 10).map(c => `<div class="row" data-tip="${esc(c.city)}"><span>${esc(c.city)}</span><i style="width:${c.rate}%"></i><b>${c.rate.toFixed(1)}</b></div>`).join('');

  const svg = $('scatter'), W = svg.clientWidth, H = svg.clientHeight, L = 34, B = 48, T = 26, R = 12;
  if (!W) return;
  const X = v => L + v / 6000 * (W - L - R), Y = v => H - B - v / 90 * (H - B - T);
  const named = new Set(['Ludhiana', 'Patna', 'Delhi', 'Bengaluru', 'Indore', 'Jaipur', 'Mumbai']);
  let s = [0, 20, 40, 60, 80].map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join('') +
    [0, 2000, 4000, 6000].map(v => `<text x="${X(v)}" y="${H - B + 20}" text-anchor="${v === 6000 ? 'end' : 'middle'}">${nf.format(v)}</text>`).join('') +
    `<text x="0" y="12">Deaths per 100 accidents</text><text x="${W - R}" y="${H - 6}" text-anchor="end">Accidents in ${y}</text>`;
  s += list.map(c => `<circle class="dot" data-c="${esc(c.city)}" cx="${X(c.a)}" cy="${Y(c.rate)}" r="7"/>`).join('');
  s += list.filter(c => named.has(c.city)).map(c => { const end = X(c.a) > W - 90; return `<text class="lab" x="${X(c.a) + (end ? 8 : 11)}" y="${Y(c.rate) + (end ? -13 : 4)}" ${end ? 'text-anchor="end"' : ''}>${esc(c.city)}</text>`; }).join('');
  s += list.map(c => `<circle class="hit" data-tip="${esc(c.city)}" cx="${X(c.a)}" cy="${Y(c.rate)}" r="13"/>`).join('');
  svg.innerHTML = s;
  markCities();
}
function markCities(one) {
  const q = $('find-city').value.trim().toLowerCase();
  const match = n => one ? n === one : q && n.toLowerCase().includes(q);
  const any = one || CITIES.some(c => match(c.city));
  for (const d of $('scatter').querySelectorAll('.dot')) {
    d.classList.toggle('dim', !!any && !match(d.dataset.c));
    d.classList.toggle('lit', !!match(d.dataset.c));
  }
  if (q && !one) {
    const hits = cityList().filter(c => match(c.city));
    $('h-top').textContent = hits.length ? `${hits.length} ${hits.length === 1 ? 'city matches' : 'cities match'}` : 'No city matches that search';
    $('top').innerHTML = hits.slice(0, 10).map(c => `<div class="row" data-tip="${esc(c.city)}"><span>${esc(c.city)}</span><i style="width:${c.rate}%"></i><b>${c.rate.toFixed(1)}</b></div>`).join('');
  }
}
function cityTip(name) {
  const c = cityList().find(c => c.city === name);
  return `<b>${esc(name)}</b>${nf.format(c.a)} accidents<br>${nf.format(c.k)} deaths, ${nf.format(c.inj)} injured<br>${c.rate.toFixed(1)} deaths per 100 accidents`;
}

function draw() {
  for (const b of $('years').children) b.setAttribute('aria-pressed', Number(b.dataset.y) === state.year);
  for (const b of $('metrics').children) b.setAttribute('aria-pressed', b.dataset.m === state.metric);
  drawHero(); drawMap(); drawPanel(); drawTime(); drawTable(); drawCities();
}

/* ---------- events ---------- */
let timer = null;
function stop() {
  clearInterval(timer); timer = null;
  document.body.classList.remove('playing');
  $('play').textContent = `Play ${YEARS[0]} to ${LAST}`;
}
$('play').onclick = () => {
  if (timer) return stop();
  state.year = YEARS[0]; draw();
  document.body.classList.add('playing');
  $('play').textContent = 'Stop';
  timer = setInterval(() => { state.year++; draw(); if (state.year === LAST) stop(); }, 1600);
};
const pickYear = e => {
  const b = e.target.closest('[data-y]');
  if (b) { stop(); state.year = Number(b.dataset.y); draw(); }
  return b;
};
const pickPlace = p => { state.place = p; drawMap(); drawPanel(); drawTable(); };

$('years').onclick = pickYear;
$('panel').onclick = e => {
  if (e.target.closest('[data-clear]')) return pickPlace(null);
  const b = pickYear(e);
  if (b) $('panel').querySelector('[aria-pressed=true]').focus({ preventScroll: true });
};
$('metrics').onclick = e => {
  const b = e.target.closest('[data-m]');
  if (b) { state.metric = state.sort = b.dataset.m; state.desc = true; draw(); }
};
$('tiles').onclick = e => {
  const b = e.target.closest('[data-tip]');
  if (b) { hideTip(); pickPlace(b.dataset.tip === state.place ? null : b.dataset.tip); }
};
$('cols').onclick = e => {
  const b = e.target.closest('[data-s]');
  if (!b) return;
  const k = b.dataset.s;
  state.desc = state.sort === k ? !state.desc : k !== 'name';
  state.sort = k; drawTable();
  $('cols').querySelector(`[data-s=${k}]`).focus();
};
$('rows').onclick = e => {
  const b = e.target.closest('[data-p]');
  if (b) { pickPlace(b.dataset.p); $('h-map').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }); }
};
$('find-state').oninput = $('big').onchange = drawTable;
$('more').onclick = () => { state.all = !state.all; drawTable(); };
$('find-city').oninput = drawCities;

hover($('tiles'), placeTip);
hover($('scatter'), cityTip);
hover($('top'), cityTip);
hover($('clock'), slot => {
  const now = TIMES.filter(t => t.year === state.year), v = now.find(t => t.slot === slot).accidents;
  return `<b>${slot}</b>${nf.format(v)} accidents<br>${(100 * v / now.reduce((s, t) => s + t.accidents, 0)).toFixed(1)}% of ${state.year}`;
});
$('top').addEventListener('pointerover', e => { const r = e.target.closest('[data-tip]'); if (r) markCities(r.dataset.tip); });
$('top').addEventListener('pointerleave', () => markCities());

const root = document.documentElement;
const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches;
const nameTheme = () => { $('theme').textContent = isDark() ? 'Light mode' : 'Dark mode'; };
try { const t = localStorage.getItem('theme'); if (t) root.dataset.theme = t; } catch { /* storage is off */ }
$('theme').onclick = () => {
  root.dataset.theme = isDark() ? 'light' : 'dark';
  try { localStorage.setItem('theme', root.dataset.theme); } catch { /* storage is off */ }
  nameTheme();
};
nameTheme();

draw();
const resize = new ResizeObserver(drawCities);
resize.observe($('scatter').parentElement);
}
