/* =========================================================
   Harvest · Crop Yield Predictor
   ========================================================= */
const { cropInfo, models, bestModel } = window.APP;
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const form = $('#farm-form');
const hero = $('#hero');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const REQUIRED = { Crop: 'crop', Country: 'country', Region: 'region', Soil_Type: 'soil', Weather_Condition: 'weather' };

const state = {
  model: models.some(m => m.name === localStorage.getItem('model') && m.available) ? localStorage.getItem('model') : bestModel,
  unit: ['acre', 'maund'].includes(localStorage.getItem('unit')) ? localStorage.getItem('unit') : 'ha',
  result: null,
  touched: new Set(),
  recoOn: {},
  recoSignature: '',
  shown: false,
};

// =========================================================
// Units
// =========================================================
const KG_ACRE_PER_T_HA = 1000 / 2.471;
const KG_PER_MAUND = 40;
const fmt = v => state.unit === 'ha' ? v.toFixed(2)
  : state.unit === 'maund' ? (v * KG_ACRE_PER_T_HA / KG_PER_MAUND).toFixed(1)
  : Math.round(v * KG_ACRE_PER_T_HA).toLocaleString('en');
const fmtSigned = v => (v >= 0 ? '+' : '−') + fmt(Math.abs(v));
const unitShort = () => t('u.short.' + state.unit);
const unitLong = () => t('u.long.' + state.unit);

function applyUnitLabels() {
  $$('.unit-short').forEach(el => { el.textContent = unitShort(); });
  $$('.unit-long').forEach(el => { el.textContent = unitLong(); });
}

$(`input[name="unit"][value="${state.unit}"]`).checked = true;
$$('input[name="unit"]').forEach(r => r.addEventListener('change', e => {
  state.unit = e.target.value;
  localStorage.setItem('unit', state.unit);
  applyUnitLabels();
  if (state.result) render(state.result, { quiet: true });
  renderPins();
}));

// =========================================================
// Crop icons
// =========================================================
const ICONS = {
  Wheat:   '<path d="M12 22V6"/><path d="M12 9c-2-1-3-3-3-5 2 1 3 3 3 5zM12 9c2-1 3-3 3-5-2 1-3 3-3 5zM12 13c-2-1-3-3-3-5 2 1 3 3 3 5zM12 13c2-1 3-3 3-5-2 1-3 3-3 5zM12 17c-2-1-3-3-3-5 2 1 3 3 3 5zM12 17c2-1 3-3 3-5-2 1-3 3-3 5z"/>',
  Maize:   '<path d="M12 21c-3 0-4-6-4-10s2-8 4-8 4 4 4 8-1 10-4 10z"/><path d="M10 8h4M9.5 11.5h5M10 15h4"/><path d="M8 13c-3 1-4 5-4 8M16 13c3 1 4 5 4 8"/>',
  Rice:    '<path d="M6 22c0-8 3-14 8-17"/><path d="M14 5c2 1 3 3 3 6M13 8c2 1 3 3 3 6M11 11c2 1 2.5 3 2.5 6"/>',
  Soybean: '<path d="M7 19c-2-2-1-6 2-9s7-5 9-3 1 6-2 9-7 5-9 3z"/><circle cx="10" cy="15" r="1.3"/><circle cx="13" cy="12" r="1.3"/><circle cx="16" cy="9" r="1.3"/>',
  Cotton:  '<circle cx="9" cy="10" r="3.2"/><circle cx="15" cy="10" r="3.2"/><circle cx="12" cy="14.5" r="3.2"/><path d="M12 18v4"/>',
  Barley:  '<path d="M12 22V8"/><path d="M12 8l-3-5M12 8l3-5M12 12l-4-4M12 12l4-4M12 16l-4-4M12 16l4-4"/>',
};
$$('svg.icon[data-crop]').forEach(svg => { svg.innerHTML = ICONS[svg.dataset.crop]; });

// =========================================================
// Reading the form
// =========================================================
const val = name => {
  const el = form.elements[name];
  return el instanceof RadioNodeList ? el.value : el.value;
};
const crop = () => val('Crop');

function readFarm() {
  return {
    Crop: val('Crop'), Country: val('Country'), Region: val('Region'),
    Soil_Type: val('Soil_Type'), Weather_Condition: val('Weather_Condition'),
    Irrigation_Used: form.elements['Irrigation_Used'].checked ? 'Yes' : 'No',
    Soil_pH: val('Soil_pH'), Year: val('Year'), Rainfall_mm: val('Rainfall_mm'),
    Temperature_Celsius: val('Temperature_Celsius'), Fertilizer_kg_per_ha: val('Fertilizer_kg_per_ha'),
    Days_to_Harvest: val('Days_to_Harvest'), Prev_5yr_Avg_Yield: val('Prev_5yr_Avg_Yield'),
    model: state.model,
    lang: LANG,
  };
}

const missing = () => Object.keys(REQUIRED).filter(name => !val(name));

