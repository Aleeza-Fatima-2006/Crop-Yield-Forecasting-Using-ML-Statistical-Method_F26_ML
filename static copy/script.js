const form = document.getElementById('farm-form');
const predictBtn = document.getElementById('predict-btn');
const errorsBox = document.getElementById('form-errors');
const fertAmount = form.elements['Fertilizer_kg_per_ha'];

let lastResult = null;   // last answer from the server
let lastData = null;     // farm details used for it

// =========================================================
// Units: tons per hectare  or  kg per acre
// =========================================================
const KG_ACRE_PER_TON_HA = 1000 / 2.471;
let unit = localStorage.getItem('unit') === 'acre' ? 'acre' : 'ha';

const units = {
  ha:   { short: 't/ha',    long: 'tons per hectare', small: 't'  },
  acre: { short: 'kg/acre', long: 'kg per acre',      small: 'kg' },
};

function fmt(tons) {
  return unit === 'ha'
    ? tons.toFixed(2)
    : Math.round(tons * KG_ACRE_PER_TON_HA).toLocaleString('en');
}

function fmtShort(tons) {           // for range labels
  return unit === 'ha'
    ? `${tons.toFixed(1)} t`
    : `${Math.round(tons * KG_ACRE_PER_TON_HA).toLocaleString('en')} kg`;
}

function applyUnitLabels() {
  document.querySelectorAll('.unit-long').forEach(el => { el.textContent = units[unit].long; });
  document.querySelectorAll('.unit-short').forEach(el => { el.textContent = units[unit].short; });
  document.querySelectorAll('.unit-value').forEach(el => {
    el.textContent = `${fmt(parseFloat(el.dataset.tons))} ${units[unit].short}`;
  });
}

document.querySelector(`input[name="unit"][value="${unit}"]`).checked = true;
document.querySelectorAll('input[name="unit"]').forEach(radio => radio.addEventListener('change', e => {
  unit = e.target.value;
  localStorage.setItem('unit', unit);
  applyUnitLabels();
  if (lastResult) showResult(lastResult, lastData, false);
}));
applyUnitLabels();

// =========================================================
// Fertilizer "No" means 0 kg
// =========================================================
let lastFertAmount = '';

function syncFertilizer() {
  const choice = form.elements['Fertilizer_Used'].value;
  if (choice === 'No' && !fertAmount.disabled) {
    lastFertAmount = fertAmount.value;
    fertAmount.value = 0;
    fertAmount.disabled = true;
  } else if (choice === 'Yes' && fertAmount.disabled) {
    fertAmount.value = lastFertAmount > 0 ? lastFertAmount : '';
    fertAmount.disabled = false;
  }
}

form.querySelectorAll('input[name="Fertilizer_Used"]').forEach(r => r.addEventListener('change', syncFertilizer));

// =========================================================
// Progress: how many of the 13 required details are filled
// =========================================================
const progressBox = document.querySelector('.progress');

function countFilled() {
  let filled = 0;
  form.querySelectorAll('select').forEach(s => { if (s.value) filled++; });
  for (const name of ['Fertilizer_Used', 'Irrigation_Used']) if (form.elements[name].value) filled++;
  form.querySelectorAll('input[type="number"]').forEach(input => {
    if (input.name !== 'Prev_5yr_Avg_Yield' && (input.disabled || input.value !== '')) filled++;
  });
  return filled;
}

function updateProgress() {
  const total = 13;
  const filled = countFilled();
  document.getElementById('progress-bar').style.width = `${(filled / total) * 100}%`;
  document.getElementById('progress-text').textContent = `${filled} of ${total} details filled`;
  document.getElementById('progress-note').textContent =
    filled === total ? 'Ready to predict' : filled === 0 ? 'About 2 minutes' : `${total - filled} to go`;
  progressBox.classList.toggle('done', filled === total);
}

// =========================================================
// Crop backdrop: fades to the chosen crop
// =========================================================
const backdropLayers = document.querySelectorAll('.backdrop-layer');
let backdropCrop = 'default';

function setBackdrop(crop) {
  const name = crop ? crop.toLowerCase() : 'default';
  if (name === backdropCrop) return;
  backdropCrop = name;
  const [shown, hidden] = backdropLayers[0].classList.contains('visible')
    ? backdropLayers : [backdropLayers[1], backdropLayers[0]];
  hidden.onload = () => {
    hidden.classList.add('visible');
    shown.classList.remove('visible');
  };
  hidden.src = `/static/backdrops/${name}.svg`;
}

form.elements['Crop'].addEventListener('change', e => setBackdrop(e.target.value));

