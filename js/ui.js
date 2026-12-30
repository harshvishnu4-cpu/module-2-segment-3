/* Reusable UI parts: element helper, art, scene fitting, hotspots, matching engine, recording panel. */
(function () {
  'use strict';
  const S3 = (window.S3 = window.S3 || {});
  const REF_W = 1280;
  const REF_H = 720;
  const COMPACT_BELOW = 600; // scene width under which in-scene targets become too small to use

  /* ---------- element helper ---------- */
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    if (props) {
      Object.keys(props).forEach((k) => {
        const v = props[k];
        if (v === undefined || v === null || v === false) return;
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k === 'dataset') Object.assign(el.dataset, v);
        else if (k === 'style') Object.assign(el.style, v);
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, v);
      });
    }
    kids.flat(Infinity).forEach((kid) => {
      if (kid === undefined || kid === null || kid === false) return;
      el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    });
    return el;
  }

  /* ---------- art ---------- */
  const assetErrors = new Set();
  function img(key, opts) {
    opts = opts || {};
    const m = S3.MANIFEST[key];
    const el = new Image();
    el.alt = opts.alt || '';
    el.decoding = 'async';
    el.draggable = false;
    if (opts.class) el.className = opts.class;
    el.dataset.art = key;
    if (!m) {
      assetErrors.add(key);
      el.classList.add('img-missing');
      return el;
    }
    const chain = [m[opts.size || 'md'], m.md, m.src].filter((v, i, a) => v && a.indexOf(v) === i);
    el.addEventListener('error', () => {
      if (chain.length) { el.src = chain.shift(); return; }
      assetErrors.add(key);
      el.classList.add('img-missing');
      if (S3.DEV) console.warn('[S3] asset failed to load:', key);
    });
    el.src = chain.shift();
    return el;
  }
  /* Line icons for controls and labels (24 px grid, drawn in the current text colour). */
  const ICONS = {
    speaker: '<path d="M11 5 6.5 9H3v6h3.5L11 19z" fill="currentColor"/><path d="M15 9.2a4 4 0 0 1 0 5.6M17.8 6.4a8 8 0 0 1 0 11.2"/>',
    book: '<path d="M12 6.5C10 5 7 4.6 3.5 5v13c3.500-.4 6.500 0 8.500 1.500 2-1.500 5-1.900 8.500-1.500V5c-3.500-.4-6.500 0-8.500 1.500zM12 6.500v13"/>',
    basket: '<path d="M3.5 9.5h17l-1.8 9.2a1.6 1.6 0 0 1-1.6 1.3H6.9a1.6 1.6 0 0 1-1.6-1.3zM8 9.5l3-5.500M16 9.5l-3-5.500M9.5 13v3.500M14.500 13v3.500"/>',
    bulb: '<path d="M9 17.5h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.5.4.6 1 .6 1.7v.5h6v-.5c0-.7.1-1.3.6-1.700A6 6 0 0 0 12 3z"/>',
    checklist: '<path d="M10 6h11M10 12h11M10 18h11M3 6l1.5 1.5L7 5M3 12l1.500 1.500L7 11M3 18l1.500 1.500L7 17"/>',
    sign: '<path d="M12 3v2M12 14v7M8.500 21h7M4.500 5h15v9h-15z"/>',
    warning: '<path d="M12 4 21.5 20h-19zM12 10v4.500M12 17.500v.1"/>',
    desk: '<path d="M3 8h18M5 8v12M19 8v12M13 8v7h6M9 8V4h6v4"/>',
    box: '<path d="M3.500 8.500h17V20h-17zM9 8.500V5h6v3.500M3.500 13h17M12 11.500v3"/>',
    star: '<path d="m12 3.500 2.600 5.400 5.900.800-4.300 4.100 1 5.800L12 16.800l-5.200 2.800 1-5.800-4.300-4.100 5.900-.800z"/>'
  };
  function icon(name) {
    const el = h('span', { class: 'ico ico-' + name, 'aria-hidden': 'true' });
    el.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICONS[name] + '</svg>';
    return el;
  }
  const preloaded = new Set();
  function preload(keys, size) {
    (keys || []).forEach((key) => {
      const m = S3.MANIFEST[key];
      if (!m) return;
      const src = m[size || 'md'] || m.md || m.src;
      if (preloaded.has(src)) return;
      preloaded.add(src);
      const i = new Image();
      i.decoding = 'async';
      i.src = src;
    });
  }

  /* ---------- message bar: captions and feedback share one calm line ---------- */
  let captionTimer = null;
  function setMessage(kind, who, text) {
    const bar = document.getElementById('message');
    clearTimeout(captionTimer);
    bar.className = 'message show ' + kind + (kind === 'caption' && text.length > 92 ? ' long' : '');
    bar.replaceChildren();
    if (who) bar.append(h('span', { class: 'who', text: who }));
    bar.append(h('span', { class: 'line', text }));
  }
  function caption(cue, kind) {
    const k = kind || 'caption';
    if (k === 'caption' && !S3.State.data.prefs.captions) return;
    const sp = S3.SPEAKERS[cue.who];
    setMessage(k, sp && cue.who !== 'narrator' ? sp.label : (k === 'caption' ? 'Narrator' : ''), cue.text);
  }
  function captionDone() {
    const bar = document.getElementById('message');
    clearTimeout(captionTimer);
    captionTimer = setTimeout(() => { if (bar.classList.contains('caption')) bar.classList.remove('show'); }, 1600);
  }
  function clearMessage() {
    const bar = document.getElementById('message');
    clearTimeout(captionTimer);
    bar.className = 'message';
    bar.replaceChildren();
  }
  function announce(text) {
    const live = document.getElementById('live');
    live.textContent = '';
    setTimeout(() => { live.textContent = text; }, 40);
  }
  /* kind: 'ok' | 'try' | 'info'. Feedback is shown, announced and (optionally) spoken. */
  function feedback(text, kind, opts) {
    opts = opts || {};
    const who = opts.who || 'narrator';
    const sp = S3.SPEAKERS[who];
    setMessage(kind || 'info', who !== 'narrator' && sp ? sp.label : '', text);
    announce(text);
    if (opts.speak === false) return Promise.resolve(true);
    return S3.Speech.play([{ who, text, cue: opts.cue }], { remember: false, caption: false });
  }

  /* ---------- scene: fit with contain, overlay inside the exact image rectangle ---------- */
  function scene(key, opts) {
    opts = opts || {};
    const m = S3.MANIFEST[key] || { w: 1672, h: 941 };
    const wrap = h('div', { class: 'scene-wrap' });
    const backdrop = h('div', { class: 'scene-backdrop', 'aria-hidden': 'true' });
    const box = h('div', { class: 'scene-box' });
    const image = img(key, { alt: opts.alt || '', class: 'scene-img' });
    const layer = h('div', { class: 'scene-layer' });
    if (S3.MANIFEST[key]) backdrop.style.backgroundImage = `url("${S3.MANIFEST[key].md || S3.MANIFEST[key].src}")`;
    box.append(image, layer);
    wrap.append(backdrop, box);

    const listeners = [];
    let compactCb = null;
    const api = {
      el: wrap, box, layer, image, width: 0, compact: false,
      layout() {
        const cw = wrap.clientWidth;
        const ch = wrap.clientHeight;
        if (!cw || !ch) return;
        const scale = Math.min(cw / m.w, ch / m.h);
        const w = m.w * scale;
        const hh = m.h * scale;
        box.style.width = w + 'px';
        box.style.height = hh + 'px';
        box.style.left = (cw - w) / 2 + 'px';
        box.style.top = (ch - hh) / 2 + 'px';
        box.style.setProperty('--u', w / REF_W + 'px');
        const was = api.compact;
        api.width = w;
        api.compact = w < COMPACT_BELOW;
        listeners.forEach((cb) => cb(api));
        if (compactCb && was !== api.compact && api.ready) compactCb(api.compact);
      },
      mount(parent) {
        parent.append(wrap);
        api.layout();
        api.ready = true;
        return api;
      },
      onLayout(cb) { listeners.push(cb); },
      onCompactChange(cb) { compactCb = cb; },
      /* rect: [x1, y1, x2, y2] on the 1280 x 720 reference */
      place(el, rect) {
        el.style.left = (rect[0] / REF_W) * 100 + '%';
        el.style.top = (rect[1] / REF_H) * 100 + '%';
        el.style.width = ((rect[2] - rect[0]) / REF_W) * 100 + '%';
        el.style.height = ((rect[3] - rect[1]) / REF_H) * 100 + '%';
        layer.append(el);
        return el;
      },
      /* A real button centred on its target, never smaller than a comfortable touch area. */
      hotspot(id, rect, props) {
        const b = h('button', Object.assign({ type: 'button', class: 'hotspot', dataset: { id } }, props || {}));
        b.style.left = ((rect[0] + rect[2]) / 2 / REF_W) * 100 + '%';
        b.style.top = ((rect[1] + rect[3]) / 2 / REF_H) * 100 + '%';
        b.style.width = ((rect[2] - rect[0]) / REF_W) * 100 + '%';
        b.style.height = ((rect[3] - rect[1]) / REF_H) * 100 + '%';
        layer.append(b);
        return b;
      },
      /* Cross-fade to another scene of the same size (later video replacements hook in here too). */
      swap(nextKey, alt) {
        const next = img(nextKey, { alt: alt || '', class: 'scene-img fade-in' });
        box.insertBefore(next, layer);
        if (S3.MANIFEST[nextKey]) backdrop.style.backgroundImage = `url("${S3.MANIFEST[nextKey].md}")`;
        return new Promise((resolve) => {
          const t = setTimeout(() => { image.remove(); next.classList.remove('fade-in'); api.image = next; resolve(); }, 900);
          api._timers.push(t);
        });
      },
      _timers: [],
      destroy() {
        ro.disconnect();
        api._timers.forEach(clearTimeout);
      }
    };
    const ro = new ResizeObserver(() => api.layout());
    ro.observe(wrap);
    return api;
  }

  /* ---------- shuffle once per activity and keep that order ---------- */
  function savedOrder(activity, ids) {
    const st = S3.State.data;
    const have = st.order[activity];
    if (have && have.length === ids.length && ids.every((id) => have.includes(id))) return have.slice();
    const a = ids.slice();
    for (let n = 0; n < 4; n++) {
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      if (a.some((id, i) => id !== ids[i])) break; // avoid presenting the answer order
    }
    st.order[activity] = a;
    S3.State.save();
    return a.slice();
  }

  /* ---------- matching engine ----------
     Pointer drag, tap tile then target, and keyboard (Enter / Space on tile, then on target; Escape cancels).
     config: { tray, tiles: [{ id, node }], order, targets: () => NodeList|Array of [data-target] buttons,
               accepts(tileId, targetId), isPlaced(tileId), onCorrect(tileId, targetId, targetEl), onIncorrect(tileId, targetId) } */
  function match(cfg) {
    const tray = cfg.tray;
    let selected = null;
    let drag = null;
    let suppressClick = false;
    const tileEls = new Map();

    function build() {
      tray.replaceChildren();
      tileEls.clear();
      cfg.order.forEach((id) => {
        if (cfg.isPlaced(id)) return;
        const t = cfg.tiles.find((x) => x.id === id);
        if (!t) return;
        const b = h('button', { type: 'button', class: 'tile', dataset: { tile: id }, 'aria-pressed': 'false' }, t.node());
        b.addEventListener('click', () => {
          if (suppressClick) return;
          select(selected === id ? null : id);
        });
        b.addEventListener('pointerdown', (e) => startPointer(e, id, b));
        tray.append(b);
        tileEls.set(id, b);
      });
      tray.classList.toggle('empty', tileEls.size === 0);
    }

    function select(id) {
      selected = id;
      tileEls.forEach((b, tid) => b.setAttribute('aria-pressed', String(tid === id)));
      targetEls().forEach((t) => t.classList.toggle('armed', !!id && !t.classList.contains('locked')));
      if (cfg.onSelect) cfg.onSelect(id);
    }

    const targetEls = () => Array.from(cfg.targets());

    function attempt(tileId, targetEl) {
      const targetId = targetEl.dataset.target;
      if (targetEl.classList.contains('locked')) return;
      const tileEl = tileEls.get(tileId);
      select(null);
      if (cfg.accepts(tileId, targetId)) {
        const ids = Array.from(tileEls.keys());
        const idx = ids.indexOf(tileId);
        if (tileEl) tileEl.remove();
        tileEls.delete(tileId);
        tray.classList.toggle('empty', tileEls.size === 0);
        targetEl.classList.add('locked');
        targetEl.classList.remove('armed', 'over');
        cfg.onCorrect(tileId, targetId, targetEl);
        const nextId = ids[idx + 1] || ids[idx - 1];
        const nextEl = nextId && tileEls.get(nextId);
        if (nextEl && document.activeElement && (document.activeElement === document.body || document.activeElement === targetEl || !document.contains(document.activeElement))) {
          nextEl.focus({ preventScroll: true });
        }
      } else {
        if (tileEl) {
          tileEl.classList.remove('shake');
          void tileEl.offsetWidth;
          tileEl.classList.add('shake');
          tileEl.focus({ preventScroll: true });
        }
        targetEl.classList.remove('over');
        targetEl.classList.add('nope');
        setTimeout(() => targetEl.classList.remove('nope'), 500);
        cfg.onIncorrect(tileId, targetId, targetEl);
      }
    }

    function onTargetClick(e) {
      const t = e.target.closest('[data-target]');
      if (!t || t.disabled) return;
      if (t.classList.contains('locked')) { if (cfg.onLockedClick) cfg.onLockedClick(t.dataset.target, t); return; }
      if (!selected) { if (cfg.onNoTile) cfg.onNoTile(t); return; }
      attempt(selected, t);
    }

    /* pointer drag */
    function startPointer(e, id, el) {
      if (e.button !== undefined && e.button !== 0) return;
      drag = { id, el, x0: e.clientX, y0: e.clientY, active: false, ghost: null, over: null, pid: e.pointerId };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', cancelDrag);
    }
    function onMove(e) {
      if (!drag || e.pointerId !== drag.pid) return;
      const dx = e.clientX - drag.x0;
      const dy = e.clientY - drag.y0;
      if (!drag.active) {
        if (Math.hypot(dx, dy) < 9) return;
        drag.active = true;
        const r = drag.el.getBoundingClientRect();
        const g = drag.el.cloneNode(true);
        g.classList.add('tile-ghost');
        g.removeAttribute('data-tile');
        g.style.width = r.width + 'px';
        g.style.height = r.height + 'px';
        g.style.left = r.left + 'px';
        g.style.top = r.top + 'px';
        document.body.append(g);
        drag.ghost = g;
        drag.el.classList.add('dragging');
        targetEls().forEach((t) => t.classList.toggle('armed', !t.classList.contains('locked')));
      }
      e.preventDefault();
      drag.ghost.style.transform = `translate(${dx}px, ${dy}px) scale(1.05)`;
      const under = document.elementFromPoint(e.clientX, e.clientY);
      const t = under && under.closest ? under.closest('[data-target]') : null;
      if (t !== drag.over) {
        if (drag.over) drag.over.classList.remove('over');
        drag.over = t && !t.classList.contains('locked') ? t : null;
        if (drag.over) drag.over.classList.add('over');
      }
    }
    function endDrag() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', cancelDrag);
      if (!drag) return null;
      const d = drag;
      drag = null;
      if (d.ghost) d.ghost.remove();
      d.el.classList.remove('dragging');
      if (d.over) d.over.classList.remove('over');
      targetEls().forEach((t) => t.classList.remove('armed'));
      return d;
    }
    function onUp(e) {
      if (!drag || e.pointerId !== drag.pid) return;
      const d = endDrag();
      if (!d || !d.active) return; // a plain tap: the click handler selects
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 60);
      const under = document.elementFromPoint(e.clientX, e.clientY);
      const t = under && under.closest ? under.closest('[data-target]') : null;
      if (t && !t.classList.contains('locked')) attempt(d.id, t);
      else select(null); // dropped outside: tile returns to its place
    }
    function cancelDrag() {
      const d = endDrag();
      if (d && d.active) { suppressClick = true; setTimeout(() => { suppressClick = false; }, 60); }
    }
    function onKey(e) {
      if (e.key !== 'Escape') return;
      if (drag) { cancelDrag(); e.stopPropagation(); }
      if (selected) {
        const el = tileEls.get(selected);
        select(null);
        if (el) el.focus({ preventScroll: true });
        announce('Cancelled.');
      }
    }

    const host = cfg.targetHost || document;
    host.addEventListener('click', onTargetClick);
    document.addEventListener('keydown', onKey);
    build();

    return {
      remaining: () => tileEls.size,
      selected: () => selected,
      rebuild: build,
      destroy() {
        cancelDrag();
        host.removeEventListener('click', onTargetClick);
        document.removeEventListener('keydown', onKey);
      }
    };
  }

  /* ---------- word card: picture, exact name, use, pronunciation ---------- */
  function pronounce(id) {
    const w = S3.WORDS[id];
    const cues = [{ who: 'model', text: w.name, cue: `word:${id}:name` }];
    if (w.use) cues.push({ who: 'model', text: w.use, cue: `word:${id}:use` });
    return S3.Speech.play(cues, { remember: false, caption: false });
  }
  function wordCard(id, opts) {
    opts = opts || {};
    const w = S3.WORDS[id];
    const speak = h('button', { type: 'button', class: 'art-btn', 'aria-label': `Hear ${w.name}`, onclick: () => pronounce(id) }, icon('speaker'));
    return h('div', { class: 'word-card' + (opts.compact ? ' compact' : ''), dataset: { word: id } },
      h('span', { class: 'word-pic' }, img(id, { size: 'sm', alt: '' })),
      h('span', { class: 'word-text' },
        h('strong', { class: 'word-name', text: w.name }),
        w.use ? h('span', { class: 'word-use', text: w.use }) : null),
      speak);
  }

  /* The mic icon exported from Figma (Communication design, node 289:2973), used as supplied. */
  const MIC_ICON = 'assets/ui/mic.svg';
  new Image().src = MIC_ICON;

  /* ---------- speaking: the answer bar with the round mic (Figma node 289:2970) ----------
     Three parts, placed by the screen: `el` is the white bar that sits on the bottom edge of a picture
     (text, timer, the round mic at its right end); `controls` holds Optional / Play / Compare / Skip for the
     button row; `status` holds short notes (microphone problems, the keep-recordings question).
     opts: key (speech status key and clip id), frame (text shown in the bar), listen (cue played before an attempt,
     e.g. pronunciation), model (cue for Compare with model), onSettled(status) when first recorded or skipped. */
  function sayPanel(opts) {
    const st = S3.State.data;
    const bar = h('div', { class: 'ans-bar say' });
    const controls = h('div', { class: 'say-controls' });
    const status = h('div', { class: 'say-status' });
    const find = (sel) => bar.querySelector(sel) || controls.querySelector(sel) || status.querySelector(sel);
    let mode = 'idle';
    let blob = null;
    let note = '';
    let tick = null;
    let seconds = 0;
    let alive = true;
    let busy = false;

    const errorText = {
      denied: 'The microphone is blocked. You can skip the recording.',
      missing: 'No microphone was found. You can skip the recording.',
      unsupported: 'Recording is not available here. You can skip the recording.',
      failed: 'The microphone could not start. Try again or skip the recording.',
      interrupted: 'The recording stopped early. Record again or skip.'
    };
    const clock = () => `00:${String(seconds).padStart(2, '0')}`;

    S3.Clips.get(opts.key).then((b) => { if (alive && b && !blob) { blob = b; draw(); } });

    function settle(result) {
      const first = !st.speech[opts.key];
      if (result === 'recorded' || first) st.speech[opts.key] = result;
      S3.State.save();
      if (opts.onSettled) opts.onSettled(st.speech[opts.key], first);
    }

    async function startRec() {
      if (mode !== 'idle' || busy) return;
      S3.stopBlob();
      S3.Speech.stop();
      mode = 'starting';
      note = '';
      draw();
      try {
        await S3.Recorder.start(() => { stopTimer(); mode = 'idle'; note = errorText.interrupted; draw(); announce(note); });
      } catch (err) {
        if (!alive) return;
        mode = 'idle';
        note = errorText[(err && err.code) || 'failed'] || errorText.failed;
        draw();
        announce(note);
        return;
      }
      if (!alive) { S3.Recorder.cancel(); return; }
      mode = 'recording';
      seconds = 0;
      tick = setInterval(() => {
        seconds += 1;
        const t = bar.querySelector('.say-time');
        if (t) t.textContent = clock();
        if (seconds >= S3.CONFIG.maxRecordingSeconds) stopRec();
      }, 1000);
      draw();
      announce('Recording.');
      const stopBtn = bar.querySelector('.say-stop');
      if (stopBtn) stopBtn.focus({ preventScroll: true });
    }
    function stopTimer() { clearInterval(tick); tick = null; }

    async function stopRec() {
      if (mode !== 'recording') return;
      stopTimer();
      mode = 'saving';
      const b = await S3.Recorder.stop();
      if (!alive) return;
      mode = 'idle';
      if (b && b.size) {
        blob = b;
        await S3.Clips.put(opts.key, b);
        note = '';
        draw();
        announce('Recording saved for this session.');
        settle('recorded');
        if (alive) draw(); // the status is set now, so Optional and Skip leave the row
      } else {
        note = errorText.interrupted;
        draw();
      }
      const again = find('.say-play') || find('.say-rec');
      if (again && alive) again.focus({ preventScroll: true });
    }

    async function playMine() {
      if (!blob || busy || mode !== 'idle') return;
      S3.Speech.stop();
      busy = true; draw();
      await S3.playBlob(blob);
      busy = false; if (alive) draw();
    }
    async function compare() {
      if (!blob || busy || mode !== 'idle' || !opts.model) return;
      S3.Speech.stop();
      busy = true; draw();
      await S3.playBlob(blob);
      if (alive) await S3.Speech.play([opts.model], { remember: false });
      busy = false; if (alive) draw();
    }
    function listen() {
      const cue = st.speech[opts.key] && opts.model ? opts.model : opts.listen;
      if (!cue || mode !== 'idle') return;
      S3.stopBlob();
      S3.Speech.play([cue], { remember: false });
    }
    function skip() {
      if (mode !== 'idle') return;
      settle('skipped');
      draw();
    }
    async function keep(yes) {
      st.prefs.keepClips = yes;
      S3.State.save();
      if (yes) await S3.Clips.persistSession();
      draw();
    }

    function btn(cls, label, handler, extra) {
      return h('button', Object.assign({ type: 'button', class: 'btn ' + cls, onclick: handler }, extra || {}), h('span', { text: label }));
    }

    function draw() {
      if (!alive) return;
      const result = st.speech[opts.key];
      const live = mode === 'recording' || mode === 'saving';
      const frame = typeof opts.frame === 'function' ? opts.frame(result) : (opts.frame || '');
      const canListen = opts.listen || (result && opts.model);
      const micLabel = live ? 'Stop recording' : (blob || result === 'recorded' ? 'Record again' : 'Record');

      /* the bar: Listen · text · timer · mic */
      bar.classList.toggle('on', live);
      const kids = [];
      if (canListen && !live) {
        kids.push(h('button', { type: 'button', class: 'art-btn ans-listen say-listen', 'aria-label': 'Listen', title: 'Listen', onclick: listen, disabled: busy }, icon('speaker')));
      }
      kids.push(h('p', { class: 'ans-text say-frame' + (live ? ' live' : (frame ? '' : ' placeholder')), text: live ? 'Recording…' : (frame || 'Your audio...') }));
      if (live) kids.push(h('span', { class: 'ans-time say-time', text: clock() }));
      kids.push(h('button', {
        type: 'button', class: 'ans-mic ' + (live ? 'say-stop' : 'say-rec'), 'aria-label': micLabel, title: micLabel, 'aria-pressed': String(live),
        onclick: live ? stopRec : startRec, disabled: live ? mode === 'saving' : (busy || mode === 'starting')
      },
        h('span', { class: 'mic-ico', 'aria-hidden': 'true' }, h('img', { src: MIC_ICON, alt: '', draggable: 'false' })),
        h('span', { class: 'mic-wave', 'aria-hidden': 'true' }, Array.from({ length: 9 }, () => h('i'))),
        h('span', { class: 'sr-only', text: micLabel })));
      bar.replaceChildren(...kids);

      /* the button row: Optional · playback · Skip. While recording the row stays in place, switched off,
         so nothing around the bar moves. */
      const row = [];
      const off = busy || live || mode === 'starting';
      if (!result) row.push(h('span', { class: 'opt-tag', text: 'Optional' }));
      if (blob) {
        row.push(btn('ghost say-play', 'Play my recording', playMine, { disabled: off }));
        if (opts.model) row.push(btn('ghost say-compare', 'Compare with model', compare, { disabled: off }));
      }
      if (!result) row.push(btn('quiet say-skip', 'Skip', skip, { 'aria-label': 'Skip recording', disabled: live || mode === 'starting' }));
      const extra = opts.extraControls ? opts.extraControls() : null;
      if (extra) row.push(extra);
      controls.replaceChildren(...row);

      /* short notes */
      const notes = [];
      if (note) notes.push(h('p', { class: 'say-note', role: 'status', text: note }));
      if (blob && st.prefs.keepClips === null && mode === 'idle') {
        notes.push(h('div', { class: 'say-keep' },
          h('span', { text: 'Keep your recordings on this device?' }),
          btn('ghost small', 'Keep', () => keep(true)),
          btn('quiet small', "Don't keep", () => keep(false))));
      } else if (result === 'skipped' && !blob && !note) {
        notes.push(h('p', { class: 'say-note quiet', text: 'Recording skipped.' }));
      }
      status.replaceChildren(...notes);
    }

    draw();
    return {
      el: bar, controls, status,
      /* the bar wrapped for the bottom edge of a picture */
      onPicture(cls) { return h('div', { class: 'ans-wrap' + (cls ? ' ' + cls : '') }, bar); },
      redraw: draw,
      recording: () => mode === 'recording',
      destroy() {
        alive = false;
        stopTimer();
        if (S3.Recorder.isRecording) S3.Recorder.cancel();
        S3.stopBlob();
      }
    };
  }

  S3.UI = { h, img, icon, preload, caption, captionDone, clearMessage, announce, feedback, scene, savedOrder, match, wordCard, pronounce, sayPanel, assetErrors, REF_W, REF_H };
})();