function listWords(words) {
  const comma = LANG === 'ur' ? '، ' : ', ';
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(comma)} ${t('and')} ${words.at(-1)}`;
}

// =========================================================
// Sliders: fill, value, good zone, hint
// =========================================================
const SLIDERS = {
  Rainfall_mm:          { out: '#out-rain', show: v => `${Math.round(v).toLocaleString('en')} ${t('mm')}` },
  Temperature_Celsius:  { out: '#out-temp', show: v => `${(+v).toFixed(1).replace('.0', '')} °C` },
  Soil_pH:              { out: '#out-ph',   show: v => `${(+v).toFixed(1)} · ${t(v < 6 ? 'ph.acidic' : v > 7.3 ? 'ph.alkaline' : 'ph.neutral')}` },
  Fertilizer_kg_per_ha: { out: '#out-fert', show: v => +v === 0 ? t('f.none') : `${v} ${t('kgha')}` },
};

function pct(input, v = +input.value) {
  return ((v - +input.min) / (+input.max - +input.min)) * 100;
}

function updateSliders() {
  for (const [name, cfg] of Object.entries(SLIDERS)) {
    const input = form.elements[name];
    input.style.setProperty('--p', `${pct(input)}%`);
    $(cfg.out).textContent = cfg.show(input.value);
  }

  const info = cropInfo[crop()];
  setZone('#range-rain', 'Rainfall_mm', info && info.rain_zone);
  setZone('#range-temp', 'Temperature_Celsius', info && info.temp_zone);
  setZone('#range-ph', 'Soil_pH', [6, 7]);

  const name = LANG === 'ur' ? nm(crop()) : (crop() || '').toLowerCase();
  setHint('#hint-rain', 'Rainfall_mm', info && info.rain_zone, t('f.rain_hint'), z => t('hint.rain', { crop: name, a: z[0], b: z[1] }));
  setHint('#hint-temp', 'Temperature_Celsius', info && info.temp_zone, t('f.temp_hint'), z => t('hint.temp', { crop: name, a: z[0], b: z[1] }));
}

function setZone(sel, name, zone) {
  const el = $(`${sel} .zone`);
  if (!zone) { el.style.opacity = 0; return; }
  const input = form.elements[name];
  const a = Math.max(pct(input, zone[0]), 0), b = Math.min(pct(input, zone[1]), 100);
  Object.assign(el.style, { opacity: 1, left: `${a}%`, width: `${b - a}%` });
}

function setHint(sel, name, zone, fallback, describe) {
  const el = $(sel);
  if (!zone) { el.textContent = fallback; return; }
  const v = +form.elements[name].value;
  const [word, cls] = v < zone[0] ? ['Low', 'low'] : v > zone[1] ? ['High', 'high'] : ['Good', 'ok'];
  el.innerHTML = `<b class="${cls}">${t('hint.' + word)}</b> · ${describe(zone)}`;
}

// When a crop is picked, untouched fields take typical values for that crop
function applyCropDefaults() {
  const info = cropInfo[crop()];
  if (!info) return;
  const defaults = { Rainfall_mm: info.rain, Temperature_Celsius: info.temp, Fertilizer_kg_per_ha: info.fert,
                     Soil_pH: info.ph, Days_to_Harvest: info.days };
  for (const [name, v] of Object.entries(defaults)) {
    if (!state.touched.has(name)) form.elements[name].value = v;
  }
}

// =========================================================
// Status, errors
// =========================================================
function setStatus(kind, text) {
  const el = $('#status');
  el.className = `status expert ${kind}`;
  $('span', el).textContent = text;
}

function showErrors(messages) {
  const box = $('#form-errors');
  box.innerHTML = messages.map(m => `<span>${m}</span>`).join('<br>');
  box.hidden = false;
}

function clearErrors() {
  $('#form-errors').hidden = true;
  $$('.invalid', form).forEach(el => el.classList.remove('invalid'));
}

function checkNumbers() {
  const problems = [];
  for (const name of ['Year', 'Days_to_Harvest', 'Prev_5yr_Avg_Yield']) {
    const input = form.elements[name];
    const box = input.closest('.input');
    box.classList.remove('invalid');
    if (input.value === '') {
      if (name !== 'Prev_5yr_Avg_Yield') { box.classList.add('invalid'); problems.push(t(name === 'Year' ? 'err.year' : 'err.days')); }
      continue;
    }
    const v = +input.value;
    if (Number.isNaN(v) || v < +input.min || v > +input.max) {
      box.classList.add('invalid');
      problems.push(t('err.range', { label: t('err.' + name), min: input.min, max: input.max }));
    }
  }
  return problems;
}

// =========================================================
// Live prediction
// =========================================================
let timer = null, controller = null, requestId = 0;

function schedule(delay = 200) {
  clearTimeout(timer);
  timer = setTimeout(predict, delay);
}

async function predict() {
  const miss = missing();
  if (miss.length) {
    setStatus('', t('status.choose', { list: listWords(miss.map(m => t('req.' + m))) }));
    return;
  }
  const problems = checkNumbers();
  if (problems.length) { showErrors(problems); setStatus('', t('status.check')); return; }

  if (controller) controller.abort();
  controller = new AbortController();
  const id = ++requestId;
  setStatus('busy', t('status.busy'));

  try {
    const response = await fetch('/api/predict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(readFarm()),
      signal: controller.signal,
    });
    const result = await response.json();
    if (id !== requestId) return;
    if (!response.ok) {
      showErrors(result.errors || [t('err.generic')]);
      setStatus('', t('status.check'));
      return;
    }
    clearErrors();
    render(result);
    setStatus('live', t('status.live'));
  } catch (err) {
    if (err.name === 'AbortError') return;
    showErrors([t('err.server')]);
    setStatus('', t('status.offline'));
  }
}

form.addEventListener('input', e => {
  const name = e.target.name;
  if (name) state.touched.add(name);
  if (name === 'Crop') { applyCropDefaults(); buildField(); }
  e.target.closest('.invalid')?.classList.remove('invalid');
  updateSliders();
  schedule(e.target.type === 'range' ? 220 : 120);
});

// =========================================================
// Render a result
// =========================================================
function render(result, { quiet = false } = {}) {
  state.result = result;
  const f = result.farm;

  $('#hero-empty').hidden = true;
  $('#hero-result').hidden = false;
  $('#hero-eyebrow').textContent = t('hero.result', { crop: nm(f.Crop), country: nm(f.Country), region: nm(f.Region) });
  tween($('#big-value'), result.prediction);

  const avgFact = $('#fact-avg');
  if (result.average) {
    const diff = ((result.prediction - result.average) / result.average) * 100;
    const key = Math.abs(diff) < 1 ? 'fact.same' : diff > 0 ? 'fact.above' : 'fact.below';
    avgFact.textContent = t(key, { pct: Math.abs(diff).toFixed(0), country: nm(f.Country),
                                   crop: LANG === 'ur' ? nm(f.Crop) : f.Crop.toLowerCase(), avg: fmt(result.average) });
    avgFact.className = `fact ${diff >= 1 ? 'up' : diff <= -1 ? 'down' : ''}`;
  } else {
    avgFact.textContent = '';
  }
  $('#fact-likely').textContent = t('fact.likely', { a: fmt(result.likely[0]), b: fmt(result.likely[1]), u: unitShort() });

  // show the panels first, so the chart can measure its width
  const panels = $('#panels');
  if (panels.hidden) {
    panels.hidden = false;
    if (!reduceMotion) { panels.classList.add('reveal'); setTimeout(() => panels.classList.remove('reveal'), 900); }
  }

  renderReco(result.recommendation);
  renderCurve(result);
  renderWhy(result);
  setFieldHeights();
  state.shown = true;
  if (!quiet) $('#pin-btn').textContent = t('pin');
}

// Smoothly count a number to its new value (values are kept in t/ha)
function tween(el, target) {
  const from = parseFloat(el.dataset.tons ?? target);
  el.dataset.tons = target;
  if (reduceMotion || from === target) { el.textContent = fmt(target); return; }
  const t0 = performance.now(), dur = 550;
  const step = now => {
    const p = Math.min((now - t0) / dur, 1), e = 1 - Math.pow(1 - p, 3);
    el.textContent = fmt(from + (target - from) * e);
    if (p < 1 && el.dataset.tons == target) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  setTimeout(() => { if (el.dataset.tons == target) el.textContent = fmt(target); }, dur + 60);
}

// =========================================================
// Recommendations (each change can be switched on and off)
// =========================================================
const TICK = '<svg class="tick" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8.5l3 3 6-7"/></svg>';

function renderReco(reco) {
  const changeKeys = reco.items.filter(i => i.change).map(i => i.key);
  const signature = changeKeys.join(',');
  if (signature !== state.recoSignature) {          // a new set of suggestions: switch all on
    state.recoSignature = signature;
    state.recoOn = Object.fromEntries(changeKeys.map(k => [k, true]));
  }

  $('#reco-list').innerHTML = reco.items.map(item => item.change ? `
    <li>
      <div><b>${item.title}</b><p>${item.detail}</p></div>
      <span class="gain ${item.gain < 0 ? 'neg' : ''}">${fmtSigned(item.gain)}</span>
      <input type="checkbox" class="switch" data-key="${item.key}" ${state.recoOn[item.key] ? 'checked' : ''} aria-label="${item.title}">
    </li>` : `
    <li class="ok">
      <div><b>${item.title}</b><p>${item.detail}</p></div>
      <span></span>${TICK}
    </li>`).join('');

  $('#tips').innerHTML = reco.tips.map(tip => `<li>${tip}</li>`).join('');
  updateRecoTotal();
}

function selectedKey() {
  const reco = state.result.recommendation;
  return reco.items.filter(i => i.change && state.recoOn[i.key]).map(i => i.key).join(',');
}

function updateRecoTotal() {
  const reco = state.result.recommendation;
  const hasChanges = reco.items.some(i => i.change);
  const value = reco.combos[selectedKey()];
  tween($('#reco-total'), value);
  $('#apply-btn').hidden = !hasChanges;
  $('.reco-total').hidden = !hasChanges;

  const pot = $('#potential');
  const gain = value - state.result.prediction;
  pot.hidden = !hasChanges || gain < 0.05;
  const n = Object.values(state.recoOn).filter(Boolean).length;
  $('#potential-label').textContent = n === Object.keys(state.recoOn).length
    ? (n === 1 ? t('pot.one') : t('pot.all', { n })) : (n === 1 ? t('pot.some1') : t('pot.some', { n }));
  tween($('#pot-value'), value);
  $('#pot-gain').textContent = `${fmtSigned(gain)} · ${gain >= 0 ? '+' : '−'}${Math.abs(gain / state.result.prediction * 100).toFixed(0)}%`;
  setFieldHeights();
}

$('#reco-list').addEventListener('change', e => {
  if (!e.target.dataset.key) return;
  state.recoOn[e.target.dataset.key] = e.target.checked;
  updateRecoTotal();
});

$('#apply-btn').addEventListener('click', () => {
  const plan = state.result.recommendation.plan;
  if (state.recoOn.fert) form.elements['Fertilizer_kg_per_ha'].value = plan.Fertilizer_kg_per_ha;
  if (state.recoOn.irr) form.elements['Irrigation_Used'].checked = plan.Irrigation_Used === 'Yes';
  if (state.recoOn.ph) form.elements['Soil_pH'].value = plan.Soil_pH;
  ['Fertilizer_kg_per_ha', 'Irrigation_Used', 'Soil_pH'].forEach(n => state.touched.add(n));
  updateSliders();
  schedule(0);
});

// =========================================================
// The field: stalk height follows the predicted yield
// =========================================================
let field = null;
const rand = seed => () => (seed = (seed * 9301 + 49297) % 233280) / 233280;

function headSvg(type, x, y) {
  switch (type) {
    case 'Maize':   return `<path class="awn" d="M${x} ${y}v-11M${x} ${y - 4}l-5 -6M${x} ${y - 4}l5 -6"/>`;
    case 'Rice':    return `<path class="awn" d="M${x} ${y}q7 -7 10 5"/><circle class="grain" cx="${x + 4}" cy="${y - 3}" r="1.6"/><circle class="grain" cx="${x + 7.5}" cy="${y - 2}" r="1.6"/><circle class="grain" cx="${x + 9.5}" cy="${y + 2}" r="1.5"/>`;
    case 'Soybean': return `<circle class="bush" cx="${x - 4}" cy="${y - 2}" r="4.5"/><circle class="bush" cx="${x + 4}" cy="${y - 4}" r="4.5"/><circle class="bush" cx="${x}" cy="${y - 8}" r="4.5"/><ellipse class="grain" cx="${x + 1}" cy="${y - 3}" rx="1.4" ry="3.4" transform="rotate(20 ${x + 1} ${y - 3})"/>`;
    case 'Cotton':  return `<circle class="boll" cx="${x - 3}" cy="${y - 4}" r="3.4"/><circle class="boll" cx="${x + 3.5}" cy="${y - 6}" r="3.4"/><circle class="boll" cx="${x}" cy="${y - 10}" r="3"/>`;
    case 'Barley':  return `<ellipse class="grain" cx="${x}" cy="${y - 8}" rx="2.3" ry="7"/><path class="awn" d="M${x - 2} ${y - 12}l-4 -12M${x + 2} ${y - 12}l4 -12M${x} ${y - 15}v-12"/>`;
    default:        return `<ellipse class="grain" cx="${x}" cy="${y - 9}" rx="2.7" ry="8.5"/><path class="awn" d="M${x - 2} ${y - 15}l-2 -6M${x + 2} ${y - 15}l2 -6M${x} ${y - 17}v-7"/>`;
  }
}

function buildField() {
  const svg = $('#field');
  const { width: W, height: H } = hero.getBoundingClientRect();
  if (!W) return;
  const type = crop() || 'Wheat';
  // stalks stay below the text at the top of the card
  const ground = H - 24, top = Math.max(ground - 190, 250);
  const H0 = ground - top;
  const r = rand(11);
  const n = Math.max(Math.round((W - 60) / 11), 12);
  const stalks = [];
  let html = `<defs><linearGradient id="soil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A2520"/><stop offset="1" stop-color="#1F1B17"/></linearGradient></defs>`;

  for (let i = 0; i < n; i++) {
    const x = 30 + (i / (n - 1)) * (W - 60) + (r() - 0.5) * 6;
    const back = i % 2 === 1;
    const sway = (r() - 0.5) * 12;
    const s = { jitter: 0.86 + r() * 0.28 - (back ? 0.06 : 0), sprout: 6 + r() * 12,
                delay: (reduceMotion ? 0 : (i / n) * 0.45 + r() * 0.12).toFixed(2) };
    stalks.push(s);
    const cob = type === 'Maize' ? `<ellipse class="grain" cx="${x + sway * 0.33 + 4}" cy="${ground - 6}" rx="2.6" ry="7" transform="rotate(20 ${x + sway * 0.33 + 4} ${ground - 6})"/>` : '';
    html += `<g class="stalk${back ? ' back' : ''}" style="--d:${s.delay}s">
      <path class="stem" d="M${x} ${ground}Q${x + sway * 0.3} ${ground - H0 * 0.5} ${x + sway} ${ground - H0}" style="transform-origin:${x}px ${ground}px" vector-effect="non-scaling-stroke"/>
      <g class="leaf" data-f="0.36"><path d="M${x + sway * 0.13} ${ground}q13 -7 19 3"/></g>
      <g class="leaf" data-f="0.58"><path d="M${x + sway * 0.33} ${ground}q-13 -7 -19 3"/>${cob}</g>
      <g class="head">${headSvg(type, x + sway, ground)}</g>
    </g>`;
  }
  html += `<rect x="0" y="${ground}" width="${W}" height="${H - ground}" fill="url(#soil)"/>
    <line x1="0" x2="${W}" y1="${ground}" y2="${ground}" class="ground"/>
    <g class="mark avg"><line x1="30" x2="${W - 30}" y1="0" y2="0"/><text x="32" y="-7"></text></g>
    <g class="mark pot"><line x1="30" x2="${W - 30}" y1="0" y2="0"/><text x="${W - 32}" y="-7" text-anchor="end"></text></g>`;

  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = html;
  field = { W, H, ground, top, H0, stalks, els: $$('.stalk', svg) };
  // start from the ground, then grow on the next frame
  field.els.forEach(el => setStalk(el, 0));
  requestAnimationFrame(() => requestAnimationFrame(setFieldHeights));
}

function setStalk(el, h) {
  $('.stem', el).style.transform = `scaleY(${Math.max(h, 0.5) / field.H0})`;
  $$('.leaf', el).forEach(l => { l.style.transform = `translateY(${-h * l.dataset.f}px)`; });
  $('.head', el).style.transform = `translateY(${-h}px)`;
}

function setFieldHeights() {
  if (!field) return;
  const svg = $('#field');
  const res = state.result;
  svg.classList.toggle('sprout', !res);

  if (!res) {
    field.els.forEach((el, i) => setStalk(el, field.stalks[i].sprout));
    $$('.mark', svg).forEach(m => { m.style.opacity = 0; });
    return;
  }

  const potential = state.result.recommendation.combos[selectedKey()];
  const maxT = Math.max(res.range[1], potential, res.prediction, 4) * 1.04;
  const perT = field.H0 / (maxT * 1.14);   // 1.14 = tallest stalk jitter, so no stalk passes the top
  field.els.forEach((el, i) => setStalk(el, res.prediction * field.stalks[i].jitter * perT));

  const mark = (cls, t, label) => {
    const m = $(`.mark.${cls}`, svg);
    if (t == null) { m.style.opacity = 0; return; }
    m.style.opacity = 1;
    m.style.transform = `translateY(${field.ground - t * perT}px)`;
    $('text', m).textContent = label;
  };
  mark('avg', res.average, res.average ? t('mark.avg', { country: nm(res.farm.Country), v: fmt(res.average) }) : '');
  const showPot = !$('#potential').hidden;
  mark('pot', showPot ? potential : null, t('mark.pot', { v: fmt(potential) }));
}

new ResizeObserver(() => {
  clearTimeout(buildField.t);
  buildField.t = setTimeout(() => { buildField(); if (state.result) renderCurve(state.result, true); }, 120);
}).observe(hero);

// =========================================================
// What-if curve (drag the dot to try a fertilizer amount)
// =========================================================
function smoothPath(pts) {
  // monotone cubic interpolation, so the curve never overshoots the data
  const n = pts.length, d = [], t = [];
  for (let i = 0; i < n - 1; i++) d[i] = (pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]);
  t[0] = d[0]; t[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { t[i] = t[i + 1] = 0; continue; }
    const a = t[i] / d[i], b = t[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); t[i] = k * a * d[i]; t[i + 1] = k * b * d[i]; }
  }
  let path = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], h = (x1 - x0) / 3;
    path += `C${x0 + h} ${y0 + t[i] * h} ${x1 - h} ${y1 - t[i + 1] * h} ${x1} ${y1}`;
  }
  return path;
}

function valueAt(fert, irr) {
  const c = state.result.curve, xs = c.fert, ys = c[irr];
  if (fert >= xs.at(-1)) return ys.at(-1);
  const i = Math.max(xs.findIndex(x => x > fert) - 1, 0);
  const k = (fert - xs[i]) / (xs[i + 1] - xs[i]);
  return ys[i] + (ys[i + 1] - ys[i]) * k;
}

let curveGeom = null;

function renderCurve(result, noAnim = false) {
  const svg = $('#curve');
  const W = svg.clientWidth, H = 210, L = 38, R = 14, T = 16, B = 26;
  const c = result.curve;
  const all = [...c.No, ...c.Yes];
  const lo = Math.max(Math.floor(Math.min(...all) - 0.5), 0), hi = Math.ceil(Math.max(...all) + 0.5);
  const xMax = c.fert.at(-1);
  const x = f => L + (f / xMax) * (W - L - R);
  const y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  curveGeom = { x, y, L, R, W, xMax };

  const first = !svg.dataset.drawn && !noAnim && !reduceMotion;
  svg.dataset.drawn = '1';
  const step = Math.max(Math.round((hi - lo) / 4), 1);
  let html = '';
  for (let v = lo; v <= hi; v += step) {
    html += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line-soft)"/>
             <text x="${L - 8}" y="${y(v) + 3.5}" text-anchor="end">${state.unit === 'ha' ? v : fmt(v)}</text>`;
  }
  for (const f of [0, 100, 200, 300]) html += `<text x="${x(f)}" y="${H - 6}" text-anchor="${f === 300 ? 'end' : f === 0 ? 'start' : 'middle'}">${t('whatif.kg', { n: f })}</text>`;

  const line = (irr, color, delay) => `<path class="line${first ? ' draw' : ''}" pathLength="1" style="animation-delay:${delay}s" stroke="${color}" d="${smoothPath(c.fert.map((f, i) => [x(f), y(c[irr][i])]))}"/>`;
  html += line('No', 'var(--ink-2)', 0) + line('Yes', 'var(--water)', 0.15);

  // the recommended point
  const plan = result.recommendation.plan;
  if (plan.Fertilizer_kg_per_ha !== undefined || plan.Irrigation_Used) {
    const pf = plan.Fertilizer_kg_per_ha ?? +result.farm.Fertilizer_kg_per_ha;
    const pi = plan.Irrigation_Used ?? result.farm.Irrigation_Used;
    const pv = valueAt(pf, pi);
    html += `<circle cx="${x(pf)}" cy="${y(pv)}" r="4.5" fill="var(--straw)"/>
             <circle cx="${x(pf)}" cy="${y(pv)}" r="10" fill="none" stroke="var(--straw)" opacity=".35"/>
             <text x="${x(pf)}" y="${y(pv) - 15}" text-anchor="middle" style="fill:var(--straw);font-weight:500">${t('whatif.best', { v: fmt(pv) })}</text>`;
  }

  html += `<g class="you"><line class="you-drop" y2="${H - B}" stroke="var(--muted)" stroke-dasharray="2 4"/>
           <circle class="you-dot" r="7" fill="var(--bg)" stroke="var(--ink)" stroke-width="2"/>
           <text class="you-label" style="fill:var(--ink);font-weight:500"></text></g>`;
  svg.innerHTML = html;
  placeYou(+result.farm.Fertilizer_kg_per_ha, result.farm.Irrigation_Used, result.prediction);
}

