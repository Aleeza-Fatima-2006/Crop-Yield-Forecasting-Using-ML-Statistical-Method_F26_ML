/* =========================================================
   Farmer mode
   Made for people who may not read well or use technology:
   one question per screen, every answer is a picture, results are shown
   as pictures (sacks, a face, bars), and everything can be read aloud.
   ========================================================= */
(() => {
  const OPTIONS = window.APP.options;
  const el = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const fm = { path: null, i: 0, answers: { Country: 'Pakistan' }, screen: 'start', result: null, crops: null };
  const settings = {
    zoom: Math.min(+localStorage.getItem('zoom') || 0, 2),
    sound: localStorage.getItem('sound') === 'on',
  };

  // =========================================================== pictures
  const pic = (body, cls = '') => `<svg class="pic ${cls}" viewBox="0 0 64 64" aria-hidden="true">${body}</svg>`;
  const SOIL = { Loam: '#7B5737', Clay: '#A0583A', Silt: '#A39274', Sandy: '#DDB877', Peaty: '#3B2C22', Chalky: '#E2DCCD' };
  const ANGLE = { North: 0, East: 90, South: 180, West: 270 };

  const PICS = {
    country: () => pic('<path d="M32 58s-17-17-17-30a17 17 0 0 1 34 0c0 13-17 30-17 30z" class="f-red"/><circle cx="32" cy="28" r="6" class="f-white"/>'),
    region: r => pic(`<circle cx="32" cy="32" r="26" class="f-soft"/><text x="32" y="11" text-anchor="middle" class="tiny">N</text>` +
      `<g transform="rotate(${ANGLE[r]} 32 32)"><path d="M32 10l11 26H21z" class="f-green"/><rect x="29" y="34" width="6" height="18" rx="2" class="f-green"/></g>`),
    crop: c => `<svg class="pic crop" viewBox="0 0 24 24" aria-hidden="true">${ICONS[c]}</svg>`,
    soil: s => pic(`<path d="M6 44c0-14 12-22 26-22s26 8 26 22c0 8-12 12-26 12S6 52 6 44z" fill="${SOIL[s]}" stroke="rgba(0,0,0,.25)" stroke-width="1.5"/>` +
      (s === 'Sandy' || s === 'Chalky' ? '<g fill="rgba(0,0,0,.28)"><circle cx="20" cy="38" r="2"/><circle cx="32" cy="46" r="2"/><circle cx="44" cy="36" r="2"/><circle cx="46" cy="48" r="2"/><circle cx="24" cy="49" r="2"/><circle cx="34" cy="33" r="2"/></g>' : '') +
      (s === 'Clay' ? '<path d="M16 40l7 5 5-4M36 47l6-6 7 4" stroke="rgba(0,0,0,.5)" stroke-width="2" fill="none"/>' : '') +
      (s === 'Peaty' ? '<path d="M12 30c5-4 9 4 14 0s9 4 14 0 9 4 14 0" stroke="#2F6E9E" stroke-width="2.5" fill="none"/>' : '') +
      (s === 'Silt' ? '<path d="M14 42h36M18 48h28" stroke="rgba(255,255,255,.45)" stroke-width="2"/>' : '')),
    water: v => v === 'Yes'
      ? pic('<path d="M32 6s-15 17-15 28a15 15 0 0 0 30 0C47 23 32 6 32 6z" class="f-water"/><path d="M6 56c6-4 10 4 16 0s10 4 16 0 10 4 16 0" class="s-water"/>')
      : pic('<path d="M16 40a11 11 0 0 1 2-22 15 15 0 0 1 28 4 9 9 0 0 1 0 18z" class="f-cloud"/><path d="M22 48l-3 7M32 48l-3 7M42 48l-3 7" class="s-water"/>'),
    rain: v => {
      const n = { low: 1, normal: 2, high: 3 }[v];
      let d = '';
      for (let k = 0; k < n; k++) d += `<path d="M${(32 - (n - 1) * 6) + k * 12} 44s-5 6-5 9a5 5 0 0 0 10 0c0-3-5-9-5-9z" class="f-water"/>`;
      return pic('<path d="M16 38a11 11 0 0 1 2-22 15 15 0 0 1 28 4 9 9 0 0 1 0 18z" class="f-cloud"/>' + d);
    },
    heat: v => v === 'cool'
      ? pic('<path d="M32 8v48M11 20l42 24M11 44l42-24M25 12l7 7 7-7M25 52l7-7 7 7" class="s-water thick"/>')
      : v === 'normal'
        ? pic('<circle cx="24" cy="24" r="11" class="f-sun"/><path d="M28 50a10 10 0 0 1 2-19 13 13 0 0 1 24 4 8 8 0 0 1 0 15z" class="f-cloud"/>')
        : pic('<circle cx="32" cy="32" r="14" class="f-sun"/><path d="M32 4v9M32 51v9M4 32h9M51 32h9M12 12l6 6M46 46l6 6M12 52l6-6M46 18l6-6" class="s-sun thick"/>'),
    bag: (label = '') => pic(`<path d="M21 12h22l-4 7c9 4 15 13 15 23 0 9-7 14-22 14S10 51 10 42c0-10 6-19 15-23z" class="f-sack"/><path d="M24 19h16" class="s-dark"/>` +
      (label !== '' ? `<text x="32" y="47" text-anchor="middle" class="sack-n">${label}</text>` : '')),
    face: kind => pic(`<circle cx="32" cy="32" r="27" class="f-face ${kind}"/><circle cx="23" cy="27" r="3.5" class="f-dark"/><circle cx="41" cy="27" r="3.5" class="f-dark"/>` +
      (kind === 'good' ? '<path d="M20 38c6 9 18 9 24 0" class="s-dark thick"/>' : kind === 'ok' ? '<path d="M21 41h22" class="s-dark thick"/>' : '<path d="M20 45c6-8 18-8 24 0" class="s-dark thick"/>')),
    pin: () => '<svg class="pin" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s-7-7-7-12a7 7 0 0 1 14 0c0 5-7 12-7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  };

  const GUIDE_PICS = {
    soil: pic('<path d="M4 34h56v24H4z" fill="#8A6141"/><path d="M4 34h56" stroke="#5C3F28" stroke-width="3"/><path d="M32 34V16" class="s-green thick"/><path d="M32 24c-8 0-12-4-12-12 8 0 12 4 12 12zM32 20c0-8 4-12 12-12 0 8-4 12-12 12z" class="f-green"/>'),
    fert: PICS.bag(),
    water: pic('<path d="M32 6s-16 18-16 30a16 16 0 0 0 32 0C48 24 32 6 32 6z" class="f-water"/><path d="M24 38a8 8 0 0 0 8 8" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>'),
    seed: pic('<path d="M6 56h52" class="s-dark thick"/><path d="M32 56V30" class="s-green thick"/><path d="M32 40c-10 0-15-5-15-15 10 0 15 5 15 15zM32 33c0-10 5-15 15-15 0 10-5 15-15 15z" class="f-green"/>'),
    care: pic('<path d="M10 54C10 30 28 10 56 10c0 28-18 46-44 46z" class="f-green"/><path d="M12 54L38 28" stroke="#fff" stroke-width="3" stroke-linecap="round"/>'),
    sell: pic('<path d="M32 6v50M14 14h36" class="s-dark thick"/><path d="M14 14L5 34h18zM50 14l-9 20h18z" class="s-dark"/><path d="M5 34a9 5 0 0 0 18 0M41 34a9 5 0 0 0 18 0" class="f-sun"/><path d="M22 58h20" class="s-dark thick"/>'),
  };

  const ARROW_UP = '<svg class="up" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3M3.5 7.5L8 3l4.5 4.5"/></svg>';

  // =========================================================== questions
  const countries = ['Pakistan', ...OPTIONS.Country.filter(c => c !== 'Pakistan')];
  const STEPS = {
    country: { key: 'Country', values: () => countries, label: v => nm(v), pic: () => PICS.country(), layout: 'list' },
    region: { key: 'Region', values: () => ['North', 'East', 'South', 'West'], label: v => nm(v), pic: PICS.region,
              sub: v => fm.answers.Country === 'Pakistan' ? t('reg.' + v) : '' },
    crop: { key: 'Crop', values: () => OPTIONS.Crop, label: v => nm(v), pic: PICS.crop, layout: 'three' },
    soil: { key: 'Soil_Type', values: () => OPTIONS.Soil_Type, label: v => nm(v), sub: v => t('so.' + v), pic: PICS.soil, unknown: true },
    water: { key: 'Irrigation_Used', values: () => ['Yes', 'No'], label: v => t('water.' + v), pic: PICS.water },
    rain: { key: 'rain', values: () => ['low', 'normal', 'high'], label: v => t('rain.' + v), pic: PICS.rain, unknown: true, layout: 'three' },
    heat: { key: 'heat', values: () => ['cool', 'normal', 'hot'], label: v => t('heat.' + v), pic: PICS.heat, unknown: true, layout: 'three' },
    bags: { key: 'bags', values: () => [0, 1, 2, 3, 4, 5, 6], pic: v => PICS.bag(v === 6 ? '6+' : v), unknown: true, layout: 'bags',
            label: v => v === 0 ? t('bags.0') : v === 1 ? t('bags.1') : v === 6 ? t('bags.6') : t('bags.n', { n: v }) },
  };
  const PATHS = {
    farm: ['country', 'region', 'crop', 'soil', 'water', 'rain', 'heat', 'bags'],
    new: ['country', 'region', 'soil', 'water', 'rain'],
  };
  const stepName = () => PATHS[fm.path][fm.i];

  // the answers given so far, as small pictures; tapping one goes back to that question
  function answerChips(path, upto) {
    return PATHS[path].slice(0, upto).map((n, k) => {
      const s = STEPS[n], v = fm.answers[s.key];
      const known = v !== undefined;
      return `<button type="button" class="fq-chip" data-path="${path}" data-step="${k}">${known ? s.pic(v) : '<span class="chip-q">?</span>'}<span>${esc(known ? s.label(v) : t('fm.dontknow'))}</span></button>`;
    }).join('');
  }

  // navigation strip at the top of the result screens
  function navBar(path, upto, extra = '') {
    return `<nav class="r-nav">
      <div class="r-nav-row">
        <button type="button" class="fq-back" data-act="back"><span class="fq-arrow" aria-hidden="true">←</span><span>${t('fm.back')}</span></button>
        ${extra}
      </div>
      <p class="r-nav-label">${t('fr.change')}</p>
      <div class="fq-answers">${answerChips(path, upto)}</div>
    </nav>`;
  }

  // =========================================================== screens
  const SCREENS = { start: 'fm-start', step: 'fm-step', loading: 'fm-loading', result: 'fm-result', crops: 'fm-crops' };

  function show(screen, { focus = true } = {}) {
    fm.screen = screen;
    for (const [name, id] of Object.entries(SCREENS)) el(id).hidden = name !== screen;
    stopSpeaking();
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    // move keyboard / screen-reader focus to the new heading
    if (focus) {
      const h = el(SCREENS[screen]).querySelector('h1, h2');
      if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
    }
  }

  function startPath(path) {
    fm.path = path;
    fm.i = 0;
    fm.answers = { Country: fm.answers.Country || 'Pakistan' };
    renderStep();
  }

  function renderStep() {
    const names = PATHS[fm.path];
    const name = stepName();
    const step = STEPS[name];
    show('step');

    el('fm-question').textContent = t('fq.' + name);
    const helpKey = name === 'region' && fm.answers.Country === 'Pakistan' ? 'fh.region_pk' : 'fh.' + name;
    el('fm-help').textContent = I18N.en[helpKey] ? t(helpKey) : '';
    el('fm-count').textContent = `${fm.i + 1} / ${names.length}`;
    el('fm-dots').innerHTML = names.map((_, k) => `<i class="${k < fm.i ? 'done' : k === fm.i ? 'now' : ''}"></i>`).join('');
    el('fm-unknown').hidden = !step.unknown;

    // the answers so far, as small pictures: tap one to change it
    el('fm-answers').innerHTML = answerChips(fm.path, fm.i);

    const box = el('fm-options');
    box.className = `fq-options ${step.layout || 'two'}`;
    const current = fm.answers[step.key];
    box.innerHTML = step.values().map((v, k) => `
      <button type="button" class="fq-opt${current === v ? ' on' : ''}" role="radio" aria-checked="${current === v}" data-value="${esc(v)}" style="--d:${k * 35}ms">
        <span class="fq-pic">${step.pic(v)}</span>
        <span class="fq-label">${esc(step.label(v))}</span>
        ${step.sub && step.sub(v) ? `<span class="fq-sub">${esc(step.sub(v))}</span>` : ''}
        <span class="fq-tick" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7"/></svg></span>
      </button>`).join('');

    updateSoundUI();
    if (settings.sound) speakStep();
  }

  function choose(raw) {
    const step = STEPS[stepName()];
    fm.answers[step.key] = step.key === 'bags' ? Number(raw) : raw;
    el('fm-options').querySelectorAll('.fq-opt').forEach(b => {
      const on = b.dataset.value === String(raw);
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', on);
    });
    setTimeout(next, reduceMotion ? 0 : 320);
  }

  function next() {
    fm.i += 1;
    if (fm.i < PATHS[fm.path].length) renderStep();
    else if (fm.path === 'farm') { fm.from = 'steps'; askFarmer(); }
    else { fm.cropsFrom = 'steps'; askCrops(); }
  }

  el('fm-options').addEventListener('click', e => {
    const b = e.target.closest('.fq-opt');
    if (b) choose(b.dataset.value);
  });
  el('fm-unknown').addEventListener('click', () => { delete fm.answers[STEPS[stepName()].key]; next(); });
  el('fm-back').addEventListener('click', () => { if (fm.i === 0) show('start'); else { fm.i -= 1; renderStep(); } });
  // tapping an answer chip (on a question or a result screen) goes back to that question
  document.addEventListener('click', e => {
    const chip = e.target.closest('#view-farmer .fq-chip');
    if (!chip) return;
    fm.path = chip.dataset.path;
    fm.i = +chip.dataset.step;
    renderStep();
  });
  document.querySelectorAll('.fs-choice').forEach(b => b.addEventListener('click', () => startPath(b.dataset.path)));
  document.querySelectorAll('.fs-lang-btn').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));
  document.addEventListener('click', e => {
    const link = e.target.closest('[data-view-link]');
    if (link) showView(link.dataset.viewLink);
  });

  // =========================================================== server
  async function post(url, body) {
    const response = await fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, lang: LANG }),
    });
    if (!response.ok) throw new Error('server');
    return response.json();
  }

  async function askFarmer() {
    show('loading', { focus: false });
    try { fm.result = await post('/api/farmer', fm.answers); renderResult(); } catch { showError(); }
  }

  async function askCrops() {
    show('loading', { focus: false });
    try { fm.crops = (await post('/api/crops', fm.answers)).crops; renderCrops(); } catch { showError(); }
  }

  function showError() {
    el('fm-result').innerHTML = `<div class="r-error" role="alert">${PICS.face('low')}<h2>${t('fm.error')}</h2>
      <button type="button" class="big-btn" data-act="again">${t('fr.again')}</button></div>`;
    show('result');
  }

  // =========================================================== result for one crop
  function sacks(maunds) {
    const per = 5, full = Math.floor(maunds / per), part = (maunds % per) / per;
    const count = Math.min(full + (part > 0.1 ? 1 : 0), 30);
    let html = '';
    for (let k = 0; k < count; k++) {
      const partial = k === full;
      html += `<span class="sack${partial ? ' part' : ''}" style="--d:${k * 45}ms${partial ? `;--f:${part.toFixed(2)}` : ''}">${PICS.bag()}</span>`;
    }
    return html;
  }

  function bagsRow(n) {
    if (!n) return '';
    const full = Math.floor(n), half = n - full >= 0.5;
    let html = '';
    for (let k = 0; k < full; k++) html += `<span class="sack">${PICS.bag()}</span>`;
    if (half) html += '<span class="sack part" style="--f:.5">' + PICS.bag() + '</span>';
    return `<span class="a-bags">${html}</span>`;
  }

  function verdict(r) {
    if (!r.average) return null;
    const ratio = r.maunds / r.average;
    const kind = ratio >= 1.1 ? 'good' : ratio >= 0.9 ? 'ok' : 'low';
    const crop = LANG === 'ur' ? nm(r.crop) : r.crop.toLowerCase();
    return { kind, text: t('fr.' + kind, { crop, country: nm(r.country) }) };
  }

  const sayBtn = text => `<button type="button" class="say-btn" data-say="${esc(text)}" hidden aria-label="${esc(t('fm.listen'))}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/></svg></button>`;

  function renderResult() {
    const r = fm.result;
    const v = verdict(r);
    const more = Math.round((r.potential - r.maunds) * 10) / 10;
    const unit = t('fr.mpa');
    const max = Math.max(r.potential, r.maunds, 1);
    const sections = Object.fromEntries(r.guide.map(s => [s.key, s]));

    // the steps to take: the ones the model says add the most first, then sowing and weeding
    const actions = r.guide.filter(s => s.gain >= 0.3).sort((a, b) => b.gain - a.gain)
      .concat(['seed', 'care'].map(k => sections[k]))
      .concat(r.guide.filter(s => ['soil', 'fert', 'water'].includes(s.key) && !(s.gain >= 0.3)));

    const sell = sections.sell;
    const summary = [`${t('fr.title')}: ${r.maunds} ${unit}.`, v ? v.text + '.' : '',
                     more >= 0.5 ? t('fr.follow', { v: r.potential, m: more }) : ''].join(' ');

    el('fm-result').innerHTML = navBar('farm', PATHS.farm.length,
        `<button type="button" class="fq-back alt" data-act="crops">${t('fr.othercrops')}</button>`) + `
      <section class="r-card r-main">
        <div class="r-top">
          <span class="r-crop">${PICS.crop(r.crop)}</span>
          <div>
            <h2 class="r-title">${t('fr.title')} · ${esc(nm(r.crop))}</h2>
            <p class="r-season">${esc(r.season)}</p>
          </div>
          ${sayBtn(summary)}
        </div>
        <p class="r-number"><b class="num">${r.maunds}</b> <span>${unit}</span></p>
        <div class="r-sacks" dir="ltr" aria-hidden="true">${sacks(r.maunds)}</div>
        <p class="r-hint">${t('fr.sacks')}</p>
        ${v ? `<div class="r-verdict ${v.kind}">${PICS.face(v.kind)}<p>${esc(v.text)}</p></div>` : ''}
        <p class="r-hint">${r.average ? t('fr.avg', { v: r.average }) + ' · ' : ''}${t('fr.range', { a: r.likely[0], b: r.likely[1] })}</p>
      </section>

      ${more >= 0.5 ? `
      <section class="r-card r-compare">
        <div class="r-bars" dir="ltr" aria-hidden="true">
          <div class="r-bar now"><b class="num">${r.maunds}</b><span style="--h:${(r.maunds / max) * 100}%"></span><em>${t('fr.now')}</em></div>
          <div class="r-arrow">→</div>
          <div class="r-bar can"><b class="num">${r.potential}</b><span style="--h:${(r.potential / max) * 100}%"></span><em>${t('fr.can')}</em></div>
        </div>
        <p class="r-follow">${t('fr.follow', { v: `<b class="num">${r.potential}</b>`, m: `<b class="num">${more}</b>` })}</p>
      </section>` : ''}

      <h2 class="r-h">${t('fr.steps')}</h2>
      <ol class="r-actions">
        ${actions.map((s, k) => `
          <li class="r-action ${s.key}" style="--d:${k * 60}ms">
            <span class="a-n num">${k + 1}</span>
            <span class="a-pic">${GUIDE_PICS[s.key]}</span>
            <div class="a-text">
              <p class="a-short">${esc(s.short)}</p>
              ${s.key === 'fert' && s.bags ? bagsRow(s.bags) : ''}
              ${s.gain >= 0.3 ? `<p class="a-gain">${ARROW_UP}${t('fr.gain_short', { v: s.gain })}</p>` : ''}
            </div>
            ${sayBtn(s.short + (s.gain >= 0.3 ? '. ' + t('fr.gain_short', { v: s.gain }) : ''))}
          </li>`).join('')}
      </ol>

      <section class="r-card r-sell">
        <div class="r-top">
          <span class="a-pic">${GUIDE_PICS.sell}</span>
          <h2 class="r-h small">${t('fr.sell')}</h2>
          ${sayBtn(sell.lines.slice(0, 3).join(' '))}
        </div>
        ${sell.cities.length ? `
          <p class="r-hint strong">${t('fr.cities')}</p>
          <ul class="r-cities">${sell.cities.map(c => `<li>${PICS.pin()}<span>${esc(c)}</span></li>`).join('')}</ul>` : ''}
        <ul class="r-lines">${sell.lines.filter((_, k) => k !== 1 || !sell.cities.length).slice(0, 4).map(line => `<li>${esc(line)}</li>`).join('')}</ul>
      </section>

      <h2 class="r-h">${t('fr.moreadvice')}</h2>
      <div class="r-more">
        ${r.guide.map(s => `
          <details class="r-detail">
            <summary><span class="a-pic small">${GUIDE_PICS[s.key]}</span><span class="d-title">${esc(s.title)}</span><span class="d-chev" aria-hidden="true">⌄</span></summary>
            <ul class="r-lines">${s.lines.map(line => `<li>${esc(line)}</li>`).join('')}</ul>
            ${sayBtn(s.title + '. ' + s.lines.join(' '))}
          </details>`).join('')}
      </div>

      <div class="r-end">
        <button type="button" class="big-btn" data-act="again">${t('fr.again')}</button>
        <button type="button" class="text-link" data-act="details">${t('fr.details')}</button>
      </div>
      <p class="r-note">${t('fr.note')}</p>`;
    show('result');
    updateSoundUI();
    if (settings.sound) speak(summary);
  }

  // =========================================================== crops for a new farmer
  function renderCrops() {
    const rows = fm.crops;
    // stars compare each crop with the best one for this land, and with its usual harvest
    const best = Math.max(...rows.map(c => c.score));
    const starsOf = c => {
      const rel = c.score / best;
      return c.score >= 1.1 && rel >= 0.95 ? 3 : c.score >= 0.95 && rel >= 0.85 ? 2 : 1;
    };
    const speech = [t('fc.title') + '.', ...rows.slice(0, 3).map((c, k) => `${k + 1}. ${nm(c.crop)}: ${t('fc.expect', { v: c.maunds })}.`)].join(' ');
    el('fm-crops').innerHTML = navBar('new', PATHS.new.length) + `
      <div class="r-top plain">
        <h2 class="r-h">${t('fc.title')}</h2>
        ${sayBtn(speech)}
      </div>
      <p class="r-hint">${t('fc.tap')} ${t('fc.sub')}</p>
      <ol class="c-list">
        ${rows.map((c, k) => {
          const n = starsOf(c);
          return `<li style="--d:${k * 60}ms">
            <button type="button" class="c-card${k === 0 ? ' best' : ''}" data-crop="${c.crop}">
              ${k === 0 ? `<span class="c-ribbon">${t('fc.best')}</span>` : ''}
              <span class="c-pic">${PICS.crop(c.crop)}</span>
              <span class="c-text">
                <b>${esc(nm(c.crop))}</b>
                <span class="c-stars" role="img" aria-label="${t('fc.stars', { n })}">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>
                <span class="c-season">${esc(c.season)}</span>
              </span>
              <span class="c-yield"><b class="num">${c.maunds}</b><span>${t('fr.mpa')}</span></span>
              <span class="c-go"><svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></span>
            </button>
          </li>`;
        }).join('')}
      </ol>
      <div class="r-end"><button type="button" class="big-btn ghost" data-act="again">${t('fr.again')}</button></div>`;
    show('crops');
    updateSoundUI();
    if (settings.sound) speak(speech);
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('#fm-result button, #fm-crops button');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'again') { fm.answers = { Country: fm.answers.Country }; show('start'); }
    if (act === 'details' && fm.result) window.Dashboard.fill(fm.result.farm);
    if (b.dataset.crop) { fm.answers.Crop = b.dataset.crop; fm.path = 'farm'; fm.from = 'crops'; askFarmer(); }
    if (act === 'crops') { fm.cropsFrom = 'result'; askCrops(); }
    if (act === 'back' && fm.screen === 'result') {
      if (fm.from === 'crops' && fm.crops) renderCrops();
      else { fm.path = 'farm'; fm.i = PATHS.farm.length - 1; renderStep(); }
    } else if (act === 'back' && fm.screen === 'crops') {
      if (fm.cropsFrom === 'result' && fm.result) renderResult();
      else { fm.path = 'new'; fm.i = PATHS.new.length - 1; renderStep(); }
    }
  });

  // =========================================================== text size
  const ZOOMS = [1, 1.15, 1.3];
  function applyZoom() {
    document.documentElement.style.setProperty('--zoom', ZOOMS[settings.zoom]);
    el('size-btn').dataset.level = settings.zoom;
  }
  el('size-btn').addEventListener('click', () => {
    settings.zoom = (settings.zoom + 1) % ZOOMS.length;
    localStorage.setItem('zoom', settings.zoom);
    applyZoom();
  });

  // =========================================================== reading aloud
  let voices = [];
  const voiceFor = lang => voices.find(v => v.lang.toLowerCase().startsWith(lang === 'ur' ? 'ur' : 'en'));
  const canSpeak = () => 'speechSynthesis' in window && !!voiceFor(LANG);

  function updateSoundUI() {
    const ok = canSpeak();
    document.querySelectorAll('.say-btn').forEach(b => { b.hidden = !ok; });
    const btn = el('sound-btn');
    btn.hidden = !ok;
    btn.setAttribute('aria-pressed', settings.sound);
    btn.classList.toggle('on', settings.sound);
    el('sound-label').textContent = t(settings.sound ? 'tool.sound_on' : 'tool.sound_off');
  }
  if ('speechSynthesis' in window) {
    voices = speechSynthesis.getVoices();
    speechSynthesis.addEventListener('voiceschanged', () => { voices = speechSynthesis.getVoices(); updateSoundUI(); });
  }

  function stopSpeaking() { if ('speechSynthesis' in window) speechSynthesis.cancel(); }

  function speak(text) {
    if (!canSpeak()) return;
    stopSpeaking();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voiceFor(LANG);
    u.lang = u.voice.lang;
    u.rate = 0.85;
    speechSynthesis.speak(u);
  }

  function speakStep() {
    const labels = [...el('fm-options').querySelectorAll('.fq-label')].map(x => x.textContent);
    speak([el('fm-question').textContent, el('fm-help').textContent, labels.join(LANG === 'ur' ? '، ' : ', ')].join(' '));
  }

  el('sound-btn').addEventListener('click', () => {
    settings.sound = !settings.sound;
    localStorage.setItem('sound', settings.sound ? 'on' : 'off');
    updateSoundUI();
    if (settings.sound) {
      if (fm.screen === 'step') speakStep();
      else speak(t('fs.title') + ' ' + t('fs.tap'));
    } else stopSpeaking();
  });

  document.addEventListener('click', e => {
    const b = e.target.closest('.say-btn');
    if (!b) return;
    e.preventDefault();
    if (b.dataset.speak === 'step') speakStep();
    else speak(b.dataset.say);
  });

  // =========================================================== language changes
  document.addEventListener('langchange', () => {
    if (fm.screen === 'step') renderStep();
    else if (fm.screen === 'result' && fm.result) askFarmer();
    else if (fm.screen === 'crops' && fm.crops) askCrops();
    updateSoundUI();
  });

  applyZoom();
  updateSoundUI();
})();
