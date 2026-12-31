import { clamp } from './canvas.js';
import { experiments, videoURL, shorts, channel } from './experiments.js?v=4';
import { samples } from './presets.js?v=4';
import { icon } from './icons.js';
import { visit, action, privacy, offerAnalytics } from './activity.js?v=3';
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const escapeHTML = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (k) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[k]
  );
const progressKey = 'causecam:completed';
function getCompleted() {
  try {
    return JSON.parse(localStorage.getItem(progressKey)) || {};
  } catch {
    return {};
  }
}
function saveCompleted() {
  try {
    localStorage.setItem(progressKey, JSON.stringify(finished));
  } catch {
    // Completion stays available for this visit if storage is blocked.
  }
}
let experiment = experiments[0],
  state,
  progress = 0,
  playing = false,
  duration = 1,
  brief = false,
  frame = 0,
  last = 0,
  hasInteracted = false,
  tab = '',
  category = '',
  expanded = false;
const main = $('#main'),
  modal = $('#info');
const iconButton = (id, k, title, extra = '') =>
  `<button type="button" class="iconbtn ${extra}" id="${id}" aria-label="${title}" title="${title}">${icon(k, 20)}</button>`;
let toastTimer;
function toast(msg) {
  clearTimeout(toastTimer);
  $('#toast').textContent = msg;
  $('#toast').classList.add('on');
  toastTimer = setTimeout(() => $('#toast').classList.remove('on'), 2600);
}
function dialog(title, body, url) {
  modal.innerHTML = `<div class="row"><h2 id="dialog-title">${title}</h2>${iconButton('dismiss', 'close', 'Close')}</div><p>${body}</p>${url ? `<input readonly aria-label="URL" value="${escapeHTML(url)}">` : ''}`;
  $('#dismiss').onclick = () => modal.close();
  modal.showModal();
  modal.querySelector('input')?.select();
}
function markInteraction() {
  hasInteracted = true;
}
const defaults = (lab) => Object.fromEntries(lab.controls.map((d) => [d.id, d.value]));
function normalizeValue(d, v) {
  if (!Number.isFinite(v)) return d.value;
  if (d.options) return clamp(Math.round(v), 0, d.options.length - 1);
  return +clamp(d.min + Math.round((v - d.min) / d.step) * d.step, d.min, d.max).toFixed(6);
}
function unit(d) {
  const u = d.unit ?? '';
  return u === 'mm' ? ' mm' : u;
}
function rangeStyle(d, v) {
  return '--fill:' + ((v - d.min) * 100) / (d.max - d.min) + '%';
}
function controls() {
  return experiment.controls
    .map(
      (
        d
      ) => `<div class="control" data-control="${d.id}"><div class="row"><label id="lab-${d.id}" ${d.options ? '' : 'for="var-' + d.id + '"'}>${d.label}</label>${d.options ? '' : `<button type="button" class="number" title="Enter a value" id="val-${d.id}" aria-labelledby="lab-${d.id} val-${d.id}">${display(d, state[d.id])}${unit(d)}</button>`}</div>
 ${d.options ? `<div class="segments" role="group" aria-labelledby="lab-${d.id}">${d.options.map((o, i) => `<button data-key="${d.id}" data-index="${i}" aria-pressed="${state[d.id] === i}">${o}</button>`).join('')}</div>` : `<input type="range" id="var-${d.id}" min="${d.min}" max="${d.max}" step="${d.step}" value="${state[d.id]}" style="${rangeStyle(d, state[d.id])}"><div class="limits"><span>${display(d, d.min)}${unit(d)}</span><span>${display(d, d.max)}${unit(d)}</span></div>`}</div>`
    )
    .join('');
}
function editValue(d, apply) {
  const lo = display(d, d.min),
    hi = display(d, d.max),
    step = display(d, d.step);
  modal.innerHTML = `<form id="numeric" novalidate><div class="row"><h2 id="dialog-title">${d.label}</h2>${iconButton('dismiss', 'close', 'Close')}</div><p>${lo}${unit(d)} – ${hi}${unit(d)} · ${step}${unit(d)} steps</p>
 <input type="number" inputmode="${d.min < 0 ? 'text' : 'decimal'}" required min="${lo}" max="${hi}" step="${step}" value="${display(d, state[d.id])}" aria-labelledby="dialog-title"><p role="alert"></p><button class="outlined">Apply</button></form>`;
  const input = modal.querySelector('input');
  $('#dismiss').onclick = () => modal.close();
  $('#numeric').onsubmit = (e) => {
    e.preventDefault();
    const n = input.valueAsNumber / (d.scale || 1);
    if (!input.validity.valid || !Number.isFinite(n) || Math.abs(n - normalizeValue(d, n)) > 1e-5) {
      modal.querySelector('[role=alert]').textContent = 'Check the allowed range and step.';
      input.focus();
      return;
    }
    modal.close();
    apply(normalizeValue(d, n));
  };
  modal.showModal();
  input.focus();
  input.select();
}
function syncControls() {
  for (const d of experiment.controls) {
    const v = state[d.id];
    if (d.options)
      $$('[data-key="' + d.id + '"]').forEach((b) =>
        b.setAttribute('aria-pressed', +b.dataset.index === v)
      );
    else {
      const e = $('#var-' + d.id);
      e.value = v;
      e.style = rangeStyle(d, v);
      setText($('#val-' + d.id), display(d, v) + unit(d));
      e.setAttribute('aria-valuetext', display(d, v) + unit(d));
    }
  }
}
const display = (d, v) => (d.scale ? (v * d.scale).toFixed(1) : v);
const categories = {
  mechanics: 'Mechanics',
  geometry: 'Geometry',
  physics: 'Physics',
  light: 'Light & color',
};
const twoDigits = (n) => String(n).padStart(2, '0'),
  index = (o) => twoDigits(experiments.indexOf(o) + 1);
let previousState = null,
  undoStack = [],
  redoStack = [],
  beforeGesture = null,
  sliderStart = null,
  sliderKey = null;
let didTry = false;
let solved = false,
  runningLoop = false,
  snapshot = null,
  dragId = null,
  savedExperiments = new Map(),
  finished = getCompleted();
function initialState(o, l = 0, trial = false) {
  const data = {
    ...defaults(o),
    level: l,
  };
  o.game?.init?.(data, trial);
  if (o.id === 106 && !trial)
    Object.assign(data, {
      route: 1,
      gap: 20,
    });
  return data;
}
function setText(el, str) {
  if (el.textContent !== String(str)) el.textContent = str;
}
const savedModes = new Map();
const pressed = (key) =>
  state.challenge === key ? ' aria-pressed="true"' : ' aria-pressed="false"';