function placeYou(fert, irr, value) {
  const { x, y, W, R } = curveGeom;
  const svg = $('#curve');
  const cx = x(fert), cy = y(value);
  $('.you-dot', svg).setAttribute('cx', cx);
  $('.you-dot', svg).setAttribute('cy', cy);
  const drop = $('.you-drop', svg);
  drop.setAttribute('x1', cx); drop.setAttribute('x2', cx); drop.setAttribute('y1', cy + 7);
  const label = $('.you-label', svg);
  const right = cx > W - R - 90;
  label.setAttribute('x', right ? cx - 12 : cx + 12);
  label.setAttribute('y', cy + 20);
  label.setAttribute('text-anchor', right ? 'end' : 'start');
  label.textContent = t('whatif.you', { v: fmt(value) });
}

(() => {
  const svg = $('#curve');
  let dragging = false;
  const move = e => {
    if (!curveGeom || !state.result) return;
    const { L, R, W, xMax } = curveGeom;
    const rect = svg.getBoundingClientRect();
    const px = Math.min(Math.max(e.clientX - rect.left, L), W - R);
    const input = form.elements['Fertilizer_kg_per_ha'];
    const fert = Math.min(Math.round(((px - L) / (W - L - R)) * xMax / 5) * 5, +input.max);
    const irr = form.elements['Irrigation_Used'].checked ? 'Yes' : 'No';
    placeYou(fert, irr, valueAt(fert, irr));
    if (+input.value !== fert) {
      input.value = fert;
      state.touched.add('Fertilizer_kg_per_ha');
      updateSliders();
      schedule(300);
    }
  };
  svg.addEventListener('pointerdown', e => {
    if (!state.result) return;
    dragging = true; svg.classList.add('dragging'); svg.setPointerCapture(e.pointerId); move(e);
  });
  svg.addEventListener('pointermove', e => { if (dragging) move(e); });
  const end = () => { dragging = false; svg.classList.remove('dragging'); };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);
})();

