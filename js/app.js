/* Player shell: state-based navigation, tools, completion handoff, developer panel. */
(function () {
  'use strict';
  const S3 = (window.S3 = window.S3 || {});
  const { h, img, icon } = S3.UI;
  const $ = (id) => document.getElementById(id);

  let current = 'start';
  let cleanups = [];
  let timers = [];
  let renderSeq = 0;
  let nextCfg = null;

  const App = {
    locks: { words: false, notes: false },
    flags: {},

    boot() {
      const st = S3.State.load();
      $('btnBack').addEventListener('click', () => App.back());
      $('btnReplay').addEventListener('click', () => { if (!S3.Recorder.isRecording) { S3.stopBlob(); S3.Speech.replay(); } });
      $('btnMute').addEventListener('click', () => {
        st0().prefs.muted = !st0().prefs.muted;
        if (st0().prefs.muted) S3.Speech.stop();
        S3.State.save();
        paintTools();
      });
      $('btnCaptions').addEventListener('click', () => {
        st0().prefs.captions = !st0().prefs.captions;
        if (!st0().prefs.captions && $('message').classList.contains('caption')) S3.UI.clearMessage();
        S3.State.save();
        paintTools();
      });
      $('btnNotes').addEventListener('click', () => S3.Panels.myNotes());
      $('btnWords').addEventListener('click', () => {
        if (App.locks.words) { S3.UI.feedback('My Words opens after you answer.', 'info', { speak: false }); return; }
        S3.Panels.myWords();
      });
      $('btnMenu').addEventListener('click', () => App.restart());
      const more = $('more');
      document.addEventListener('click', (e) => { if (more.open && (!more.contains(e.target) || e.target.closest('.more-item'))) more.open = false; });
      more.addEventListener('keydown', (e) => { if (e.key === 'Escape') { more.open = false; more.querySelector('summary').focus(); } });
      S3.Dock.start();
      $('btnNext').addEventListener('click', () => {
        if (!nextCfg || $('btnNext').getAttribute('aria-disabled') === 'true') return;
        (nextCfg.onClick || App.advance)();
      });
      window.addEventListener('pagehide', () => { S3.Speech.stop(); S3.Recorder.cancel(); S3.stopBlob(); });
      paintTools();
      new MutationObserver(syncSide).observe($('tray'), { childList: true });
      if (!S3.State.persistent) App.showNotice();
      S3.UI.preload(['SC02', 'SC01', 'N01']);
      if (S3.DEV) Dev.mount();
      render('start', 'nav');
      void st;
    },

    showNotice() {
      const n = $('notice');
      n.hidden = false;
      n.replaceChildren(
        h('span', { text: 'Progress is kept for this session only on this device.' }),
        h('button', { type: 'button', class: 'btn quiet small', text: 'OK', onclick: () => { n.hidden = true; } }));
    },

    /* First user gesture: unlocks audio, then enters or resumes the lesson. */
    begin() {
      const st = st0();
      S3.Speech.unlock();
      const target = st.started && S3.SCREENS[st.screen] && st.screen !== 'start' ? st.screen : '3.1.1';
      st.started = true;
      App.go(target);
    },

    go(id) {
      const st = st0();
      if (!S3.SCREENS[id]) return;
      /* keep the learner on their own branch */
      const q = S3.QUIZ[id];
      if (q && q.branch && st.branch && q.branch !== st.branch) {
        const mine = S3.quizIds(st.branch);
        const theirs = S3.quizIds(q.branch);
        id = mine[theirs.indexOf(id)];
      }
      if (id !== 'start') st.screen = id;
      S3.State.save();
      render(id, 'nav');
    },

    advance() {
      const flow = S3.flow(st0().branch);
      const i = flow.indexOf(current);
      if (i >= 0 && i < flow.length - 1) App.go(flow[i + 1]);
    },

    back() {
      const flow = S3.flow(st0().branch);
      const i = flow.indexOf(current);
      if (i > 1) App.go(flow[i - 1]);
    },

    async restart() {
      if (S3.Recorder.isRecording) S3.Recorder.cancel();
      const yes = await S3.Panels.confirm({
        title: 'Start again?',
        text: 'This clears your progress, notes, words and recordings for this segment only.',
        yes: 'Start again', no: 'Keep my progress'
      });
      if (!yes) return;
      S3.Speech.stop();
      S3.State.reset();
      await S3.Clips.clearAll();
      App.locks = { words: false, notes: false };
      paintTools();
      render('start', 'nav');
    },

    quizTotal() {
      const st = st0();
      const ids = S3.quizIds(st.branch);
      return { correct: ids.filter((id) => st.quiz[id] === S3.QUIZ[id].answer).length, answered: ids.filter((id) => st.quiz[id] !== undefined && st.quiz[id] !== null).length, total: ids.length };
    },

    completionDetail() {
      const st = st0();
      const wordIds = st.words.common.concat(st.branch ? st.words[st.branch] : []);
      return {
        segment: 3,
        branch: st.branch,
        quizTotal: App.quizTotal(),
        correctedNote: st.note.fixed.map((id, i) => S3.WORDS[id || S3.NOTE.lines[i].answer].name),
        wordIds,
        words: wordIds.map((id) => ({
          id, category: S3.SETS.common.includes(id) ? 'common' : st.branch,
          name: S3.WORDS[id].name, use: S3.WORDS[id].use, image: S3.MANIFEST[id].src,
          pronunciation: `word:${id}:name`, speech: st.speech[id] || null
        })),
        collectedIds: st.collected.slice(),
        pendingIds: st.pending.slice(),
        completedAt: st.completedAt
      };
    },

    /* Saves completion once and emits `segmentComplete` once. Voice clips are never included. */
    complete() {
      const st = st0();
      if (!st.complete) {
        st.complete = true;
        st.completedAt = new Date().toISOString();
      }
      if (st.completeEmitted) { S3.State.save(); return; }
      st.completeEmitted = true;
      S3.State.save();
      const detail = App.completionDetail();
      try { window.dispatchEvent(new CustomEvent('segmentComplete', { detail })); } catch (e) { /* ignore */ }
      try { if (window.parent && window.parent !== window) window.parent.postMessage({ type: 'segmentComplete', detail }, '*'); } catch (e) { /* ignore */ }
      try { if (typeof S3.CONFIG.onComplete === 'function') S3.CONFIG.onComplete(detail); } catch (e) { /* ignore */ }
    },

    /* Only a configured destination is used. Nothing is invented. */
    continueToNext() {
      const detail = App.completionDetail();
      if (typeof S3.CONFIG.onContinue === 'function') { S3.CONFIG.onContinue(detail); return; }
      if (S3.CONFIG.segment4Url) window.location.assign(S3.CONFIG.segment4Url);
    },

    current: () => current
  };

  const st0 = () => S3.State.data;

  function paintTools() {
    const p = st0().prefs;
    $('btnMute').setAttribute('aria-pressed', String(!!p.muted));
    $('btnMute').setAttribute('aria-label', p.muted ? 'Turn sound on' : 'Mute sound');
    $('btnMute').title = p.muted ? 'Sound is off' : 'Sound is on';
    $('btnCaptions').title = p.captions ? 'Captions are on' : 'Captions are off';
    $('btnCaptions').setAttribute('aria-pressed', String(!!p.captions));
    $('btnCaptions').setAttribute('aria-label', p.captions ? 'Hide captions' : 'Show captions');
    $('btnWords').classList.toggle('is-locked', App.locks.words);
    $('btnWords').setAttribute('aria-disabled', String(App.locks.words));
  }

  function paintProgress(id) {
    const st = st0();
    const cfg = S3.SCREENS[id];
    const flow = S3.flow(st.branch);
    const idx = flow.indexOf(id);
    const stage = S3.STAGES.find((s) => s.n === cfg.stage);
    $('stageNo').textContent = stage ? stage.id : '';
    $('stageTitle').textContent = stage ? stage.title : '';
    const bar = $('progress');
    bar.replaceChildren();
    /* one dot per part of the current stage: green when done, a dark pill for the part on screen */
    flow.filter((x) => S3.SCREENS[x].stage === cfg.stage).forEach((x) => {
      const at = flow.indexOf(x);
      bar.append(h('i', { class: x === id ? 'now' : (at < idx || st.done[x] ? 'done' : '') }));
    });
    bar.setAttribute('aria-label', stage ? `Stage ${stage.n} of ${S3.STAGES.length}: ${stage.title}` : 'Progress');
    $('btnBack').disabled = idx <= 1;
  }

  /* The activity card (right column) is only shown when a screen puts something in it. */
  function syncSide() {
    $('lay').classList.toggle('no-side', !$('tray').children.length);
  }

  function setNext(opts) {
    const b = $('btnNext');
    nextCfg = opts;
    if (!opts || opts.hidden) { b.hidden = true; return; }
    b.hidden = false;
    b.textContent = opts.label || 'Continue';
    const enabled = opts.enabled === undefined ? !!st0().done[current] : !!opts.enabled;
    b.setAttribute('aria-disabled', String(!enabled));
    b.classList.toggle('is-disabled', !enabled);
  }

  function artFor(id) {
    const cfg = S3.SCREENS[id];
    if (!cfg) return [];
    const keys = [cfg.art, cfg.reveal, cfg.note, cfg.outcome];
    if (S3.QUIZ[id]) keys.push(S3.QUIZ[id].art);
    if (cfg.type === 'compareNotes') keys.push('N01', 'N02');
    if (cfg.type === 'choose') keys.push('CH-O', 'CH-W');
    if (cfg.type === 'labelSay') keys.push(st0().branch === 'workshop' ? 'SC07' : 'SC06');
    if (cfg.type === 'reading' || cfg.type === 'pairs') keys.push(...S3.SETS.pairs);
    return keys.filter(Boolean);
  }

  function render(id, reason) {
    const st = st0();
    const cfg = S3.SCREENS[id];
    const seq = ++renderSeq;
    /* leave the previous screen cleanly: audio, timers, drags, recorder */
    S3.Speech.stop();
    S3.stopBlob();
    if (S3.Recorder.isRecording) S3.Recorder.cancel();
    cleanups.splice(0).forEach((fn) => { try { fn(); } catch (e) { /* ignore */ } });
    timers.splice(0).forEach(clearTimeout);
    document.querySelectorAll('.tile-ghost').forEach((g) => g.remove());

    const keepFocus = reason === 'rerender' ? document.activeElement : null;
    const keepFocusKey = keepFocus && keepFocus.dataset ? (keepFocus.dataset.id || keepFocus.dataset.target || keepFocus.dataset.tile) : null;

    current = id;
    App.locks = { words: false, notes: false };
    const app = $('app');
    app.dataset.screen = id;
    app.dataset.type = cfg.type;
    const stage = $('stage');
    const tray = $('tray');
    stage.replaceChildren();
    tray.replaceChildren();
    stage.className = 'stage' + (reason === 'nav' ? ' enter' : '');
    if (reason === 'nav') S3.UI.clearMessage();
    $('counter').hidden = true;
    $('instruction').textContent = '';
    $('instr').hidden = true;
    $('instr').classList.remove('speaking');
    $('statusSlot').replaceChildren();
    $('rowRight').replaceChildren();
    tray.className = 'tray';
    setNext(null);
    if (reason === 'nav') S3.Speech.setReplay(null);
    paintProgress(id);

    const ctx = {
      id, cfg, st, stage, tray, reason,
      revisit: !!st.done[id],
      focusFirst: null,
      alive: () => seq === renderSeq,
      status: $('statusSlot'), rowRight: $('rowRight'),
      instruction(text) {
        const el = $('instruction');
        el.textContent = text || '';
        el.classList.toggle('long', (text || '').length > 62);
        $('instr').hidden = !text;
      },
      counter(text) { const c = $('counter'); c.hidden = !text; c.textContent = text || ''; },
      next: setNext,
      save: () => S3.State.save(),
      done() {
        st.done[id] = true;
        S3.State.save();
        paintProgress(id);
        if (!nextCfg || nextCfg.hidden) { if (!nextCfg) setNext({ label: cfg.next || 'Continue', enabled: true }); return; }
        setNext(Object.assign({}, nextCfg, { enabled: true }));
      },
      say: (cues, opts) => S3.Speech.play(cues, opts),
      /* Narration on entering a screen. Registered for Replay even when it does not auto-play. */
      intro(cues, opts) {
        opts = opts || {};
        const list = (cues || []).filter(Boolean);
        if (!list.length) return Promise.resolve(false);
        S3.Speech.setReplay(list);
        if (opts.force || (reason === 'nav' && opts.auto !== false)) {
          /* the instruction card is lit while the narration plays */
          const card = $('instr');
          card.classList.add('speaking');
          return S3.Speech.play(list).then((ok) => { if (seq === renderSeq) card.classList.remove('speaking'); return ok; });
        }
        return Promise.resolve(false);
      },
      feedback: (text, kind, opts) => S3.UI.feedback(text, kind, opts),
      go: (to) => App.go(to),
      advance: () => App.advance(),
      rerender: () => render(id, 'rerender'),
      cleanup: (fn) => cleanups.push(fn),
      timer(fn, ms) { const t = setTimeout(() => { if (seq === renderSeq) fn(); }, ms); timers.push(t); return t; },
      lock(l) { Object.assign(App.locks, l); paintTools(); }
    };

    try {
      S3.Renderers[cfg.type](ctx);
    } catch (err) {
      console.error('[S3] screen failed to render:', id, err);
      stage.replaceChildren(h('div', { class: 'board' }, h('p', { class: 'tray-note', text: 'This screen could not be shown. You can continue.' })));
      setNext({ label: 'Continue', enabled: true });
    }
    paintTools();
    app.dataset.stage = stage.querySelector('.scene-wrap') ? 'scene' : 'board';
    syncSide();

    if (reason === 'nav') {
      const target = ctx.focusFirst || $('instruction');
      requestAnimationFrame(() => { if (seq === renderSeq && !S3.Panels.isOpen()) target.focus({ preventScroll: true }); });
      window.scrollTo(0, 0);
    } else if (keepFocusKey) {
      const again = document.querySelector(`#app [data-id="${keepFocusKey}"], #app [data-target="${keepFocusKey}"], #app [data-tile="${keepFocusKey}"]`);
      if (again && typeof again.focus === 'function') again.focus({ preventScroll: true });
    }

    /* preload the next essential art */
    const flow = S3.flow(st.branch);
    const i = flow.indexOf(id);
    S3.UI.preload(artFor(flow[i + 1] || ''));
    if (id === '3.2.1') S3.UI.preload(['SC06', 'SC07']);
    if (S3.DEV) Dev.sync();
  }

  /* ---------- developer panel (only with ?dev=1) ---------- */
  const Dev = {
    el: null,
    /* Builds the state a learner would have on arriving at `target`. */
    seed(target, branch) {
      const prefs = st0().prefs;
      const st = S3.State.fresh();
      st.prefs = prefs;
      st.started = true;
      const cfgT = S3.SCREENS[target] || {};
      const qb = S3.QUIZ[target] && S3.QUIZ[target].branch;
      const b = cfgT.branch || qb || branch || 'office';
      const flow = S3.flow(b);
      const stop = flow.indexOf(target);
      const W = S3.SETS;
      const fill = {
        '3.1.3': () => { st.basket = ['C01', 'C03']; st.secured = ['C01', 'C03']; st.checks = 1; st.review = { items: [{ id: 'C01', kind: 'confirm' }, { id: 'C03', kind: 'confirm' }], index: 2, empty: false }; },
        '3.1.5': () => { st.stickyFound = true; st.collected = ['C01', 'C03']; st.pending = ['C05', 'C07']; },
        '3.1.6': () => { st.note.fixed = S3.NOTE.lines.map((l) => l.answer); },
        '3.1.7': () => { st.note.saved = true; },
        '3.1.8': () => { st.explored.practice = W.common.slice(); st.matches.practice = W.common.slice(); st.words.common = W.common.slice(); st.phase['3.1.8'] = 'done'; },
        '3.2.1': () => { st.branch = b; st.branchLocked = true; },
        '3.2.2': () => { st.explored.office = W.office.slice(); },
        '3.2.3': () => { st.explored.workshop = W.workshop.slice(); },
        '3.2.4': () => { st.matches.branch = W[b].slice(); W[b].forEach((id) => { st.speech[id] = 'skipped'; }); st.words[b] = W[b].slice(); },
        '3.3.2': () => { st.matches.pairs = W.pairs.slice(); },
        '3.3.3': () => { st.mcq = { tried: [1], correct: true }; },
        '3.3.4': () => { st.speech.describe = 'skipped'; },
        '3.4.2': () => { st.handover.r1 = true; st.speech.r1 = 'skipped'; },
        '3.4.3': () => { st.handover.r2 = true; st.speech.r2 = 'skipped'; }
      };
      flow.slice(1, stop < 0 ? 1 : stop).forEach((id) => {
        if (fill[id]) fill[id]();
        if (S3.QUIZ[id]) st.quiz[id] = S3.QUIZ[id].answer;
        st.done[id] = true;
      });
      st.screen = target;
      S3.State.data = st;
      S3.State.save();
      return st;
    },
    jump(target, branch) {
      Dev.seed(target, branch);
      App.locks = { words: false, notes: false };
      render(target, 'nav');
    },
    async checkAssets() {
      const keys = Object.keys(S3.MANIFEST);
      const results = await Promise.all(keys.map((k) => new Promise((resolve) => {
        const i = new Image();
        i.onload = () => resolve({ key: k, ok: i.naturalWidth === S3.MANIFEST[k].w && i.naturalHeight === S3.MANIFEST[k].h });
        i.onerror = () => resolve({ key: k, ok: false });
        i.src = S3.MANIFEST[k].src;
      })));
      return { total: keys.length, ok: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).map((r) => r.key) };
    },
    mount() {
      const sel = h('select', { 'aria-label': 'Screen' }, S3.NUMBERED.map((id) => h('option', { value: id, text: `${id} · ${S3.SCREENS[id].title}` })));
      const br = h('select', { 'aria-label': 'Branch' }, h('option', { value: 'office', text: 'Office' }), h('option', { value: 'workshop', text: 'Workshop' }));
      const out = h('output', { class: 'dev-out' });
      this.sel = sel;
      this.el = h('details', { class: 'dev', 'aria-label': 'Developer panel' },
        h('summary', { text: 'DEV' }), sel, br,
        h('button', { type: 'button', text: 'Jump', onclick: () => Dev.jump(sel.value, br.value) }),
        h('label', null, h('input', { type: 'checkbox', onchange: (e) => document.body.classList.toggle('dev-outline', e.target.checked) }), ' Outlines'),
        h('button', { type: 'button', text: 'Check assets', onclick: async () => { out.textContent = '…'; const r = await Dev.checkAssets(); out.textContent = `${r.ok}/${r.total} decode` + (r.failed.length ? ' · failed: ' + r.failed.join(', ') : ''); } }),
        h('button', { type: 'button', text: 'Reset', onclick: () => { S3.State.reset(); S3.Clips.clearAll(); render('start', 'nav'); } }),
        out);
      document.body.append(this.el);
    },
    sync() { if (this.sel && S3.NUMBERED.includes(current)) this.sel.value = current; }
  };

  S3.App = App;
  S3.Dev = Dev;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => App.boot());
  else App.boot();
})();