// =========================================================
// Gentle fade-up for new results
// =========================================================
function reveal(el, late = false) {
  const cls = late ? 'reveal-late' : 'reveal';
  el.classList.remove(cls);
  void el.offsetWidth;            // restart the animation
  el.classList.add(cls);
}

// =========================================================
// Reset: empty form and empty results
// =========================================================
function resetResults() {
  lastResult = null;
  document.getElementById('result').hidden = true;
  document.getElementById('result-empty').hidden = false;
  document.getElementById('whatif').hidden = true;
  document.getElementById('whatif-empty').hidden = false;
  document.getElementById('reco-card').hidden = true;
  document.querySelector('.result-card').classList.remove('has-result');
  for (const id of ['prediction-value', 'reco-yield']) delete document.getElementById(id).dataset.tons;
}

document.getElementById('reset-btn').addEventListener('click', () => {
  form.reset();
  fertAmount.disabled = false;
  lastFertAmount = '';
  clearErrors();
  resetResults();
  setBackdrop('');
  updateProgress();
});

// =========================================================
// Try a sample farm (optional): fills the form with a random real farm
// =========================================================
document.getElementById('sample-btn').addEventListener('click', async () => {
  try {
    const farm = await (await fetch('/api/sample')).json();
    for (const [name, value] of Object.entries(farm)) {
      const el = form.elements[name];
      if (!el) continue;
      if (el instanceof RadioNodeList) {
        form.querySelector(`input[name="${name}"][value="${value}"]`).checked = true;
      } else {
        el.value = value;
      }
    }
    fertAmount.disabled = farm.Fertilizer_Used === 'No';
    lastFertAmount = farm.Fertilizer_kg_per_ha;
    clearErrors();
    setBackdrop(farm.Crop);
    updateProgress();
  } catch (err) {
    showErrors(['Could not load a sample farm. Is app.py running?']);
  }
});

// =========================================================
// Validation
// =========================================================
function fieldLabel(el) {
  return el.closest('.field').querySelector('span').childNodes[0].textContent.trim();
}

function clearErrors() {
  errorsBox.hidden = true;
  errorsBox.textContent = '';
  form.querySelectorAll('.invalid').forEach(el => el.classList.remove('invalid'));
}

function showErrors(messages) {
  errorsBox.innerHTML = messages.map(m => `<span>${m}</span>`).join('<br>');
  errorsBox.hidden = false;
}

function checkInputs() {
  const messages = [];
  let missing = false;

  form.querySelectorAll('select').forEach(select => {
    if (!select.value) {
      select.classList.add('invalid');
      missing = true;
    }
  });

  for (const name of ['Fertilizer_Used', 'Irrigation_Used']) {
    if (!form.elements[name].value) {
      form.querySelector(`input[name="${name}"]`).closest('.switch').classList.add('invalid');
      missing = true;
    }
  }

  form.querySelectorAll('input[type="number"]:not(:disabled)').forEach(input => {
    if (input.value === '') {
      if (input.name !== 'Prev_5yr_Avg_Yield') {   // previous yield is optional
        input.classList.add('invalid');
        missing = true;
      }
      return;
    }
    const value = parseFloat(input.value);
    if (Number.isNaN(value) || value < +input.min || value > +input.max) {
      messages.push(`${fieldLabel(input)} must be between ${input.min} and ${input.max}.`);
      input.classList.add('invalid');
    }
  });

  if (missing) messages.unshift('Please fill in the highlighted fields.');
  return messages;
}

function onFormEdit(e) {
  e.target.classList.remove('invalid');
  const sw = e.target.closest('.switch');
  if (sw) sw.classList.remove('invalid');
  updateProgress();
}
form.addEventListener('input', onFormEdit);
form.addEventListener('change', onFormEdit);