// =========================================================
// Why this number?
// =========================================================
const whyWidths = {};

function renderWhy(result) {
  const { items, typical } = result.why;
  const f = result.farm;
  $('#why-sub').textContent = t('why.sub', { crop: LANG === 'ur' ? nm(f.Crop) : f.Crop.toLowerCase(), country: nm(f.Country) });
  const box = $('#why');
  if (!items.length) {
    box.innerHTML = `<p class="why-empty">${t('why.empty')}</p>`;
  } else {
    const maxAbs = Math.max(...items.map(i => Math.abs(i.effect)), 0.4);
    box.innerHTML = items.map(i => {
      const cls = i.effect > 0 ? 'pos' : 'neg';
      const start = whyWidths[i.key]?.cls === cls ? whyWidths[i.key].w : 0;
      return `<span class="name" title="${i.label}">${i.label}</span>
        <span class="bar"><span class="${cls}" data-key="${i.key}" data-w="${(Math.abs(i.effect) / maxAbs) * 50}" style="width:${start}%"></span></span>
        <span class="v ${cls}">${fmtSigned(i.effect)}</span>`;
    }).join('');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      $$('.bar span', box).forEach(b => {
        b.style.width = `${b.dataset.w}%`;
        whyWidths[b.dataset.key] = { w: b.dataset.w, cls: b.className };
      });
    }));
  }
  $('#why-foot').innerHTML = `<span>${t('why.typical')} <b class="num">${fmt(typical)}</b></span><span>${t('why.this')} <b class="num">${fmt(result.prediction)}</b></span>`;
}

