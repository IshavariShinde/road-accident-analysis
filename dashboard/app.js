'use strict';
{
const $ = id => document.getElementById(id);
const { years: YEARS, states: RAW, times: TIMES, cities: CITIES } = DATA;
const LAST = YEARS[YEARS.length - 1];
const MIN = 1000; // below this many accidents, rates are too unstable to compare
const FONT = 'Overpass, "Segoe UI", Arial, sans-serif';

// Slate dusk palette. The ramp runs from low to high.
const T = {
  bg: '#25333e', panel: '#30414e', line: '#455a69', ink: '#f7eee4', soft: '#c5c6c4', edge: '#75899a', accent: '#e0c4a8', onAccent: '#1c2831', accidents: '#a9c6da', killed: '#e0a27c', none: '#4d565c', act: '#dcc3aa', onAct: '#1f2c36', day: '#dcc3aa', night: '#6f8da3',
  ramp: ['#46647a', '#64829a', '#8c9fae', '#b5b0aa', '#d6bea8', '#f3e2d0'],
};
const { ink: INK, soft: SOFT, line: LINE, accent: LAMP, accidents: BLUE, killed: RED, none: GREY, ramp: RAMP } = T;
const TIP = { backgroundColor: T.panel, borderColor: T.edge, textStyle: { color: INK, fontFamily: FONT, fontSize: 14 }, confine: true };

const METRICS = {
  rate: { label: 'Deaths per 100', long: 'deaths per 100 accidents', title: 'Deaths per 100 accidents' },
  accidents: { label: 'Accidents', long: 'accidents', title: 'Accidents' },
  killed: { label: 'Deaths', long: 'deaths', title: 'Deaths' },
};

/* ---------- data ---------- */
// The map draws these two former territories as one, so add their figures together.
const STATES = { ...RAW };
{
  const a = RAW['Dadra & Nagar Haveli'], b = RAW['Daman & Diu'], both = { accidents: {}, killed: {} };
  for (const k of ['accidents', 'killed']) for (const y of YEARS)
    both[k][y] = a[k][y] == null && b[k][y] == null ? null : (a[k][y] || 0) + (b[k][y] || 0);
  delete STATES['Dadra & Nagar Haveli']; delete STATES['Daman & Diu'];
  STATES['Dadra & Nagar Haveli and Daman & Diu'] = both;
}
const NAMES = Object.keys(STATES).sort();
const INDIA = { accidents: {}, killed: {} };
for (const k of ['accidents', 'killed']) for (const y of YEARS) INDIA[k][y] = NAMES.reduce((t, n) => t + (STATES[n][k][y] || 0), 0);

// City centres: [longitude, latitude]
const AT = {
  Agra: [78.01, 27.18], Ahmedabad: [72.57, 23.02], Prayagraj: [81.85, 25.44], Amritsar: [74.87, 31.63], 'Asansol Durgapur': [87.1, 23.6],
  Aurangabad: [75.34, 19.88], Bengaluru: [77.59, 12.97], Bhopal: [77.41, 23.26], Chandigarh: [76.78, 30.73], Chennai: [80.27, 13.08],
  Coimbatore: [76.96, 11.02], Delhi: [77.21, 28.61], Dhanbad: [86.43, 23.8], Faridabad: [77.31, 28.41], Ghaziabad: [77.44, 28.67],
  Gwalior: [78.18, 26.22], Hyderabad: [78.49, 17.39], Indore: [75.86, 22.72], Jabalpur: [79.93, 23.18], Jaipur: [75.79, 26.91],
  Jamshedpur: [86.2, 22.8], Jodhpur: [73.02, 26.24], Kannur: [75.37, 11.87], Kanpur: [80.33, 26.45], Kozhikode: [75.78, 11.26],
  Kochi: [76.27, 9.93], Kolkata: [88.36, 22.57], Kollam: [76.61, 8.89], Kota: [75.86, 25.21], Lucknow: [80.95, 26.85],
  Ludhiana: [75.86, 30.9], Madurai: [78.12, 9.93], Malappuram: [76.07, 11.05], Meerut: [77.71, 28.98], Mumbai: [72.88, 19.08],
  Nagpur: [79.09, 21.15], Nashik: [73.79, 20], Patna: [85.14, 25.59], Pune: [73.86, 18.52], Raipur: [81.63, 21.25],
  Rajkot: [70.8, 22.3], Srinagar: [74.8, 34.08], Surat: [72.83, 21.17], Thiruvananthapuram: [76.94, 8.52], Thrissur: [76.21, 10.53],
  Tiruchirappalli: [78.7, 10.79], Vadodara: [73.18, 22.31], Varanasi: [82.97, 25.32], Vijayawada: [80.65, 16.51], Visakhapatnam: [83.22, 17.69],
};

// Short names for states whose block is too small for the full name
const CODES = {
  'Andhra Pradesh': 'AP', 'Assam': 'AS', 'Bihar': 'BR', 'Chhattisgarh': 'CG', 'Delhi': 'DL', 'Goa': 'GA', 'Gujarat': 'GJ', 'Haryana': 'HR',
  'Himachal Pradesh': 'HP', 'J&K': 'JK', 'Jharkhand': 'JH', 'Odisha': 'OD', 'Puducherry': 'PY', 'Punjab': 'PB', 'Rajasthan': 'RJ',
  'Telangana': 'TG', 'Uttarakhand': 'UK', 'West Bengal': 'WB',
};

const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const hasGL = (() => { try { return !!document.createElement('canvas').getContext('webgl'); } catch { return false; } })();
const state = {
  year: LAST, metric: 'rate', place: null, sort: 'rate', desc: true, city: '',
  view: hasGL && !matchMedia('(pointer:coarse)').matches ? '3d' : 'flat', // on touch screens a 3D map would block scrolling
};

/* ---------- helpers ---------- */
const nf = new Intl.NumberFormat('en-US');
const fmt = (v, m) => v == null ? 'n/a' : m === 'rate' ? v.toFixed(1) : nf.format(Math.round(v));
const short = v => v >= 1e5 ? Math.round(v / 1e3) + 'K' : v >= 1e4 ? (v / 1e3).toFixed(1).replace('.0', '') + 'K' : nf.format(v);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const pct = (a, b) => a == null || !b ? null : 100 * (a - b) / b;
const signed = p => p == null ? 'n/a' : (p > 0 ? '+' : p < 0 ? '\u2212' : '') + Math.abs(p).toFixed(1) + '%';
const daysIn = y => y % 4 ? 365 : 366;
function value(n, m, y = state.year) {
  const s = n ? STATES[n] : INDIA, a = s.accidents[y], k = s.killed[y];
  return m !== 'rate' ? s[m][y] ?? null : a && k != null ? 100 * k / a : null;
}
const small = (n, y = state.year) => (value(n, 'accidents', y) || 0) < MIN;
const usable = (n, m, y) => value(n, m, y) != null && !(m === 'rate' && small(n, y));

const MAX = {}; // one scale for every year, so colors stay comparable while the years play
for (const m in METRICS) MAX[m] = Math.max(...NAMES.flatMap(n => YEARS.map(y => usable(n, m, y) ? value(n, m, y) : 0)));

function heat(t) {
  const p = Math.max(0, Math.min(1, t)) * (RAMP.length - 1), i = Math.min(RAMP.length - 2, Math.floor(p)), f = p - i;
  const c = [1, 3, 5].map(k => Math.round(parseInt(RAMP[i].slice(k, k + 2), 16) * (1 - f) + parseInt(RAMP[i + 1].slice(k, k + 2), 16) * f));
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
}
// Dark or light text, whichever reads better on the color
const lum = c => [1, 3, 5].reduce((t, k, i) => { const v = parseInt(c.slice(k, k + 2), 16) / 255; return t + [.2126, .7152, .0722][i] * (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); }, 0);
const onColor = c => lum(c) > .2 ? '#241812' : '#fffaf4';
const color = (n, m) => usable(n, m) ? heat(value(n, m) / MAX[m]) : GREY;
const fade = (a, b, across) => new echarts.graphic.LinearGradient(0, 0, across ? 1 : 0, across ? 0 : 1, [{ offset: 0, color: a }, { offset: 1, color: b }]);

const card = n => {
  if (value(n, 'accidents') == null) return `<b>${esc(n)}</b><br>Not reported in ${state.year}`;
  return `<b>${esc(n)}</b><br>${fmt(value(n, 'accidents'))} accidents<br>${fmt(value(n, 'killed'))} deaths<br>${fmt(value(n, 'rate'), 'rate')} deaths per 100 accidents` +
    (small(n) ? '<br>Few accidents, so the rate is unstable' : '');
};

/* ---------- charts ---------- */
const charts = {};
const chart = id => charts[id] || (charts[id] = echarts.init($(id)));
const BASE = { textStyle: { fontFamily: FONT }, animation: !calm, animationDuration: 900, animationDurationUpdate: 900 };
function onClick(c, fn) { c.off('click'); c.on('click', fn); }

function drawKpis() {
  const { place: n, year: y } = state, prev = YEARS.includes(y - 1) ? y - 1 : null;
  const a = value(n, 'accidents'), k = value(n, 'killed'), r = value(n, 'rate');
  const perDay = (v, t) => v == null ? null : v / daysIn(t), df = v => v < 10 ? v.toFixed(1) : String(Math.round(v));
  const note = (now, before, show) => !prev ? 'First year of data' : now == null || before == null ? `No figure to compare for ${prev}` : show(before);
  const was = m => prev && value(n, m, prev), d = perDay(k, y);
  const rows = [
    ['Accidents', a, v => fmt(v), note(a, was('accidents'), b => `${signed(pct(a, b))} from ${prev}`)],
    ['Deaths', k, v => fmt(v), note(k, was('killed'), b => `${signed(pct(k, b))} from ${prev}`)],
    ['Deaths per 100 accidents', r, v => fmt(v, 'rate'), note(r, was('rate'), b => `${fmt(b, 'rate')} in ${prev}`)],
    ['Deaths per day', d, df, note(d, prev && perDay(was('killed'), prev), b => `${df(b)} in ${prev}`)],
  ];
  if (!$('kpis').children.length) $('kpis').innerHTML = rows.map(r => `<div class="kpi"><small>${r[0]}</small><b></b><small></small></div>`).join('');
  rows.forEach(([, to, f, text], i) => {
    const el = $('kpis').children[i], num = el.children[1];
    el.children[2].textContent = text;
    const from = num.goal || 0, start = performance.now();
    num.goal = to;
    if (to == null || calm || document.hidden) { num.textContent = to == null ? 'n/a' : f(to); return; }
    const step = now => {
      if (num.goal !== to) return; // a newer value took over
      const t = Math.max(0, Math.min(1, (now - start) / 700));
      num.textContent = f(t === 1 ? to : from + (to - from) * (1 - (1 - t) ** 3));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  $('sub').textContent = `${n || 'All India'}, ${y}` + (n ? '' : `: one death every ${(daysIn(y) * 1440 / k).toFixed(1)} minutes`);
}

let drawnView = null;
function drawMap() {
  const { metric: m, view } = state, first = drawnView !== view;
  $('map-title').textContent = `${METRICS[m].title} by state, ${state.year}`;
  $('map-help').textContent = view === '3d' ? 'Taller and lighter means higher. Drag to turn the map, and click a state to explore it.' : 'Select a state to explore it. Dots are cities, sized by deaths.';
  $('key').innerHTML = `<span>0</span><i style="background:linear-gradient(90deg,${RAMP})"></i><span>${fmt(MAX[m], m)} ${METRICS[m].long}</span><u></u><span>${m === 'rate' ? 'Under 1,000 accidents, or not reported' : 'Not reported'}</span>`;
  if (first && charts.map) { charts.map.dispose(); delete charts.map; }
  const c = chart('map');
  drawnView = view;
  const tooltip = { ...TIP, trigger: 'item', formatter: p => p.seriesName === 'cities' ? cityCard(p.name) : STATES[p.name] ? card(p.name) : '' };
  if (view === '3d') {
    c.setOption({
      ...BASE, tooltip,
      series: [{
        type: 'map3D', map: 'india', name: 'states', boxWidth: 90, regionHeight: 2, shading: 'lambert',
        ...(first ? { viewControl: { distance: 130, alpha: 66, beta: 6, minAlpha: 20, maxAlpha: 88, zoomSensitivity: 0, panSensitivity: 0, animation: !calm, center: [0, -5, 3] } } : {}),
        light: { main: { intensity: .75, alpha: 55, beta: 30, shadow: true, shadowQuality: 'medium' }, ambient: { intensity: .38 } },
        itemStyle: { borderWidth: .8, borderColor: T.bg, color: GREY },
        label: { show: false }, emphasis: { label: { show: false }, itemStyle: { color: LAMP } },
        data: NAMES.map(n => ({
          name: n, value: value(n, m) ?? 0, height: usable(n, m) ? 1.5 + 9 * value(n, m) / MAX[m] : 1.2,
          itemStyle: { color: color(n, m), borderColor: n === state.place ? INK : T.bg, borderWidth: n === state.place ? 3 : .8 },
        })),
      }],
    });
  } else {
    c.setOption({
      ...BASE, tooltip,
      geo: {
        map: 'india', roam: false, layoutCenter: ['50%', '50%'], layoutSize: '100%', aspectScale: .92,
        itemStyle: { areaColor: GREY, borderColor: T.bg, borderWidth: 1 }, emphasis: { label: { show: false }, itemStyle: { areaColor: LAMP } },
        regions: NAMES.map(n => ({ name: n, itemStyle: { areaColor: color(n, m), ...(n === state.place ? { borderColor: INK, borderWidth: 3 } : {}) } })),
      },
      series: [
        { type: 'map', map: 'india', geoIndex: 0, name: 'states', data: NAMES.map(n => ({ name: n, value: value(n, m) })) },
        {
          type: 'effectScatter', name: 'cities', coordinateSystem: 'geo', symbolSize: d => 3 + Math.sqrt(d[2]) / 4,
          showEffectOn: calm ? 'emphasis' : 'render', rippleEffect: { scale: 2.6, brushType: 'stroke' },
          itemStyle: { color: INK, borderColor: T.panel, borderWidth: 1.5 }, data: cityList().map(d => ({ name: d.city, value: [...AT[d.city], d.k] })),
        },
      ],
    });
  }
  onClick(c, p => { if (p.seriesName !== 'cities' && STATES[p.name]) pick(p.name); });
}

function drawTrend() {
  const n = state.place;
  $('trend-title').textContent = `Five-year trend: ${n || 'All India'}`;
  const line = (key, i, col) => ({
    type: 'line', name: METRICS[key].title, xAxisIndex: i, yAxisIndex: i, smooth: .35, symbol: 'circle', symbolSize: (v, p) => YEARS[p.dataIndex] === state.year ? 15 : 8,
    data: YEARS.map(y => ({ value: value(n, key, y), label: { show: value(n, key, y) != null, color: y === state.year ? INK : SOFT, fontWeight: y === state.year ? 800 : 400 } })),
    lineStyle: { width: 4, color: col, shadowBlur: 14, shadowColor: col + '88' }, itemStyle: { color: col, borderColor: T.panel, borderWidth: 2 },
    label: { position: 'top', fontFamily: FONT, fontSize: 13, formatter: p => short(p.value) }, areaStyle: { color: fade(col + '99', col + '00') },
  });
  const axis = i => ({ gridIndex: i, type: 'category', data: YEARS.map(String), boundaryGap: false, axisTick: { show: false }, axisLine: { lineStyle: { color: LINE } }, axisLabel: { color: SOFT, fontSize: 13, formatter: y => innerWidth < 600 ? '\u2019' + y.slice(2) : y } });
  const c = chart('trend');
  c.setOption({
    ...BASE, tooltip: { ...TIP, trigger: 'axis', axisPointer: { lineStyle: { color: LAMP } }, valueFormatter: v => v == null ? 'Not reported' : nf.format(v) },
    title: [{ text: 'Accidents', left: 0 }, { text: 'Deaths', left: '54%' }].map((t, i) => ({ ...t, top: 4, textStyle: { color: [BLUE, RED][i], fontSize: 15, fontFamily: FONT, fontWeight: 600 } })),
    grid: [{ left: 22, right: '55%', top: 62, bottom: 28 }, { left: '58%', right: 22, top: 62, bottom: 28 }],
    xAxis: [axis(0), axis(1)], yAxis: [0, 1].map(i => ({ gridIndex: i, type: 'value', show: false, min: 0 })),
    series: [line('accidents', 0, BLUE), line('killed', 1, RED)],
  });
  onClick(c, p => setYear(YEARS[p.dataIndex]));
}

const SLOTS = [...new Set(TIMES.filter(t => t.period !== 'Unknown').map(t => t.slot))].sort();
const SLOT_MAX = Math.max(...TIMES.map(t => t.accidents));
const hour = h => { h = Number(h) % 24; return (h % 12 || 12) + (h < 12 ? ' am' : ' pm'); };
const span = s => s.split('-').map(x => hour(x.slice(0, 2))).join(' to ');
function drawClock() {
  const now = TIMES.filter(t => t.year === state.year), known = now.filter(t => t.period !== 'Unknown');
  const add = l => l.reduce((s, t) => s + t.accidents, 0), total = add(now);
  const night = 100 * add(known.filter(t => t.period === 'Night')) / add(known);
  const narrow = innerWidth < 600;
  const peak = known.reduce((a, b) => b.accidents > a.accidents ? b : a);
  $('clock-note').textContent = `All India, ${state.year}. ${span(peak.slot)} is the worst slot, with ${(100 * peak.accidents / total).toFixed(1)}% of accidents.`;
  chart('clock').setOption({
    ...BASE,
    tooltip: { ...TIP, formatter: p => p.seriesName === 'ring' ? p.name : `<b>${span(SLOTS[p.dataIndex])}</b><br>${nf.format(p.value)} accidents<br>${(100 * p.value / total).toFixed(1)}% of ${state.year}` },
    title: { text: night.toFixed(1) + '%', subtext: narrow ? 'at night' : '6 pm to 6 am', left: 'center', top: 'center', itemGap: 2, textStyle: { color: INK, fontSize: narrow ? 20 : 25, fontWeight: 800, fontFamily: FONT }, subtextStyle: { color: SOFT, fontSize: narrow ? 12 : 13, fontFamily: FONT } },
    polar: { radius: narrow ? ['25%', '62%'] : ['27%', '80%'] },
    angleAxis: { type: 'category', data: SLOTS.map(span), startAngle: 90, axisTick: { show: false }, axisLine: { show: false }, axisLabel: { color: INK, fontSize: 13, margin: 18, formatter: s => s.replace(' to ', '\nto ') } },
    radiusAxis: { max: SLOT_MAX, axisLabel: { show: false }, axisLine: { show: false }, axisTick: { show: false }, splitLine: { lineStyle: { color: LINE } } },
    series: [
      {
        type: 'bar', coordinateSystem: 'polar', name: 'accidents', barCategoryGap: '8%',
        data: SLOTS.map(s => { const v = known.find(t => t.slot === s).accidents; return { value: v, itemStyle: { color: heat(v / SLOT_MAX), borderRadius: 6, ...(s === peak.slot ? { shadowBlur: 18, shadowColor: LAMP } : {}) } }; }),
      },
      {
        type: 'pie', name: 'ring', radius: narrow ? ['64%', '67%'] : ['82%', '85%'], startAngle: 90, label: { show: false }, emphasis: { scale: false }, itemStyle: { borderColor: T.panel, borderWidth: 2 },
        data: [{ value: 6, name: 'Night', itemStyle: { color: T.night } }, { value: 12, name: 'Day', itemStyle: { color: T.day } }, { value: 6, name: 'Night', itemStyle: { color: T.night } }],
      },
    ],
  });
}

function drawRace() {
  const m = state.metric, c = chart('race');
  $('race-title').textContent = `Top 10 states by ${METRICS[m].long}, ${state.year}`;
  c.setOption({
    ...BASE, animationDuration: 0, animationDurationUpdate: calm ? 0 : 1300, animationEasing: 'linear', animationEasingUpdate: 'linear',
    tooltip: { ...TIP, formatter: p => card(p.name) },
    grid: { left: 118, right: 62, top: 4, bottom: 4 },
    xAxis: { max: MAX[m], show: false },
    yAxis: { type: 'category', inverse: true, max: 9, data: NAMES, axisTick: { show: false }, axisLine: { show: false }, animationDuration: 300, animationDurationUpdate: 300, axisLabel: { color: INK, fontSize: 14, fontWeight: 600 } },
    series: [{
      type: 'bar', realtimeSort: true, barWidth: '68%',
      data: NAMES.map(n => ({ value: usable(n, m) ? value(n, m) : 0, itemStyle: { color: fade(RAMP[1], color(n, m), true), borderRadius: [0, 6, 6, 0], borderColor: INK, borderWidth: n === state.place ? 3 : 0 } })),
      label: { show: true, position: 'right', color: INK, fontWeight: 800, fontSize: 14, fontFamily: FONT, valueAnimation: !calm, formatter: p => fmt(Number(p.value), m) },
    }],
  });
  onClick(c, p => pick(p.name));
}

function drawTree() {
  const c = chart('tree'), scale = innerWidth < 600 ? 2 : 1;
  const name = n => {
    const share = 100 * value(n, 'accidents') / value(null, 'accidents'), code = CODES[n];
    if (share < .33 * scale) return '';
    if (code && share < 1.8 * scale) return code;
    return `${code && share < 5.5 * scale && n.length > 9 ? code : n}\n${short(value(n, 'accidents'))}`;
  };
  c.setOption({
    ...BASE, tooltip: { ...TIP, formatter: p => STATES[p.name] ? card(p.name) : '' },
    series: [{
      type: 'treemap', roam: false, nodeClick: false, breadcrumb: { show: false }, left: 0, right: 0, top: 0, bottom: 0,
      itemStyle: { gapWidth: 3, borderColor: T.panel, borderWidth: 0 }, label: { fontFamily: FONT, overflow: 'truncate' },
      data: NAMES.filter(n => value(n, 'accidents')).map(n => ({
        name: n, value: value(n, 'accidents'), itemStyle: { color: color(n, 'rate'), borderColor: INK, borderWidth: n === state.place ? 3 : 0 },
        label: { color: onColor(color(n, 'rate')), fontSize: scale > 1 ? 13 : 15, fontWeight: 800, lineHeight: 18, formatter: () => name(n) },
      })),
    }],
  });
  onClick(c, p => { if (STATES[p.name]) pick(p.name); });
}

/* Cities: the source report covers 2022 and 2023 only */
const cityYear = () => state.year === 2022 ? 2022 : 2023;
const cityList = () => CITIES.map(c => {
  const y = cityYear(), a = c['accidents_' + y], k = c['killed_' + y];
  return { city: c.city, a, k, inj: c['injured_' + y], rate: 100 * k / a };
});
const cityCard = name => {
  const c = cityList().find(c => c.city === name);
  return `<b>${esc(name)}, ${cityYear()}</b><br>${nf.format(c.a)} accidents<br>${nf.format(c.k)} deaths, ${nf.format(c.inj)} injured<br>${c.rate.toFixed(1)} deaths per 100 accidents`;
};
function drawCities() {
  const y = cityYear(), q = state.city.trim().toLowerCase(), narrow = innerWidth < 600;
  const list = cityList().sort((a, b) => b.k - a.k), hit = d => !!q && d.city.toLowerCase().includes(q), any = list.some(hit);
  const named = new Set(narrow ? ['Ludhiana', 'Delhi', 'Bengaluru', 'Kanpur'] : ['Ludhiana', 'Amritsar', 'Patna', 'Varanasi', 'Delhi', 'Bengaluru', 'Jaipur', 'Mumbai', 'Kanpur', 'Indore', 'Jabalpur', 'Chennai']);
  $('city-note').textContent = q && !any ? 'No city matches that search. Try a shorter name.' :
    `50 cities, ${y}. Bubble size shows deaths.` + (state.year === y ? '' : ` The source has no city figures for ${state.year}.`);
  const axis = { min: 0, axisLabel: { color: SOFT, fontSize: 13, showMaxLabel: false, formatter: v => nf.format(v) }, splitLine: { lineStyle: { color: LINE } }, axisLine: { show: false } };
  chart('cities').setOption({
    ...BASE, tooltip: { ...TIP, formatter: p => cityCard(p.name) },
    grid: { left: 44, right: 26, top: 44, bottom: 52 },
    xAxis: { ...axis, name: `Accidents in ${y}`, nameLocation: 'middle', nameGap: 32, nameTextStyle: { color: SOFT, fontSize: 14 }, max: 6500, interval: narrow ? 2000 : 1000 },
    yAxis: { ...axis, name: 'Deaths per 100 accidents', nameTextStyle: { color: SOFT, fontSize: 14, align: 'left', padding: [0, 0, 6, -36] }, max: 90, interval: 20 },
    series: [{
      type: 'scatter', symbolSize: d => Math.sqrt(d[2]) * (narrow ? .9 : 1.5),
      data: list.map(d => {
        const on = hit(d), col = heat(d.rate / MAX.rate);
        return {
          name: d.city, value: [d.a, d.rate, d.k],
          itemStyle: { color: col, opacity: any ? on ? 1 : .12 : .85, borderColor: on ? INK : T.panel, borderWidth: on ? 3 : 1.5, shadowBlur: any && !on ? 0 : 8, shadowColor: col + '88' },
          label: { show: any ? on : named.has(d.city), position: d.a > 5400 ? 'top' : 'right', formatter: '{b}', color: INK, fontSize: 13, fontWeight: 600, fontFamily: FONT },
        };
      }),
      labelLayout: { hideOverlap: true }, emphasis: { scale: 1.25 },
    }],
  });
}

const COLS = [['name', 'State'], ['accidents', 'Accidents'], ['killed', 'Deaths'], ['rate', 'Per 100'], ['change', 'Change']];
function drawTable() {
  const { sort, desc, year: y } = state, dir = desc ? -1 : 1;
  const list = NAMES.map(name => ({ name, accidents: value(name, 'accidents'), killed: value(name, 'killed'), rate: value(name, 'rate'), change: pct(value(name, 'accidents'), value(name, 'accidents', y - 1)) }));
  list.sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) * dir : a[sort] == null || b[sort] == null ? (a[sort] == null) - (b[sort] == null) : (a[sort] - b[sort]) * dir);
  $('cols').innerHTML = COLS.map(([k, l]) => `<th scope="col" ${k === sort ? `aria-sort="${desc ? 'descending' : 'ascending'}"` : ''}><button type="button" data-s="${k}">${l}</button></th>`).join('');
  $('rows').innerHTML = list.map(r => `<tr><td>${esc(r.name)}</td><td>${fmt(r.accidents)}</td><td>${fmt(r.killed)}</td><td>${fmt(r.rate, 'rate')}</td><td>${signed(r.change)}</td></tr>`).join('');
}

/* ---------- state changes ---------- */
function press() {
  for (const b of $('years').children) b.setAttribute('aria-pressed', Number(b.dataset.y) === state.year);
  for (const b of $('metrics').children) b.setAttribute('aria-pressed', b.dataset.m === state.metric);
  for (const b of $('views').children) b.setAttribute('aria-pressed', b.dataset.v === state.view);
  $('place').value = state.place || '';
}
function draw() { press(); drawKpis(); drawMap(); drawTrend(); drawClock(); drawRace(); drawTree(); drawCities(); drawTable(); }
function show(n) { state.place = n; press(); drawKpis(); drawMap(); drawTrend(); drawRace(); drawTree(); }
const pick = n => show(n === state.place ? null : n);
let timer = null;
function stop() { clearInterval(timer); timer = null; document.body.classList.remove('playing'); $('play').textContent = 'Play years'; }
function setYear(y) { stop(); state.year = y; draw(); }

$('years').innerHTML = YEARS.map(y => `<button type="button" data-y="${y}">${y}</button>`).join('');
$('metrics').innerHTML = Object.entries(METRICS).map(([k, m]) => `<button type="button" data-m="${k}">${m.label}</button>`).join('');
$('place').innerHTML = '<option value="">All India</option>' + NAMES.map(n => `<option>${esc(n)}</option>`).join('');
$('city-list').innerHTML = CITIES.map(c => `<option>${esc(c.city)}</option>`).join('');
$('views').hidden = !hasGL;

$('years').onclick = e => { const b = e.target.closest('[data-y]'); if (b) setYear(Number(b.dataset.y)); };
$('metrics').onclick = e => { const b = e.target.closest('[data-m]'); if (b) { state.metric = b.dataset.m; press(); drawMap(); drawRace(); } };
$('views').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { state.view = b.dataset.v; press(); drawMap(); } };
$('place').onchange = e => show(e.target.value || null);
$('find').oninput = e => { state.city = e.target.value; drawCities(); };
$('cols').onclick = e => {
  const b = e.target.closest('[data-s]'); if (!b) return;
  const k = b.dataset.s; state.desc = state.sort === k ? !state.desc : k !== 'name'; state.sort = k;
  drawTable(); $('cols').querySelector(`[data-s=${k}]`).focus();
};
$('play').onclick = () => {
  if (timer) return stop();
  state.year = YEARS[0]; draw();
  document.body.classList.add('playing'); $('play').textContent = 'Stop';
  timer = setInterval(() => { state.year++; draw(); if (state.year === LAST) stop(); }, 2000);
};

echarts.registerMap('india', INDIA_MAP);
let width = innerWidth;
addEventListener('resize', () => {
  if (innerWidth === width) return;
  width = innerWidth;
  for (const c of Object.values(charts)) c.resize();
  if (charts.cities) { drawTrend(); drawClock(); drawTree(); drawCities(); }
});
// Canvas text does not update when a web font arrives late, so wait briefly for it.
Promise.race([document.fonts.load('600 14px Overpass').catch(() => {}), new Promise(r => setTimeout(r, 1200))]).then(draw);
}