// =========================================================
// Predict
// =========================================================
async function runPrediction() {
  clearErrors();
  const messages = checkInputs();
  if (messages.length) return showErrors(messages);

  const data = Object.fromEntries(new FormData(form));
  data.Fertilizer_kg_per_ha = fertAmount.value;   // disabled inputs are not included by FormData

  predictBtn.disabled = true;
  predictBtn.textContent = 'Predicting…';

  try {
    const response = await fetch('/api/predict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const result = await response.json();
    if (!response.ok) return showErrors(result.errors || ['Something went wrong.']);
    showResult(result, data, true);
  } catch (err) {
    showErrors(['Could not reach the server. Is app.py running?']);
  } finally {
    predictBtn.disabled = false;
    predictBtn.textContent = 'Predict yield';
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  runPrediction();
});

// =========================================================
// Show results
// =========================================================
function animateNumber(el, targetTons) {
  const startTons = parseFloat(el.dataset.tons) || 0;
  el.dataset.tons = targetTons;
  const duration = 600;
  const t0 = performance.now();
  function step(now) {
    const p = Math.min((now - t0) / duration, 1);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = fmt(startTons + (targetTons - startTons) * eased);
    if (p < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
  // Make sure the final value is shown even if animations are paused (e.g. background tab)
  setTimeout(() => { el.textContent = fmt(targetTons); }, duration + 50);
}

function positionOnRange(value, low, high) {
  const pct = ((value - low) / (high - low)) * 100;
  return `${Math.min(Math.max(pct, 0), 100)}%`;
}

function showResult(result, data, isNew) {
  lastResult = result;
  lastData = data;
  const u = units[unit];

  document.getElementById('result-empty').hidden = true;
  document.getElementById('result').hidden = false;
  document.querySelector('.result-card').classList.add('has-result');
  if (isNew) reveal(document.getElementById('result'));

  animateNumber(document.getElementById('prediction-value'), result.prediction);

  // Comparison with the country average for this crop
  const comparison = document.getElementById('comparison');
  if (result.average) {
    const diff = ((result.prediction - result.average) / result.average) * 100;
    const direction = diff >= 0 ? 'above' : 'below';
    comparison.innerHTML = `<strong>${Math.abs(diff).toFixed(0)}% ${direction}</strong> the average
      ${data.Crop.toLowerCase()} yield in ${data.Country} (${fmt(result.average)} ${u.short}).`;
  } else {
    comparison.textContent = '';
  }

  // Likely range (prediction ± the model's typical error)
  const [lo, hi] = result.likely;
  document.getElementById('likely').innerHTML = `Likely between <b>${fmt(lo)} and ${fmt(hi)} ${u.short}</b>`;

  // Typical range bar
  const [low, high] = result.range;
  document.getElementById('range-low').textContent = fmtShort(low);
  document.getElementById('range-high').textContent = fmtShort(high);
  document.getElementById('range-crop').textContent = data.Crop.toLowerCase();
  document.getElementById('range-marker').style.left = positionOnRange(result.prediction, low, high);
  const avgTick = document.getElementById('range-avg');
  avgTick.hidden = !result.average;
  if (result.average) avgTick.style.left = positionOnRange(result.average, low, high);

  showRecommendations(result.recommendation, result.prediction, isNew);
  showWhatIf(result.what_if, data, isNew);
}

// =========================================================
// Recommendations
// =========================================================
const ICON_CHANGE = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 13V3M3.5 7.5L8 3l4.5 4.5"/></svg>';
const ICON_OK = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8.5l3 3 6-7"/></svg>';

function showRecommendations(reco, prediction, isNew) {
  const card = document.getElementById('reco-card');
  card.hidden = false;
  if (isNew) reveal(card, true);
  const u = units[unit];

  animateNumber(document.getElementById('reco-yield'), reco.yield);

  const chip = document.getElementById('reco-gain');
  if (reco.gain > 0) {
    const pct = prediction > 0 ? ` (+${((reco.gain / prediction) * 100).toFixed(0)}%)` : '';
    chip.textContent = `+${fmt(reco.gain)} ${u.short}${pct}`;
    chip.classList.remove('neutral');
  } else {
    chip.textContent = 'Already near the best';
    chip.classList.add('neutral');
  }

  document.getElementById('reco-items').innerHTML = reco.items.map(item => `
    <li class="${item.change ? 'change' : 'ok'}">
      <span class="reco-icon">${item.change ? ICON_CHANGE : ICON_OK}</span>
      <div>
        <div class="reco-title">${item.title}</div>
        <p class="reco-detail">${item.detail}</p>
      </div>
      <span class="reco-gain">${item.change && item.gain > 0 ? `+${fmt(item.gain)} ${u.small}` : ''}</span>
    </li>`).join('');

  document.getElementById('reco-tips').innerHTML = reco.tips.map(t => `<li>${t}</li>`).join('');
  document.getElementById('apply-btn').hidden = !reco.items.some(i => i.change);
}

document.getElementById('apply-btn').addEventListener('click', () => {
  const plan = lastResult && lastResult.recommendation.plan;
  if (!plan) return;
  const amount = plan.Fertilizer_kg_per_ha;

  form.querySelector(`input[name="Fertilizer_Used"][value="${amount > 0 ? 'Yes' : 'No'}"]`).checked = true;
  fertAmount.disabled = amount === 0;
  fertAmount.value = amount;
  lastFertAmount = amount;
  form.querySelector(`input[name="Irrigation_Used"][value="${plan.Irrigation_Used}"]`).checked = true;
  form.elements['Soil_pH'].value = plan.Soil_pH;

  updateProgress();
  runPrediction();
});

// =========================================================
// What if
// =========================================================
function showWhatIf(scenarios, data, isNew) {
  document.getElementById('whatif-empty').hidden = true;
  document.getElementById('whatif').hidden = false;
  if (isNew) reveal(document.getElementById('whatif'), true);

  const max = Math.max(...scenarios.map(s => s.yield)) * 1.08 || 1;
  const levels = [...new Set(scenarios.map(s => s.fertilizer))];
  const current = Math.trunc(parseFloat(data.Fertilizer_kg_per_ha));

  const rows = document.getElementById('whatif-rows');
  rows.innerHTML = levels.map(level => {
    const no = scenarios.find(s => s.fertilizer === level && s.irrigation === 'No');
    const yes = scenarios.find(s => s.fertilizer === level && s.irrigation === 'Yes');
    return `
      <div class="whatif-row ${level === current ? 'current' : ''}">
        <span class="whatif-label">${level === 0 ? 'None' : level + ' kg'}${level === current ? ' ·&nbsp;yours' : ''}</span>
        <div class="bars">
          <div class="bar-line">
            <span class="bar-track"><span class="bar-fill bar-no" data-width="${(no.yield / max) * 100}"></span></span>
            <span class="bar-value">${fmt(no.yield)}</span>
          </div>
          <div class="bar-line">
            <span class="bar-track"><span class="bar-fill bar-yes" data-width="${(yes.yield / max) * 100}"></span></span>
            <span class="bar-value">${fmt(yes.yield)}</span>
          </div>
        </div>
      </div>`;
  }).join('');

  // Animate bars in on the next frame
  requestAnimationFrame(() => {
    rows.querySelectorAll('.bar-fill').forEach(bar => { bar.style.width = bar.dataset.width + '%'; });
  });
}

// =========================================================
// Save report as PDF (uses the browser's print → "Save as PDF")
// =========================================================
const REPORT_FIELDS = [
  ['Country', 'Country'], ['Region', 'Region'], ['Crop', 'Crop'], ['Year', 'Year'],
  ['Days_to_Harvest', 'Days to harvest'], ['Soil_Type', 'Soil type'], ['Soil_pH', 'Soil pH'],
  ['Rainfall_mm', 'Rainfall (mm)'], ['Temperature_Celsius', 'Temperature (°C)'],
  ['Weather_Condition', 'Usual weather'], ['Fertilizer_Used', 'Fertilizer used'],
  ['Fertilizer_kg_per_ha', 'Fertilizer (kg/ha)'], ['Irrigation_Used', 'Irrigation used'],
  ['Prev_5yr_Avg_Yield', 'Previous 5-year yield (t/ha)'],
];

document.getElementById('report-btn').addEventListener('click', () => {
  if (!lastResult) return;
  const r = lastResult, d = lastData, u = units[unit];

  document.getElementById('report-date').textContent =
    new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  document.getElementById('report-farm').innerHTML = REPORT_FIELDS
    .map(([key, label]) => `<tr><td>${label}</td><td>${d[key] === '' || d[key] === undefined ? 'Not given (typical value used)' : d[key]}</td></tr>`)
    .join('');
  document.getElementById('report-yield').textContent = `${fmt(r.prediction)} ${u.long}`;
  document.getElementById('report-context').textContent =
    `Likely between ${fmt(r.likely[0])} and ${fmt(r.likely[1])} ${u.short}. ` +
    document.getElementById('comparison').textContent.replace(/\s+/g, ' ').trim();
  document.getElementById('report-reco').innerHTML = r.recommendation.items
    .map(i => `<li><b>${i.title}</b>: ${i.detail}${i.change && i.gain > 0 ? ` (+${fmt(i.gain)} ${u.short})` : ''}</li>`)
    .join('');
  document.getElementById('report-plan').textContent = r.recommendation.gain > 0
    ? `Following these recommendations: about ${fmt(r.recommendation.yield)} ${u.short} (+${fmt(r.recommendation.gain)} ${u.short}).`
    : 'This farm is already close to its best predicted yield.';
  document.getElementById('report-tips').innerHTML = r.recommendation.tips.map(t => `<li>${t}</li>`).join('');

  window.print();
});

updateProgress();