// =========================================================
// Model picker
// =========================================================
const modelBtn = $('#model-btn'), modelMenu = $('#model-menu');

function setModel(name) {
  if (!models.some(m => m.name === name && m.available)) return;
  state.model = name;
  localStorage.setItem('model', name);
  $('#model-name').textContent = name;
  $$('li[role=option]', modelMenu).forEach(li => li.setAttribute('aria-selected', li.dataset.model === name));
  $$('.mt-row[data-model]').forEach(row => row.classList.toggle('current', row.dataset.model === name));
  $$('.use-model').forEach(b => { b.textContent = t(b.dataset.model === name ? 'mt.inuse' : 'mt.use'); });
  if (state.result) schedule(0);
}

function toggleMenu(open = modelMenu.hidden) {
  modelMenu.hidden = !open;
  modelBtn.setAttribute('aria-expanded', open);
  if (open) ($('li[aria-selected=true]', modelMenu) || $('li[role=option]', modelMenu)).focus();
}

modelBtn.addEventListener('click', () => toggleMenu());
modelMenu.addEventListener('click', e => {
  const li = e.target.closest('li[role=option]');
  if (li) { setModel(li.dataset.model); toggleMenu(false); modelBtn.focus(); }
});
modelMenu.addEventListener('keydown', e => {
  const items = $$('li[role=option]:not(.disabled)', modelMenu);
  const i = items.indexOf(document.activeElement);
  if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
  if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); document.activeElement.click(); }
  if (e.key === 'Escape') { toggleMenu(false); modelBtn.focus(); }
});
document.addEventListener('click', e => { if (!e.target.closest('.model-pick')) toggleMenu(false); });