// Links carry only bounded controls. An animation or an attempt never auto-runs.
function settingsLink() {
  const url = new URL(location.href),
    query = new URLSearchParams();
  url.search = '';
  if (state.challenge) query.set('level', state.level + 1);
  else {
    const initial = initialState(experiment),
      fields = experiment.controls;
    if (fields.some((d) => state[d.id] !== initial[d.id]))
      query.set('set', fields.map((d) => state[d.id]).join(','));
    if (experiment.id === 103) {
      if (state.lights !== 7) query.set('lights', state.lights);
      if (state.green || state.blue) query.set('lamps', [state.green, state.blue].join(','));
      if (!state.rays) query.set('rays', 0);
      if (state.sample) query.set('spot', state.sample.join(','));
    }
  }
  url.hash =
    'lab/' + experiment.id + (query.size ? '?' + query.toString().replaceAll('%2C', ',') : '');
  return url.href;
}
function readSettings(query) {
  const p = new URLSearchParams(query);
  if (!(
    p.has('set') ||
    (experiment.id === 103 && ['lights', 'spot', 'rays', 'lamps'].some((k) => p.has(k)))
  ))
    return false;
  resetState();
  const start = capture();
  if (p.has('set')) {
    const fields = experiment.controls,
      values = p.get('set').split(',');
    if (
      fields.length === values.length &&
      fields.every(
        (d, i) => /^-?\d+(\.\d+)?$/.test(values[i]) && +values[i] === normalizeValue(d, +values[i])
      )
    ) {
      fields.forEach((d, i) => {
        if (state[d.id] !== +values[i]) {
          state[d.id] = +values[i];
          experiment.game.change?.(state, d.id, 0);
        }
      });
    }
  }
  if (experiment.id === 103) {
    if (/^[0-7]$/.test(p.get('lights'))) state.lights = Number(p.get('lights'));
    state.rays = p.get('rays') !== '0';
    const lamps = (p.get('lamps') || '').split(',').map(Number);
    if (lamps.length === 2 && lamps.every(Number.isInteger)) {
      state.green = clamp(lamps[0], -52, 52);
      state.blue = clamp(lamps[1], -132, 40);
    }
    const xy = (p.get('spot') || '').split(',').map(Number);
    if (xy.length === 2 && xy[0] >= 42 && xy[0] <= 958 && xy[1] >= 20 && xy[1] <= 295)
      state.sample = xy;
  }
  if (meaningful(start.s) !== meaningful(state)) undoStack.push(start);
  return true;
}
function renderNavigation() {
  document.body.dataset.page = tab;
  const current = tab === 'lab' ? experiment.title : 'Experiments';
  document.title = current + ' · CauseCam';
  $('#skip').onclick = (e) => {
    e.preventDefault();
    main.focus();
  };
  $('#top').innerHTML =
    `<a class="word" href="#library" aria-label="CauseCam"><img src="mark.svg" alt=""><span></span></a>
 <a class="menu" href="${tab === 'lab' ? '#library' : '#lab/' + experiment.id}">${tab === 'lab' ? icon('library', 17) + 'All labs' : icon('back') + 'Back'}</a>
 <div class="utilities">${tab === 'lab' ? `<a class="clip" href="${videoURL(experiment.id)}" target="_blank" rel="noreferrer">${icon('youtube', 22)}<span>${shorts[experiment.id] ? 'Short' : 'Channel'}</span></a>${iconButton('share', 'share', 'Experiment link')}` : ''}
 </div>`;
  if ($('#share'))
    $('#share').onclick = async () => {
      const url = settingsLink();
      try {
        await navigator.clipboard.writeText(url);
        toast(state.challenge ? 'Challenge link copied.' : 'Link with settings copied.');
      } catch {
        dialog('Share experiment', 'Copy this link.', url);
      }
    };
  $('#foot').innerHTML =
    `<a href="${channel}" target="_blank" rel="noreferrer">${icon('youtube')} @CauseCam</a>
 <div><button id="privacy">Privacy</button></div>`;
  $('#privacy').onclick = () => privacy(dialog, modal);
}
let searchText = '';
function renderLibrary() {
  main.innerHTML = `<section class="catalog"><div class="row intro"><h1>Experiments <sup>${experiments.length}</sup></h1><label class="search">${icon('search', 20)}<input type="search" placeholder="Title or episode" aria-label="Search experiments"></label></div>
 <div class="filters">${[['', 'All'], ...Object.entries(categories).map(([k, v]) => [k, v])].map(([k, v]) => `<button data-filter="${k}" aria-pressed="${category === k}">${v}</button>`).join('')}</div><div id="results"></div></section>`;
  function filter() {
    searchText = $('.search input').value;
    const q = searchText.trim().toLowerCase().replace(/\s/g, '');
    const list = experiments.filter(
      (o) =>
        (!category || o.category === category) &&
        [o.id, o.title, o.question, categories[o.category], o.explain]
          .join('')
          .replace(/\s/g, '')
          .toLowerCase()
          .includes(q)
    );
    $('#results').innerHTML =
      list
        .map(
          (o) =>
            `<a href="#lab/${o.id}"><div class="thumb"><canvas width="600" height="390" aria-hidden="true" data-scene="${o.id}"></canvas></div><div class="thumb-title"><div><small>${categories[o.category]}　·　EP. ${o.id}</small><h2>${o.title}</h2></div>${icon('arrows', 23)}</div></a>`
        )
        .join('') || `<p class="empty">No matches.</p>`;
    for (const el of $$('[data-scene]')) {
      const o = experiments.find((x) => x.id === +el.dataset.scene),
        c = el.getContext('2d'),
        card = el.closest('a');
      const base = {
        ...initialState(o),
        challenge: false,
      };
      if (movingIds.includes(o.id)) o.game.run(base, 0);
      if (o.id === 102)
        Object.assign(base, {
          locked: 1,
          count: 7,
          fitting: false,
        });
      let request = 0;
      const rest =
        {
          106: 0.44,
          100: 0.16,
          109: 0.33,
          110: 0.56,
          105: 0.72,
        }[o.id] ?? 0.61;
      const show = (u) => {
        c.save();
        c.scale(0.6, 0.6);
        c.clearRect(0, 0, 1000, 650);
        const data = {
          ...base,
        };
        if (o.id === 103) data.gap = Math.round(28 * Math.abs(Math.cos(Math.PI * (u - rest))));
        if (o.id === 107)
          data.position = Math.round(93 * Math.sin(Math.PI * 2 * (u - rest) + 0.46));
        o.draw(c, data, u);
        c.restore();
      };
      const start = () => {
        if (request || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const first = performance.now();
        const animate = (ms) => {
          if (!card.isConnected) return;
          show((rest + (ms - first) / ((durations[o.id] || 4) * 1000)) % 1);
          request = requestAnimationFrame(animate);
        };
        request = requestAnimationFrame(animate);
      };
      const stop = () => {
        if (request) cancelAnimationFrame(request);
        request = 0;
        show(rest);
      };
      card.onpointerenter = (e) => {
        if (e.pointerType !== 'touch') start();
      };
      card.onpointerleave = stop;
      card.onfocus = start;
      card.onblur = stop;
      show(rest);
    }
  }
  $('.search input').value = searchText;
  $('.search input').oninput = filter;
  $$('[data-filter]').forEach(
    (b) =>
      (b.onclick = () => {
        category = b.dataset.filter;
        $$('[data-filter]').forEach((a) => a.setAttribute('aria-pressed', a === b));
        filter();
      })
  );
  filter();
}

// The inputs stay separate from the evolving mechanism. A tick only advances its
// phase. An edit rebuilds the geometry for this same point in the motion.
const durations = {
  99: 2.25,
  100: 2.55,
  101: 1.9,
  104: 2.1,
  105: 3.14,
  106: 3.15,
  108: 2.65,
  109: 5.4,
  110: 2.3,
  111: 3.6,
  112: 5,
};
const movingIds = Object.keys(durations).map(Number);
const continuous = new Set([109, 111, 112]);
let playback = null,
  raf = 0,
  flowTime = 0,
  flowSpeed = 1,
  autoFill = 0;
function stopPlayback() {
  cancelAnimationFrame(raf);
  raf = 0;
  playback = null;
  flowTime = 0;
  clearTimeout(autoFill);
  autoFill = 0;
}
function animationState(data) {
  if (experiment.id === 100 && ['carry', 'spin'].includes(data.dragging)) return data;
  const v = {
    ...data,
  };
  experiment.game.run(v, 0);
  return v;
}
function driverMarkup() {
  if (state.challenge || !movingIds.includes(experiment.id)) return '';
  return `<div class="transport">
 <button id="toggle" title="Pause">${icon('pause', 19)}</button>
 <input id="seek" type="range" aria-label="Motion position" min="0" max="1000" step="1" value="0">
 <button id="rate" aria-label="Cycle motion speed">1×</button>
 <button id="replay" title="Restart motion">${icon('reset', 20)}</button>
 </div>`;
}
function motionBar(force = false) {
  if (!playback) return;
  const { range, btn, u, play } = playback;
  const n = Math.round(1000 * u);
  if (range.value !== String(n)) range.value = n;
  range.style.setProperty('--fill', n / 10 + '%');
  range.setAttribute('aria-valuetext', Math.round(n / 10) + '%');
  if (force || playback.wasPlaying !== play) {
    playback.wasPlaying = play;
    btn.title = play ? 'Pause' : 'Resume motion';
    btn.setAttribute('aria-label', btn.title);
    btn.innerHTML = icon(play ? 'pause' : 'play', 19);
  }
}
function setPhase(u, manual = false) {
  const E = playback;
  if (!E) return;
  if (manual) {
    E.play = false;
    E.freeze = false;
    E.wait = 0;
    markInteraction();
  }
  E.u = clamp(u);
  if (experiment.id === 106 && E.play && !experiment.passes(state)) {
    const pos = experiment.contact(E.view, E.u);
    E.u = Math.min(E.u, pos.hit + 0.14);
    if (!manual && E.u >= pos.hit + 0.14 - 1e-6) E.freeze = true;
  }
  motionBar();
  drawFrame();
}
function drawFrame() {
  const E = playback;
  if (!E || !E.view) return;
  drawScene(E.canvas, E.view, E.u);
  if (snapshot && E.oldCanvas && E.oldCanvas.getBoundingClientRect().top < innerHeight + 30) {
    drawScene(E.oldCanvas, E.before, E.u);
    drawScene(E.newCanvas, E.view, E.u);
  }
}
function startPlayback() {
  stopPlayback();
  if (experiment.id === 103 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const canvas = $('#canvas');
    const lightFrame = (ms) => {
      if (!canvas.isConnected) return;
      raf = requestAnimationFrame(lightFrame);
      if (
        !state.rays ||
        !state.lights ||
        ms - flowTime < 28 ||
        document.hidden ||
        canvas.getBoundingClientRect().bottom < 0
      )
        return;
      flowTime = ms;
      drawScene(canvas, state, progress);
    };
    raf = requestAnimationFrame(lightFrame);
    return;
  }
  if (!$('#seek')) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const E = (playback = {
    u: reduced ? 1 : 0.28,
    wait: 0,
    play: !reduced,
    freeze: false,
    range: $('#seek'),
    btn: $('#toggle'),
    canvas: $('#canvas'),
    view: animationState(state),
  });
  function restart() {
    markInteraction();
    E.freeze = false;
    E.play = true;
    E.wait = 0;
    flowTime = 0;
    setPhase(0);
  }
  E.btn.onclick = () => {
    if (E.freeze) {
      if (E.play) {
        E.play = false;
        motionBar();
      } else restart();
      return;
    }
    if (E.u >= 0.999) return restart();
    markInteraction();
    E.play = !E.play;
    flowTime = 0;
    motionBar();
  };
  const rates = [1, 0.5, 0.25, 1.5, 2];
  const speed = $('#rate');
  speed.textContent = flowSpeed + '×';
  speed.onclick = () => {
    markInteraction();
    flowSpeed = rates[(rates.indexOf(flowSpeed) + 1) % rates.length];
    speed.textContent = flowSpeed + '×';
  };
  E.range.oninput = () => setPhase(+E.range.value / 1000, true);
  E.range.onpointerdown = () => {
    markInteraction();
    E.play = false;
    E.wait = 0;
    motionBar();
  };
  $('#replay').onclick = restart;
  E.restart = restart;
  motionBar(true);
  const run = (ms) => {
    if (playback !== E) return;
    raf = requestAnimationFrame(run);
    const dt = flowTime ? Math.min(ms - flowTime, 64) * flowSpeed : 0;
    flowTime = ms;
    if (
      !E.play ||
      E.freeze ||
      document.hidden ||
      modal.open ||
      dragId != null ||
      (!snapshot && E.canvas.getBoundingClientRect().bottom < 0)
    )
      return;
    if (E.wait > 0) {
      E.wait -= dt;
      if (E.wait <= 0) setPhase(0);
      return;
    }
    let u = E.u + dt / (1000 * durations[experiment.id]);
    if (u >= 1) {
      if (continuous.has(experiment.id)) u %= 1;
      else {
        u = 1;
        E.wait = experiment.id === 106 ? 580 : 800;
      }
    }
    setPhase(u);
  };
  raf = requestAnimationFrame(run);
}
function rebuildMotion() {
  const E = playback;
  if (!E) return;
  E.view = animationState(state);
  if (experiment.id === 106) {
    if (!E.play || experiment.passes(state)) {
      E.freeze = false;
    } else if (E.u >= experiment.contact(E.view, 1).hit + 0.14) {
      E.u = experiment.contact(E.view, 1).hit + 0.14;
      E.freeze = true;
      E.wait = 0;
    } else E.freeze = false;
  }
  if (snapshot) {
    if (snapshot !== E.saved || !E.oldCanvas?.isConnected) {
      E.saved = snapshot;
      E.before = animationState(snapshot.s);
      E.oldCanvas = $('#old');
      E.newCanvas = $('#new');
    }
  }
  motionBar();
  drawFrame();
}
function editMotion(key, viaCanvas = false) {
  const E = playback;
  if (!E) return;
  if (experiment.id === 106) {
    if (key === 'route') {
      if (E.play) E.u = 0.18;
      E.freeze = false;
      E.wait = 0;
    } else if (!experiment.passes(state)) {
      const at = experiment.contact(
        {
          ...state,
          attempt: true,
        },
        1
      ).hit;
      if (E.play && (E.u >= at || !viaCanvas)) {
        E.u = E.freeze ? at + 0.14 : at + 0.035;
        E.wait = 0;
      }
    } else if (E.freeze) {
      E.freeze = false;
      E.u = experiment.contact(
        {
          ...state,
          attempt: true,
        },
        1
      ).hit;
      E.wait = 0;
    }
  } else if (!viaCanvas && E.play && experiment.id !== 109) {
    if (E.wait > 0) {
      E.wait = 0;
      E.u = 0.7;
    } else E.u = Math.max(E.u, 0.64);
  }
}
function examples() {
  if (state.challenge) return '';
  if (experiment.id === 102)
    return `<div class="examples"><button id="loadAll">Feed all balls</button><button id="ready">Try a full bearing</button></div>`;
  return `<div class="examples">${samples[experiment.id]
    .map(({ label }, i) => `<button data-preset="${i}">${label}</button>`)
    .join('')}</div>`;
}
function connectExamples(g, id) {
  if (state.challenge) return;
  if (id === 102) {
    $('#loadAll').onclick = () => {
      if (autoFill) {
        clearTimeout(autoFill);
        autoFill = 0;
        updateLab();
        return;
      }
      const old = capture();
      previousState = old;
      markInteraction();
      stopTween();
      if (state.locked || state.count === 7) {
        state = initialState(experiment);
        state.challenge = false;
      }
      state.offset = Math.max(state.offset, state.d - 64 + 9);
      g.change(state, 'offset');
      pushPast(old, 'assembly');
      const feed = () => {
        if (state.locked || state.count >= 7) {
          autoFill = 0;
          updateLab();
          return;
        }
        const n = state.count;
        step(g.run(state, progress));
        autoFill = n === state.count ? 0 : setTimeout(feed, 370);
        syncControls();
        updateLab();
        refreshCompare();
      };
      feed();
    };
    $('#ready').onclick = () => {
      clearTimeout(autoFill);
      autoFill = 0;
      stopTween();
      const old = capture();
      previousState = old;
      markInteraction();
      state.count = 7;
      state.offset = 0;
      state.locked = 0;
      state.loading = false;
      state.fitting = false;
      state.held = null;
      step(g.run(state, 0));
      pushPast(old, 'assembly');
      syncControls();
      updateLab();
      refreshCompare();
    };
    return;
  }
  for (const el of $$('[data-preset]'))
    el.onclick = () => {
      const settings = samples[id][+el.dataset.preset].settings;
      const old = capture();
      previousState = old;
      markInteraction();
      stopTween();
      if (id === 103) {
        state.lights = 7;
        state.green = 0;
        state.blue = 0;
        state.sample = null;
      }
      if ([103, 107].includes(id)) return moveTo(settings, old);
      for (const [k, v] of Object.entries(settings)) {
        state[k] = v;
        g.change?.(state, k, progress);
      }
      step({
        play: false,
        t: 0,
      });
      pushPast(old, 'preset');
      if (playback) {
        playback.freeze = false;
        playback.wait = 0;
        if (playback.play)
          playback.u = id === 106 ? 0.42 : id === 109 ? 0.18 : id === 108 ? 0.17 : 0.43;
      }
      syncControls();
      updateLab();
      refreshCompare();
    };
}
function capture() {
  const copy = structuredClone(state);
  for (const k of ['held', 'hold', 'grip', 'grab', 'dragging', 'drag', 'anchor', 'pivot'])
    delete copy[k];
  if (experiment.id === 102) copy.angle = null;
  return {
    s: copy,
    t: playing ? (brief ? 1 : Math.max(progress, 0.0001)) : progress,
    brief,
    duration,
  };
}
function meaningful(m) {
  const keys = experiment.controls
    .map((d) => d.id)
    .concat([
      'green',
      'blue',
      'count',
      'locked',
      'attempt',
      'tried',
      'tested',
      'startTurn',
      'bit',
      'fitting',
      'lights',
      'sample',
      'rays',
      'msg',
    ]);
  return JSON.stringify(keys.map((k) => m[k]));
}
function pushPast(previous, kind = 'control') {
  if (!previous || previous.s.level !== state.level) return;
  if (meaningful(previous.s) === meaningful(state) && previous.t === progress) return;
  if (kind) action(kind, state.challenge);
  undoStack.push(previous);
  if (undoStack.length > 32) undoStack.shift();
  redoStack = [];
  updateUndo();
}
function updateUndo() {
  if (!$('#undo')) return;
  $('#undo').disabled = !undoStack.length;
  $('#redo').disabled = !redoStack.length;
}
function recall(point) {
  previousState = capture();
  step({
    t: point.t,
    play: false,
  });
  state = structuredClone(point.s);
  brief = point.brief;
  duration = point.duration || experiment.duration;
  syncControls();
  updateLab();
  refreshCompare();
  updateUndo();
}
function undo(redo = false) {
  clearTimeout(autoFill);
  autoFill = 0;
  if (dragId != null || sliderStart) return;
  const src = redo ? redoStack : undoStack,
    dest = redo ? undoStack : redoStack;
  if (!src.length) return;
  markInteraction();
  dest.push(capture());
  recall(src.pop());
}
function saveCurrent() {
  if (!state || tab !== 'lab') return;
  if (brief) progress = 1;
  else if (playing && progress === 0) progress = 0.0001;
  if (dragId !== null) {
    if (beforeGesture) {
      state = beforeGesture.s;
      progress = beforeGesture.t;
    }
    dragId = null;
    beforeGesture = null;
  }
  savedExperiments.set(experiment.id, {
    s: state,
    t: progress,
    solved,
    mark: snapshot,
    runningLoop,
    brief,
    duration,
    historyBack: undoStack,
    historyForward: redoStack,
    didTry,
  });
}
function resetState(l = 0, challenge = false) {
  stopTween();
  previousState = null;
  cancelAnimationFrame(frame);
  playing = false;
  solved = false;
  snapshot = null;
  progress = 0;
  dragId = null;
  state = initialState(experiment, l, challenge);
  state.challenge = challenge;
  duration = experiment.duration;
  brief = false;
  undoStack = [];
  redoStack = [];
  beforeGesture = null;
  sliderStart = null;
  didTry = false;
}
function drawScene(el, data, u) {
  const c = el.getContext('2d');
  c.setTransform(el.width / 1000, 0, 0, el.height / 650, 0, 0);
  c.clearRect(0, 0, 1000, 650);
  c.save();
  experiment.draw(
    c,
    data,
    u,
    el.id === 'canvas' &&
      experiment.id === 103 &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
      ? performance.now()
      : null
  );
  c.restore();
}
function step(cmd) {
  if (!cmd) return;
  stopTween();
  if (cmd.t != null) {
    progress = clamp(cmd.t);
    duration = cmd.duration || experiment.duration;
    brief = !!cmd.brief;
  }
  if (cmd.play != null) {
    if (!cmd.play && playing && cmd.t == null && progress === 0) progress = 0.0001;
    playing = cmd.play;
    runningLoop = cmd.loop === true;
    last = 0;
    cancelAnimationFrame(frame);
    if (playing && matchMedia('(prefers-reduced-motion: reduce)').matches && !cmd.resume) {
      playing = false;
      progress = 1;
    }
    if (playing) frame = requestAnimationFrame(advance);
  }
}
function advance(ms) {
  if (!playing || tab !== 'lab') return;
  if (last && !document.hidden)
    progress += Math.min(ms - last, 120) / 1000 / Math.max(0.05, duration);
  last = ms;
  if (progress >= 1) {
    if (runningLoop) progress %= 1;
    else {
      progress = 1;
      playing = false;
    }
  }
  updateLab();
  refreshCompare();
  if (playing) frame = requestAnimationFrame(advance);
}
function metricMarkup(data, u) {
  return experiment
    .metrics(data, u)
    .map(([k, v]) => `<div><span>${escapeHTML(k)}</span><strong>${escapeHTML(v)}</strong></div>`)
    .join('');
}
let tween = 0,
  returnGap = 28;
function stopTween() {
  cancelAnimationFrame(tween);
  tween = 0;
}
function moveTo(changes, old = capture()) {
  const g = experiment.game;
  previousState = old;
  markInteraction();
  step({
    t: 0,
    play: false,
  });
  if (Object.entries(changes).some(([k, v]) => state[k] !== v)) action('preset', state.challenge);
  undoStack.push(old);
  if (undoStack.length > 32) undoStack.shift();
  redoStack = [];
  updateUndo();
  const begin = performance.now(),
    time = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 740;
  const apply = (ms) => {
    const f = time ? clamp((ms - begin) / time) : 1;
    for (const [key, end] of Object.entries(changes)) {
      const d = experiment.controls.find((q) => q.id === key);
      const v = normalizeValue(
        d,
        old.s[key] + (end - old.s[key]) * (0.5 - 0.5 * Math.cos(f * Math.PI))
      );
      if (state[key] !== v) {
        state[key] = v;
        g.change?.(state, key, 0);
      }
    }
    syncControls();
    updateLab();
    refreshCompare();
    tween = f < 1 ? requestAnimationFrame(apply) : 0;
  };
  apply(begin);
}
function updateLab() {
  const g = experiment.game,
    id = experiment.id;
  if (playback) rebuildMotion();
  else drawScene($('#canvas'), state, progress);
  const fitting = id === 102 && state.fitting && progress < 0.27;
  const inProgress = playing || (progress > 0 && progress < 1),
    activeMotion = !brief && inProgress;
  const screen = $('#action');
  let verb = g.action(state),
    hint = experiment.hint,
    note =
      experiment.live?.(state, experiment.id === 103 ? previousState?.s : undefined) ||
      g.status(state, progress);
  if (id === 103) {
    if (!state.challenge) verb = state.gap === 0 ? 'Move the key away' : 'Touch the wall';
    if (state.gap === 0) hint = 'Pull the key down from the wall.';
    for (const b of $$('[data-light]'))
      b.setAttribute('aria-pressed', !!(state.lights & +b.dataset.light));
    $('#rays').checked = state.rays;
    const a = experiment.trace(state);
    if (state.sample || state.challenge) {
      const pieces = [4, 2, 1].map((m, i) =>
        !(state.lights & m) ? 'off' : a.mask[i] ? 'blocked' : 'on'
      );
      for (let i = 0; i < 3; i++)
        setText(
          $('[data-path="' + i + '"]'),
          {
            off: 'Off',
            blocked: 'Blocked',
            on: 'Reaches',
          }[pieces[i]]
        );
    } else
      for (const b of $$('[data-light]'))
        setText(b.querySelector('small'), state.lights & +b.dataset.light ? 'On' : 'Off');
    $('#unpick').hidden = !state.sample;
    $('#probe').hidden = !!state.sample || state.challenge;
  }
  if (id === 107 && !state.challenge)
    verb =
      state.position === 0 && state.offset === 0 && state.town === 0
        ? 'Move the Moon aside'
        : 'Align the centers';
  if (id === 102) {
    const full = state.count === state.level + 7,
      short = state.d - 64 > state.offset;
    $('#val-offset').disabled = $('#var-offset').disabled = !!state.locked;
    if (state.challenge) setText($('#lab-d'), 'Ball diameter · empties ring');
    if (fitting) {
      note = g.status(state, progress);
      verb = playing ? 'Assembling' : 'Resume assembly';
    }
    hint = state.locked
      ? 'Drag the inner ring in reverse.'
      : full
        ? 'Center the ring to fit the cage.'
        : short
          ? experiment.hint
          : 'Drop a ball in the opening.';
    if (!state.challenge && !state.locked) {
      if (full && state.offset) verb = 'Center the inner ring';
      else if (!full && short) verb = 'Slide the ring open';
    }
  }
  if (id === 106) {
    const [lo, hi] = experiment.limits(state),
      gap = $('#var-gap');
    gap.classList.add('clearance');
    gap.style.setProperty('--start', ((lo - 4) / 28) * 100 + '%');
    gap.style.setProperty('--end', ((hi - 4) / 28) * 100 + '%');
    const ticks = gap.nextElementSibling;
    let ok = ticks.querySelector('b');
    if (!ok) {
      ok = document.createElement('b');
      ticks.insertBefore(ok, ticks.lastElementChild);
    }
    setText(ok, lo <= hi ? 'Clear ' + lo + '–' + hi : 'Narrow flange');
    gap.classList.toggle('none', lo > hi);
  }
  if (id === 106 && !state.challenge)
    hint = 'Drag the train or tap the switch on the left to change tracks.';
  setText($('#instruction'), hint);
  if (id === 102 && !state.challenge) {
    setText(
      $('#loadAll'),
      autoFill
        ? 'Stop feeding'
        : state.locked || state.count === 7
          ? 'Reload balls'
          : 'Feed all balls'
    );
    setText($('#ready'), state.locked ? 'Refit cage' : 'Try a full bearing');
  }
  if (id !== 102 && !state.challenge)
    for (const b of $$('[data-preset]')) {
      const item = samples[id][+b.dataset.preset].settings;
      b.setAttribute(
        'aria-pressed',
        Object.entries(item).every(([k, v]) => state[k] === v) &&
          (id !== 103 || (state.lights === 7 && !state.blue && !state.green))
      );
    }
  const tries = state.challenge;
  if (tries && !solved && (hasInteracted || didTry) && g.won(state, progress)) {
    solved = true;
    finished[id + '-' + state.level] = 1;
    saveCompleted();
    $('.level[aria-pressed=true]').classList.add('done');
  }
  if (tries) {
    setText($('#goal'), g.goal(state));
    setText($('#status'), g.status(state, progress));
    $('#pass').hidden = !(solved && g.won(state, progress));
  }
  setText(screen, verb);
  screen.disabled = !!(fitting && playing);
  $('#runstate').hidden = !activeMotion;
  setText($('#runstate'), playing ? 'Pause' : 'Resume');
  screen.classList.toggle('running', playing && !brief);
  if (playing && !brief) screen.style.setProperty('--elapsed', 100 * progress + '%');
  const values = experiment.metrics(state, progress);
  const base = snapshot || previousState,
    prior = base && experiment.metrics(base.s, base.t);
  values.forEach(([k, v], i) => {
    const was = $('#was' + i),
      old = prior?.[i]?.[1];
    const delta = prior?.[i]?.[0] === k && old !== v && String(old).length + String(v).length <= 22;
    setText(was, delta ? String(old) + ' → ' : '');
    was.title = snapshot ? 'Saved value' : 'Before this change';
    setText($('#m' + i), k);
    setText($('#v' + i), v);
  });
  for (const d of experiment.controls)
    if (!d.options) {
      const target = $('#val-' + d.id),
        v = base?.s[d.id];
      if (v === undefined || v === state[d.id]) {
        if (target.hasAttribute('data-before')) target.removeAttribute('data-before');
      } else {
        const txt = display(d, v) + unit(d);
        if (target.dataset.before !== txt) target.dataset.before = txt;
      }
    }
  setText($('#result'), note);
}
function litText(obj) {
  return (
    [4, 2, 1]
      .map((v, i) => (obj.lights & v ? ['Red', 'Green', 'Blue'][i] : ''))
      .filter(Boolean)
      .join(' + ') || 'All off'
  );
}
function compare() {
  const box = $('#record');
  box.hidden = !snapshot;
  setText($('#pin span'), snapshot ? 'Close comparison' : 'Save comparison');
  $('#openComparison').hidden = !snapshot;
  if (!snapshot) return;
  box.innerHTML = `<div class="record-title"><h2>Saved result</h2><button id="restore">Restore settings</button></div><div class="pair">${['old', 'new'].map((k, i) => `<div><b>${i ? 'Now' : 'Saved'}</b><canvas id="${k}" width="700" height="455"></canvas><div class="measure">${metricMarkup(i ? state : snapshot.s, i ? progress : snapshot.t)}</div></div>`).join('')}</div>`;
  if (playback) rebuildMotion();
  else {
    drawScene($('#old'), snapshot.s, snapshot.t);
    drawScene($('#new'), state, progress);
  }
  const table = document.createElement('table');
  table.className = 'conditions';
  box.appendChild(table);
  table.innerHTML =
    '<thead><tr><th>' +
    'Variable' +
    '</th><th>' +
    'Saved' +
    '</th><th>' +
    'Now' +
    '</th></tr></thead><tbody>' +
    experiment.controls
      .map(
        (d, i) =>
          '<tr><td>' +
          escapeHTML(d.label) +
          '</td><td>' +
          escapeHTML(
            d.options ? d.options[snapshot.s[d.id]] : display(d, snapshot.s[d.id]) + unit(d)
          ) +
          '</td><td id="now' +
          i +
          '"></td></tr>'
      )
      .join('') +
    '</tbody>';
  if (experiment.id === 103) {
    for (const [key, label] of [
      ['green', 'Green shift'],
      ['blue', 'Blue shift'],
    ]) {
      const row = table.tBodies[0].insertRow();
      row.insertCell().textContent = label;
      row.insertCell().textContent = (snapshot.s[key] / 10).toFixed(1) + ' cm';
      row.insertCell().id = 'row-' + key;
    }
    const row = table.tBodies[0].insertRow();
    row.insertCell().textContent = 'Lamps on';
    row.insertCell().textContent = litText(snapshot.s);
    row.insertCell().id = 'lampsNow';
  }
  refreshCompare();
  $('#restore').onclick = () => {
    clearTimeout(autoFill);
    autoFill = 0;
    const old = capture();
    markInteraction();
    recall(snapshot);
    pushPast(old, 'restore');
    compare();
    $('.workbench').scrollIntoView({
      block: 'nearest',
    });
  };
}
function refreshCompare() {
  if (!snapshot) return;
  if (!playback) drawScene($('#new'), state, progress);
  else if (playback.newCanvas) {
    drawScene(playback.newCanvas, playback.view, playback.u);
    drawScene(playback.oldCanvas, playback.before, playback.u);
  }
  experiment.controls.forEach((d, i) => {
    const cell = $('#now' + i);
    if (cell) {
      setText(cell, d.options ? d.options[state[d.id]] : display(d, state[d.id]) + unit(d));
      cell.classList.toggle('diff', snapshot.s[d.id] !== state[d.id]);
    }
  });
  const lamps = $('#lampsNow');
  if (lamps) {
    for (const key of ['green', 'blue']) {
      const cell = $('#row-' + key);
      setText(cell, (state[key] / 10).toFixed(1) + ' cm');
      cell.classList.toggle('diff', snapshot.s[key] !== state[key]);
    }
    setText(lamps, litText(state));
    lamps.classList.toggle('diff', snapshot.s.lights !== state.lights);
  }
  const block = $('#record .pair>div:last-child .measure');
  const detail = metricMarkup(state, progress);
  if (block.innerHTML !== detail) block.innerHTML = detail;
}
function lamps() {
  return `<div class="lights"><div class="row"><b>Lamps</b><label class="rayLabel"><input type="checkbox" id="rays">Light paths</label></div><div class="switches">${[4, 2, 1].map((m, i) => `<button data-light="${m}"><i></i>${['Red', 'Green', 'Blue'][i]} <small data-path="${i}"></small></button>`).join('')}</div>
 <p id="probe">Tap the wall to inspect the light at that spot.</p><button id="unpick" class="link" hidden>Clear sample</button></div>`;
}
function stash() {
  return {
    s: state,
    t: brief ? 1 : progress,
    solved,
    mark: snapshot,
    runningLoop,
    brief,
    duration,
    historyBack: undoStack,
    historyForward: redoStack,
    didTry,
  };
}
function loadState(a) {
  ({
    s: state,
    t: progress,
    solved,
    mark: snapshot,
    runningLoop,
    brief,
    duration,
    historyBack: undoStack,
    historyForward: redoStack,
    didTry,
  } = a);
}
function renderLab() {
  stopPlayback();
  previousState = null;
  const id = experiment.id,
    i = experiments.indexOf(experiment),
    g = experiment.game,
    trial = state.challenge;
  const neighbor = (d) =>
    '#lab/' + experiments[(i + d + experiments.length) % experiments.length].id;
  const modeKey = (ch, lv) => id + '/' + (ch ? lv : 'free');
  const openMode = (ch, lv = 0) => {
    if (ch === trial && state.level === lv) return;
    if (expanded) enlarge(false);
    savedModes.set(modeKey(trial, state.level), stash());
    const prior = savedModes.get(modeKey(ch, lv));
    resetState(lv, ch);
    if (prior) loadState(prior);
    try {
      history.replaceState(null, '', '#lab/' + id + (ch ? '?level=' + (lv + 1) : ''));
    } catch {}
    renderLab();
    window.scrollTo(0, 0);
  };
  main.innerHTML = `<section class="workbench">
  <div class="scene">
   <div class="caption"><div><span class="episode">EP. ${id}</span><h1>${experiment.title}</h1></div>
   <div class="paging"><a href="${neighbor(-1)}" title="Previous experiment">${icon('prev', 22)}</a><span>${index(experiment)} / ${experiments.length}</span><a href="${neighbor(1)}" title="Next experiment">${icon('next', 22)}</a></div></div>
   <div class="stage">
     <canvas id="canvas" width="1600" height="1040" role="img" aria-label="${experiment.title}" aria-describedby="result instruction"></canvas>
     <div class="pan"><label for="panX">Pan</label><input type="range" min="0" max="100" value="50" id="panX"><button id="fitView">Fit</button></div>
   </div>
   ${driverMarkup()}
   <div class="readout">
    <div class="measures">${[0, 1].map((k) => `<div><span id="m${k}"></span><strong><small class="was" id="was${k}"></small><wbr><b id="v${k}"></b></strong></div>`).join('')}</div>
    <p id="result" aria-live="polite" aria-atomic="true"></p>
   </div>
  </div>
  <div class="panel">
   <div class="switchMode"><button id="free"${pressed(false)}>Explore</button><button id="challenge"${pressed(true)}>Goals</button>
    <div class="tools">${iconButton('undo', 'undo', 'Undo')}${iconButton('redo', 'redo', 'Redo')}${iconButton('reset', 'reset', 'Reset')}${iconButton('expand', 'expand', 'Expand')}</div></div>
   <div class="knobs">
   ${
     trial
       ? `<div class="levels">${[0, 1, 2].map((k) => `<button class="level ${finished[id + '-' + k] ? 'done' : ''}" aria-pressed="${k === state.level}" data-level="${k}">${'Level ' + (k + 1)}</button>`).join('')}</div>
    <h2 id="goal"></h2>`
       : ''
   }
   <h2 id="instruction" ${trial ? 'class="small"' : ''}></h2>
   <div class="variables">${controls()}</div>
   ${id === 103 ? lamps() : ''}
   ${trial ? `<p id="status" aria-live="polite"></p>` : ''}
   ${examples()}
   <div class="actions" ${!trial && movingIds.includes(id) ? 'hidden' : ''}><button id="action"></button><button id="runstate" hidden></button></div>
   ${trial ? `<div id="pass" role="status" hidden><b>Solved!</b><button id="advance">${state.level === 2 ? 'Next experiment' : 'Next challenge'}${icon('arrows')}</button></div>` : ''}
   <div class="record-tools"><button id="pin">${icon('compare')}<span></span></button><button id="openComparison" class="link" hidden>Side by side</button></div>
   </div>
  </div>
 </section>
 <section id="record" class="wide" hidden></section>
 <div class="notes wide"><details><summary>${experiment.question} ${icon('down', 22)}</summary><article><p>${experiment.explain}</p>
 <div>${experiment.source?.[1]?.startsWith('https://') ? `<a href="${escapeHTML(experiment.source[1])}" target="_blank" rel="noreferrer">${escapeHTML(experiment.source[0])} ↗</a>` : ''}</div></article></details>
 <a class="nextLink" href="${neighbor(1)}"><span><small>Up next</small><b>${experiments[(i + 1) % experiments.length].title}</b></span>${icon('arrows', 24)}</a></div>`;
  $('#free').onclick = () => openMode(false);
  $('#challenge').onclick = () => {
    if (!trial) openMode(true);
  };
  for (const b of $$('[data-level]')) b.onclick = () => openMode(true, +b.dataset.level);
  if (trial)
    $('#advance').onclick = () => {
      if (state.level === 2) location.hash = neighbor(1);
      else openMode(true, state.level + 1);
    };
  updateUndo();
  $('#undo').onclick = () => undo();
  $('#redo').onclick = () => undo(true);
  $('#reset').onclick = () => {
    if (expanded) enlarge(false);
    const prev = capture(),
      past = undoStack,
      keepMark = snapshot;
    resetState(state.level, trial);
    snapshot = keepMark;
    undoStack = past;
    pushPast(prev, 'reset');
    renderLab();
  };
  $('#expand').onclick = () => enlarge(!expanded);
  const stage = $('.stage'),
    pan = $('#panX');
  pan.oninput = () => {
    stage.style.setProperty('--pan', -Number(pan.value) / 2 + '%');
    pan.style.setProperty('--fill', pan.value + '%');
  };
  pan.oninput();
  $('#fitView').onclick = () => {
    const small = stage.classList.toggle('fit-view');
    pan.disabled = small;
    setText($('#fitView'), small ? 'Zoom 1.5×' : 'Fit');
  };
  $('#pin').onclick = () => {
    if (expanded) enlarge(false);
    snapshot = snapshot ? null : capture();
    compare();
    updateLab();
    if (snapshot) {
      markInteraction();
      toast('Saved. Change a setting and compare.');
    }
  };
  $('#openComparison').onclick = () => {
    if (expanded) enlarge(false);
    $('#record').scrollIntoView({
      block: 'start',
    });
  };
  if (id === 103) {
    function lampChange(update) {
      const old = capture();
      previousState = old;
      markInteraction();
      update();
      stepAndDraw(g.change(state, 'lights'));
      pushPast(old, 'lamp');
    }
    for (const b of $$('[data-light]'))
      b.onclick = () => lampChange(() => (state.lights ^= +b.dataset.light));
    $('#unpick').onclick = () => lampChange(() => (state.sample = null));
    $('#rays').onchange = () => lampChange(() => (state.rays = $('#rays').checked));
  }
  connectExamples(g, id);
  $('#action').onclick = () => {
    if (autoFill) {
      clearTimeout(autoFill);
      autoFill = 0;
    }
    if (!trial) {
      if (id === 103) {
        if (state.gap > 0) returnGap = state.gap;
        return moveTo({
          gap: state.gap === 0 ? returnGap : 0,
        });
      }
      if (id === 107)
        return moveTo({
          position: state.position || state.offset || state.town ? 0 : 84,
          offset: 0,
          town: 0,
        });
      if (id === 102 && !state.locked) {
        if (state.count === 7 && state.offset)
          return moveTo({
            offset: 0,
          });
        if (state.count < 7 && state.d - 64 > state.offset)
          return moveTo({
            offset: Math.min(56, state.d - 64 + 10),
          });
      }
    }
    const old = capture();
    previousState = old;
    markInteraction();
    didTry = true;
    action('run', state.challenge);
    stepAndDraw(g.run(state, progress));
    pushPast(old, null);
  };
  $('#runstate').onclick = () => {
    markInteraction();
    stepAndDraw({
      play: !playing,
      loop: runningLoop,
      resume: true,
    });
  };
  function stepAndDraw(cmd) {
    if (playback) {
      if (cmd?.seek != null) {
        playback.wait = 0;
        playback.freeze = false;
        if (experiment.id === 100 && !matchMedia('(prefers-reduced-motion: reduce)').matches)
          playback.play = true;
        setPhase(cmd.seek, false);
      } else if (cmd?.play) playback.restart();
      step({
        t: 0,
        play: false,
      });
    } else step(cmd);
    syncControls();
    updateLab();
    refreshCompare();
  }
  const change = (d, v) => {
    if (v === state[d.id]) return;
    const previous = capture();
    previousState = sliderStart || previous;
    markInteraction();
    state[d.id] = v;
    if (autoFill) {
      clearTimeout(autoFill);
      autoFill = 0;
    }
    editMotion(d.id);
    stepAndDraw(g.change?.(state, d.id, progress));
    if (!sliderStart) pushPast(previous);
  };
  for (const d of experiment.controls)
    if (!d.options) {
      const range = $('#var-' + d.id);
      const begin = () => {
        if (!sliderStart) {
          stopTween();
          sliderStart = capture();
          sliderKey = d.id;
        }
      };
      const end = () => {
        if (sliderStart && sliderKey === d.id) {
          pushPast(sliderStart);
          sliderStart = null;
          sliderKey = null;
        }
      };
      range.onpointerdown = begin;
      range.oninput = (e) => change(d, normalizeValue(d, +e.target.value));
      range.onpointerup = end;
      range.onchange = end;
      range.onblur = end;
      range.onpointercancel = end;
      range.onlostpointercapture = end;
      const value = $('#val-' + d.id);
      value.onclick = () => editValue(d, (v) => change(d, v));
      value.setAttribute('aria-haspopup', 'dialog');
    }
  $$('[data-key]').forEach(
    (b) =>
      (b.onclick = () =>
        change(
          experiment.controls.find((d) => d.id === b.dataset.key),
          +b.dataset.index
        ))
  );
  const canvas = $('#canvas');
  let scrubbed = false;
  function pointer(e, kind) {
    if (kind === 'down') {
      if (!e.isPrimary || e.button !== 0 || sliderStart) return;
      if (autoFill) {
        clearTimeout(autoFill);
        autoFill = 0;
      }
      stopTween();
      beforeGesture = capture();
      scrubbed = false;
      dragId = e.pointerId;
      canvas.setPointerCapture(e.pointerId);
    } else if (e.pointerId !== dragId) return;
    if (kind === 'cancel') {
      dragId = null;
      const old = beforeGesture;
      beforeGesture = null;
      if (old) {
        previousState = null;
        recall(old);
      }
      return;
    }
    const r = canvas.getBoundingClientRect(),
      x = ((e.clientX - r.left) * 1000) / r.width,
      y = ((e.clientY - r.top) * 650) / r.height;
    const original = JSON.stringify(state),
      oldRoute = state.route;
    const cmd = g.pointer?.(state, x, y, progress, kind, playback?.u ?? progress);
    if (cmd?.seek == null && playback && original !== JSON.stringify(state))
      editMotion(oldRoute !== state.route ? 'route' : '', true);
    if (cmd?.seek != null || cmd?.play) scrubbed = true;
    if (cmd?.seek != null) markInteraction();
    if (kind === 'up' || kind === 'cancel') dragId = null;
    for (const d of experiment.controls) state[d.id] = normalizeValue(d, state[d.id]);
    if (meaningful(beforeGesture?.s || state) !== meaningful(state) || cmd?.play) {
      previousState = beforeGesture;
      markInteraction();
      didTry = true;
    }
    if (JSON.stringify(state) !== original || cmd != null) stepAndDraw(cmd);
    if (kind === 'up' || kind === 'cancel') {
      if (beforeGesture && meaningful(beforeGesture.s) !== meaningful(state))
        pushPast(beforeGesture, 'canvas');
      else if (scrubbed) action('canvas', state.challenge);
      beforeGesture = null;
    }
  }
  for (const k of ['down', 'move', 'up', 'cancel'])
    canvas.addEventListener('pointer' + k, (e) => pointer(e, k));
  canvas.addEventListener('lostpointercapture', (e) => {
    if (dragId === e.pointerId) pointer(e, 'cancel');
  });
  startPlayback();
  syncControls();
  updateLab();
  compare();
}
function enlarge(show) {
  expanded = show;
  document.body.classList.toggle('expanded', show);
  const b = $('#expand');
  if (!b) return;
  if (show) {
    $('#panX').value = 50;
    $('#panX').oninput();
    if ($('#panX').disabled) $('#fitView').click();
  }
  b.title = show ? 'Collapse' : 'Expand';
  b.setAttribute('aria-label', b.title);
  b.innerHTML = icon(show ? 'close' : 'expand', 20);
  b.focus({
    preventScroll: true,
  });
  if (show) $('.workbench').scrollTop = 0;
  for (const key of ['header', 'footer', '.notes', '#record']) if ($(key)) $(key).inert = show;
}
function render(same = false) {
  stopPlayback();
  if (expanded) enlarge(false);
  if (modal.open) modal.close();
  stopTween();
  cancelAnimationFrame(frame);
  if (!same) {
    saveCurrent();
    playing = false;
  }
  sliderStart = null;
  sliderKey = null;
  beforeGesture = null;
  const [path, query] = location.hash.slice(1).split('?'),
    [route, id] = path.split('/');
  tab = route === 'library' ? 'library' : 'lab';
  if (tab === 'lab' && !same) {
    experiment = experiments.find((o) => o.id === +id) || experiments[0];
    const level = Number(new URLSearchParams(query).get('level'));
    const trial = [1, 2, 3].includes(level),
      cached = savedExperiments.get(experiment.id);
    const fromLink = !trial && experiment.id === Number(id) && readSettings(query);
    if (!fromLink && cached?.s.challenge === trial && (!trial || cached.s.level === level - 1))
      loadState(cached);
    else if (!fromLink) {
      if (cached)
        savedModes.set(
          experiment.id + '/' + (cached.s.challenge ? cached.s.level : 'free'),
          cached
        );
      const saved = savedModes.get(experiment.id + '/' + (trial ? level - 1 : 'free'));
      if (saved) loadState(saved);
      else resetState(trial ? level - 1 : 0, trial);
    }
    hasInteracted = false;
  }
  renderNavigation();
  if (tab === 'library') renderLibrary();
  else {
    renderLab();
    if (playing)
      step({
        play: true,
        loop: runningLoop,
        resume: true,
      });
  }
  if (!same) {
    visit(tab === 'lab' ? experiment : null);
    window.scrollTo(0, 0);
  }
}
offerAnalytics(() => privacy(dialog, modal));
window.addEventListener('hashchange', () => render());
window.addEventListener('keydown', (e) => {
  if (e.target.matches('input:not([type=range]),textarea,[contenteditable=true]')) return;
  if (e.code === 'Space' && playback && !modal.open && !e.target.closest('button,a,input,select')) {
    e.preventDefault();
    playback.btn.click();
    return;
  }
  if (e.key === 'Escape' && beforeGesture) {
    dragId = null;
    const old = beforeGesture;
    beforeGesture = null;
    recall(old);
    return;
  }
  if (e.key === 'Escape' && expanded && !modal.open) enlarge(false);
  if (
    tab === 'lab' &&
    (e.ctrlKey || e.metaKey) &&
    !modal.open &&
    ['z', 'y'].includes(e.key.toLowerCase())
  ) {
    e.preventDefault();
    undo(e.shiftKey || e.key.toLowerCase() === 'y');
  }
});
render();