$$('.use-model').forEach(b => b.addEventListener('click', () => { setModel(b.dataset.model); showView('predict'); }));

// =========================================================
// Tabs
// =========================================================
function showView(view) {
  $$('.tab').forEach(tab => { const on = tab.dataset.view === view; tab.classList.toggle('on', on); tab.setAttribute('aria-selected', on); });
  $$('.view').forEach(v => { v.hidden = v.id !== `view-${view}`; });
  document.body.classList.toggle('mode-farmer', view === 'farmer');
  localStorage.setItem('view', view);
  if (view === 'compare') renderPins();
  if (view === 'predict' && state.result) requestAnimationFrame(() => renderCurve(state.result, true));
  window.scrollTo({ top: 0 });
}
$$('.tab').forEach(tab => tab.addEventListener('click', () => showView(tab.dataset.view)));

// =========================================================
// Compare farms (pins are kept in the browser)
// =========================================================
const loadPins = () => { try { return JSON.parse(localStorage.getItem('pins')) || []; } catch { return []; } };
const savePins = pins => localStorage.setItem('pins', JSON.stringify(pins));

$('#pin-btn').addEventListener('click', () => {
  if (!state.result) return;
  const r = state.result, f = r.farm;
  const pins = loadPins();
  pins.push({ id: Date.now(), model: r.model, prediction: r.prediction, farm: f });
  savePins(pins.slice(-4));
  $('#pin-btn').textContent = t('pinned');
  renderPins();
});

function renderPins() {
  const pins = loadPins();
  const count = $('#pin-count');
  count.hidden = !pins.length;
  count.textContent = pins.length;
  $('#compare-empty').hidden = pins.length > 0;
  const top = Math.max(...pins.map(p => p.prediction));
  $('#compare-grid').innerHTML = pins.map(p => {
    const f = p.farm;
    return `<article class="cmp">
      <div class="cmp-top"><svg viewBox="0 0 24 24">${ICONS[f.Crop]}</svg><button class="remove" data-id="${p.id}" aria-label="${t('cmp.remove')}">×</button></div>
      <h4>${nm(f.Crop)} · ${nm(f.Country)}</h4>
      <p class="meta">${t('cmp.region', { r: nm(f.Region), m: p.model })}</p>
      <div class="y num ${pins.length > 1 && p.prediction === top ? 'top' : ''}">${fmt(p.prediction)}<small>${unitShort()}</small></div>
      <dl>
        <dt>${t('f.rain')}</dt><dd>${Math.round(f.Rainfall_mm)} ${t('mm')}</dd>
        <dt>${t('f.temp')}</dt><dd>${f.Temperature_Celsius} °C</dd>
        <dt>${t('f.soil')}</dt><dd>${nm(f.Soil_Type)} · pH ${f.Soil_pH}</dd>
        <dt>${t('f.fert')}</dt><dd>${Math.round(f.Fertilizer_kg_per_ha)} ${t('kgha')}</dd>
        <dt>${t('f.irr')}</dt><dd>${t(f.Irrigation_Used === 'Yes' ? 'yes' : 'no')}</dd>
        <dt>${t('f.weather')}</dt><dd>${nm(f.Weather_Condition)}</dd>
      </dl>
    </article>`;
  }).join('');
}

$('#compare-grid').addEventListener('click', e => {
  const id = e.target.dataset.id;
  if (!id) return;
  savePins(loadPins().filter(p => String(p.id) !== id));
  renderPins();
});

// =========================================================
// Sample farm and reset
// =========================================================
// Put a farm's details into the form and predict
function fillForm(farm) {
  for (const [name, value] of Object.entries(farm)) {
    const el = form.elements[name];
    if (!el) continue;
    if (name === 'Irrigation_Used') el.checked = value === 'Yes';
    else if (el instanceof RadioNodeList) { const r = $(`input[name="${name}"][value="${value}"]`, form); if (r) r.checked = true; }
    else el.value = typeof value === 'number' ? Math.round(value * 10) / 10 : value;
    state.touched.add(name);
  }
  clearErrors();
  updateSliders();
  buildField();
  schedule(0);
}

async function loadSample() {
  try {
    fillForm(await (await fetch('/api/sample')).json());
  } catch {
    showErrors([t('err.sample')]);
  }
}
$('#sample-btn').addEventListener('click', loadSample);
$('#sample-btn-2').addEventListener('click', loadSample);

$('#reset-btn').addEventListener('click', () => {
  form.reset();
  state.touched.clear();
  state.result = null;
  state.recoSignature = '';
  clearErrors();
  clearTimeout(timer);
  if (controller) controller.abort();
  $('#hero-empty').hidden = false;
  $('#hero-result').hidden = true;
  $('#potential').hidden = true;
  $('#panels').hidden = true;
  delete $('#big-value').dataset.tons;
  updateSliders();
  buildField();
  setStatus('', t('status.start'));
});

// =========================================================
// Save report as PDF (browser print → "Save as PDF")
// =========================================================
const REPORT_FIELDS = ['Crop', 'Country', 'Region', 'Year', 'Days_to_Harvest', 'Soil_Type', 'Soil_pH', 'Rainfall_mm',
                       'Temperature_Celsius', 'Weather_Condition', 'Fertilizer_kg_per_ha', 'Irrigation_Used', 'Prev_5yr_Avg_Yield'];
const NAMED_FIELDS = ['Crop', 'Country', 'Region', 'Soil_Type', 'Weather_Condition'];

$('#report-btn').addEventListener('click', () => {
  const r = state.result;
  if (!r) return;
  const f = r.farm, reco = r.recommendation;
  $('#report-date').textContent = new Date().toLocaleDateString(LANG === 'ur' ? 'ur-PK' : undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  const shown = k => NAMED_FIELDS.includes(k) ? nm(f[k]) : k === 'Irrigation_Used' ? t(f[k] === 'Yes' ? 'yes' : 'no') : f[k];
  $('#report-farm').innerHTML = REPORT_FIELDS.map(k => `<tr><td>${t('rep.' + k)}</td><td>${shown(k)}</td></tr>`).join('');
  $('#report-yield').textContent = `${fmt(r.prediction)} ${unitLong()}`;
  $('#report-context').textContent = `${t('rep.likely', { a: fmt(r.likely[0]), b: fmt(r.likely[1]), u: unitShort() })} ${$('#fact-avg').textContent}`;
  $('#report-reco').innerHTML = reco.items.map(i =>
    `<li><b>${i.title}.</b> ${i.detail}${i.change ? ` (${fmtSigned(i.gain)} ${unitShort()})` : ''}</li>`).join('') +
    (reco.gain > 0 ? `<li>${t('rep.all', { v: fmt(reco.yield), u: unitShort() })}</li>` : '');
  $('#report-tips').innerHTML = reco.tips.length ? reco.tips.map(tip => `<li>${tip}</li>`).join('') : `<li>${t('rep.notips')}</li>`;
  const m = models.find(x => x.name === r.model);
  $('#report-note').textContent = t('rep.note', { m: m.name, acc: m.accuracy, mae: m.mae });
  window.print();
});

// =========================================================
// Start
// =========================================================
// Region buttons: N / E / S / W in English, full names in Urdu
function regionLabels() {
  $$('[data-region]').forEach(el => { el.textContent = LANG === 'ur' ? nm(el.dataset.region) : el.dataset.region[0]; });
}

// Language switch: re-draw everything, and ask the server again for its text
$$('input[name="lang"]').forEach(r => r.addEventListener('change', e => setLang(e.target.value)));
document.addEventListener('langchange', () => {
  applyUnitLabels();
  regionLabels();
  updateSliders();
  setModel(state.model);
  renderPins();
  if (state.result) schedule(0);
  else predict();   // refreshes the status line in the new language
});

// for farmer mode: open a farm in the detailed view
window.Dashboard = { fill: farm => { showView('predict'); fillForm(farm); } };

setLang(LANG);
setModel(state.model);
updateSliders();
buildField();
renderPins();
showView(localStorage.getItem('view') || 'farmer');
