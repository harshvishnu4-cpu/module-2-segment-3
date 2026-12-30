/* Screen renderers, one per screen type in S3.SCREENS.
   Each renderer rebuilds its view from the saved state, so reload, Back and replay restore exact progress. */
(function () {
  'use strict';
  const S3 = (window.S3 = window.S3 || {});
  const { h, img, icon } = S3.UI;
  const W = S3.WORDS;
  const R = {};

  /* ---------- shared pieces ---------- */
  const uniqPush = (arr, id) => { if (!arr.includes(id)) { arr.push(id); return true; } return false; };
  const noteLine = (i) => S3.NOTE.lines[i];

  /* In-scene hotspots for a set of objects, plus a card shelf in the tray when the scene is too small
     for comfortable targets. opts: label(id), onPick(id), target (bool), slots { labelY, labelW, labelH } */
  function objectTargets(ctx, sc, ids, boxes, opts) {
    const els = {};
    ids.forEach((id) => {
      const hot = sc.hotspot(id, boxes[id], { 'aria-label': opts.label(id) });
      els[id] = { hot, slots: [], all: [hot] };
      if (opts.target) hot.dataset.target = id;
      if (sc.compact) {
        hot.tabIndex = -1;
        hot.setAttribute('aria-hidden', 'true');
        hot.classList.add('inert');
      } else if (opts.onPick) {
        hot.addEventListener('click', () => opts.onPick(id, hot));
      }
      if (opts.slots && !sc.compact) {
        const cx = (boxes[id][0] + boxes[id][2]) / 2;
        const y = opts.slots.labelY[id];
        const slot = h('div', { class: 'slot-label', dataset: opts.target ? { target: id } : {} });
        slot.style.setProperty('--lw', opts.slots.labelW);
        const anchor = h('div', { class: 'slot-anchor' }, slot);
        anchor.style.left = (cx / S3.UI.REF_W) * 100 + '%';
        anchor.style.top = (y / S3.UI.REF_H) * 100 + '%';
        anchor.style.height = (opts.slots.labelH / S3.UI.REF_H) * 100 + '%';
        sc.layer.append(anchor);
        els[id].slots.push(slot);
        els[id].all.push(slot);
      }
    });
    let grid = null;
    if (sc.compact) {
      grid = h('div', { class: 'card-grid n' + ids.length });
      ctx.tray.classList.add('compact');
      ids.forEach((id) => {
        const slot = opts.slots ? h('span', { class: 'slot-label in-card' }) : null;
        const b = h('button', { type: 'button', class: 'pick-card', 'aria-label': opts.label(id), dataset: Object.assign({ id }, opts.target ? { target: id } : {}) },
          h('span', { class: 'pick-pic' }, img(id, { size: 'sm', alt: '' })), slot);
        if (opts.onPick && !opts.target) b.addEventListener('click', () => opts.onPick(id, b));
        if (slot) els[id].slots.push(slot);
        els[id].card = b;
        els[id].all.push(b);
        grid.append(b);
      });
    }
    return {
      els, grid,
      each(fn) { ids.forEach((id) => fn(id, els[id])); },
      mark(id, cls, on) { els[id].all.forEach((el) => el.classList.toggle(cls, on !== false)); },
      setLabel(id, text) { els[id].slots.forEach((s) => { s.textContent = text; s.classList.toggle('filled', !!text); }); },
      setAria(id, text) { els[id].hot.setAttribute('aria-label', text); if (els[id].card) els[id].card.setAttribute('aria-label', text); },
      setPressed(id, on) { els[id].hot.setAttribute('aria-pressed', String(on)); if (els[id].card) els[id].card.setAttribute('aria-pressed', String(on)); }
    };
  }

  function wordsHelpButton(text) {
    return h('button', { type: 'button', class: 'btn ghost small help-words', onclick: () => S3.Panels.myWords() },
      icon('book'), h('span', { text: text || 'Open My Words' }));
  }

  function basketView(ctx, opts) {
    const st = ctx.st;
    opts = opts || {};
    const slots = [];
    for (let i = 0; i < 4; i++) {
      const id = st.basket[i];
      if (id) {
        const kept = st.secured.includes(id);
        const removable = opts.onRemove && !kept;
        slots.push(h(removable ? 'button' : 'span', Object.assign({ class: 'basket-slot filled' + (kept ? ' kept' : '') },
          removable ? { type: 'button', 'aria-label': `Remove from basket: ${W[id].desc}`, onclick: () => opts.onRemove(id) } : { role: 'img', 'aria-label': kept ? `Kept in basket: ${W[id].name}` : W[id].desc }),
          img(id, { size: 'sm', alt: '' }), removable ? h('span', { class: 'slot-x', 'aria-hidden': 'true', text: '×' }) : null));
      } else if (opts.pending && st.pending[i - st.basket.length]) {
        const pid = st.pending[i - st.basket.length];
        slots.push(h('span', { class: 'basket-slot pending', role: 'img', 'aria-label': `${W[pid].name}: to collect from front desk` },
          img(pid, { size: 'sm', alt: '' }), h('span', { class: 'slot-tag', text: 'Front desk' })));
      } else {
        slots.push(h('span', { class: 'basket-slot', 'aria-hidden': 'true' }));
      }
    }
    return h('div', { class: 'basket' },
      h('div', { class: 'basket-head' },
        h('span', { class: 'basket-art' }, icon('basket')),
        h('p', { class: 'basket-count', text: `Basket: ${st.basket.length} of 4` })),
      h('div', { class: 'basket-slots' }, slots));
  }

  function noteButton(big) {
    return h('button', {
      type: 'button', class: 'note-btn' + (big ? ' big' : ''), 'aria-label': 'Read the note. Opens the note larger.',
      onclick: () => S3.Panels.open({
        title: 'The note', cls: 'note-view', stopSpeechOnClose: false,
        render(body) { body.append(img('N01', { alt: S3.Panels.NOTE_ALT.N01, class: 'note-big' })); }
      })
    }, img('N01', { size: big ? 'md' : 'sm', alt: '' }), h('span', { text: 'Note' }));
  }

  /* A quiet placeholder where the word card appears, so the activity card is never an empty box. */
  function cardBlank() {
    return [h('div', { class: 'card-blank', 'aria-hidden': 'true' }), h('div', { class: 'card-lines', 'aria-hidden': 'true' }, h('i'), h('i'))];
  }

  /* ---------- start ---------- */
  R.start = function (ctx) {
    const st = ctx.st;
    const resume = st.started;
    const flow = S3.flow(st.branch);
    const at = resume && S3.SCREENS[st.screen] ? S3.SCREENS[st.screen].stage : 1;
    const parts = (n) => flow.filter((id) => S3.SCREENS[id].stage === n);
    const now = S3.STAGES.find((x) => x.n === at) || S3.STAGES[0];
    const begin = h('button', { type: 'button', class: 'btn primary big', onclick: () => S3.App.begin() },
      h('span', { class: 'play', 'aria-hidden': 'true' }), h('span', { text: resume ? 'Continue' : 'Begin' }));
    const steps = S3.STAGES.map((x) => {
      const done = resume && parts(x.n).every((id) => st.done[id]);
      const state = x.n === at && !(done && st.complete) ? 'now' : (done || x.n < at ? 'done' : '');
      return h('li', { class: 'rm-step ' + state, 'aria-current': state === 'now' ? 'step' : null },
        h('span', { class: 'rm-no', text: String(x.n) }),
        h('span', { class: 'rm-node', 'aria-hidden': 'true' }),
        h('div', { class: 'rm-text' },
          h('p', { class: 'rm-name', text: x.title }),
          h('p', { class: 'rm-meta' }, x.timing, state === 'now' ? [' · ', h('b', { text: resume ? 'Continue here' : 'Up next' })] : (state === 'done' ? ' · Done' : ''))));
    });
    ctx.stage.append(h('div', { class: 'home' },
      h('nav', { class: 'roadmap', 'aria-label': 'Stages of Segment 3' },
        h('p', { class: 'crumb-seg', text: 'Segment 3' }),
        h('h1', { class: 'map-title', text: 'The Store Cupboard' }),
        h('ol', { class: 'rm-steps' }, steps)),
      h('section', { class: 'overview start-card' },
        h('h2', { class: 'ov-title start-title' + (now.title.length > 22 ? ' long' : (now.title.length > 12 ? ' mid' : '')), text: now.title }),
        h('p', { class: 'start-sub', text: resume ? 'Your progress is saved. Carry on where you stopped.' : 'Day 1 · Monday, around 10 AM' }),
        h('div', { class: 'ov-row' },
          h('div', { class: 'ov-tiles' },
            h('div', { class: 'ov-tile' }, h('b', { text: String(parts(now.n).length) }), h('span', { text: 'parts' })),
            h('div', { class: 'ov-tile' }, h('b', { text: now.timing }), h('span', { text: 'time' }))),
          h('div', { class: 'ov-art' }, img('SC02', { alt: '' }))),
        h('div', { class: 'start-row' }, begin,
          resume ? h('button', { type: 'button', class: 'btn quiet', text: 'Start again', onclick: () => S3.App.restart() }) : null),
        h('p', { class: 'start-hint', text: 'Sound is on. Captions are shown.' }))));
    ctx.focusFirst = begin;
  };

  /* ---------- 3.1.1 video beat (still scene, timed subtitles, note reveal) ---------- */
  R.video = function (ctx) {
    const cfg = ctx.cfg;
    const sc = S3.UI.scene(cfg.art, { alt: 'The person in charge sits at the desk and holds out a folded yellow note.' });
    sc.mount(ctx.stage);
    ctx.cleanup(() => sc.destroy());
    ctx.instruction(cfg.display);
    const videoSrc = S3.CONFIG.media.video[ctx.id];
    if (videoSrc) {
      const v = h('video', { class: 'scene-video', src: videoSrc, playsinline: true, preload: 'auto' });
      v.addEventListener('error', () => v.remove());
      sc.box.insertBefore(v, sc.layer);
      v.play().catch(() => v.remove());
      ctx.cleanup(() => { try { v.pause(); } catch (e) { /* ignore */ } });
    } else {
      sc.image.classList.add('kenburns');
      sc.image.style.transformOrigin = `${cfg.focus[0] * 100}% ${cfg.focus[1] * 100}%`;
    }
    const reveal = () => {
      if (sc.layer.querySelector('.note-reveal')) return;
      sc.layer.append(h('div', { class: 'note-reveal' }, img(cfg.reveal, { alt: S3.Panels.NOTE_ALT.N01 })));
    };
    ctx.done();
    ctx.next({ label: cfg.next });
    if (ctx.revisit) { reveal(); ctx.intro(cfg.narration, { auto: false }); return; }
    ctx.intro(cfg.narration).then((ok) => { if (ctx.alive()) reveal(); });
  };

  /* ---------- 3.1.2 read the note ---------- */
  R.readNote = function (ctx) {
    const cfg = ctx.cfg;
    const sc = S3.UI.scene(cfg.art, { alt: 'Outside the store-room door.' });
    sc.mount(ctx.stage);
    ctx.cleanup(() => sc.destroy());
    sc.layer.append(h('div', { class: 'note-reveal still' }, img(cfg.note, { alt: S3.Panels.NOTE_ALT.N01 })));
    ctx.instruction(cfg.display);
    ctx.done();
    ctx.next({ label: cfg.next });
    ctx.intro(cfg.narration);
  };

  /* ---------- 3.1.3 find the things ---------- */
  R.cupboard = function (ctx) {
    const cfg = ctx.cfg;
    const st = ctx.st;
    const hs = S3.HOTSPOTS.SC03;
    const ids = S3.SETS.storyShelf;
    const sc = S3.UI.scene(cfg.art, { alt: 'A store cupboard with three shelves of things. Two spaces on the middle shelf are empty.' });
    sc.mount(ctx.stage);
    sc.onCompactChange(() => ctx.rerender());
    ctx.cleanup(() => sc.destroy());
    const complete = S3.NOTE.available.every((id) => st.secured.includes(id));
    ctx.instruction(cfg.display);

    const toggle = (id) => {
      if (complete) return;
      if (st.secured.includes(id)) return;
      const i = st.basket.indexOf(id);
      if (i >= 0) st.basket.splice(i, 1);
      else if (st.basket.length >= 4) { ctx.feedback(S3.BASKET_RULES.full, 'info', { speak: false }); return; }
      else st.basket.push(id);
      ctx.save();
      S3.UI.clearMessage();
      paint();
      S3.UI.announce(`Basket: ${st.basket.length} of 4`);
    };

    const tg = objectTargets(ctx, sc, ids, hs.boxes, { label: (id) => W[id].desc, onPick: toggle });
    const basketHost = h('div', { class: 'basket-host' });
    ctx.tray.append(noteButton(true));
    if (tg.grid) ctx.tray.append(tg.grid);
    ctx.tray.append(basketHost);

    function paint() {
      tg.each((id) => {
        const on = st.basket.includes(id);
        tg.mark(id, 'taken', on);
        tg.setPressed(id, on);
        if (complete || st.secured.includes(id)) tg.els[id].all.forEach((el) => { if (el.tagName === 'BUTTON') el.disabled = true; });
      });
      basketHost.replaceChildren(basketView(ctx, { onRemove: complete ? null : toggle }));
    }
    paint();

    ctx.next({
      label: complete ? 'Continue' : cfg.action, enabled: true,
      onClick() {
        if (complete) { ctx.go('3.1.4'); return; }
        const fresh = st.basket.filter((id) => !st.secured.includes(id));
        const outcomes = fresh.map((id) => {
          if (S3.BASKET_RULES.confirm[id]) return { id, kind: 'confirm' };
          if (S3.BASKET_RULES.compare[id]) return { id, kind: 'compare', need: S3.BASKET_RULES.compare[id].need };
          return { id, kind: 'other' };
        });
        outcomes.forEach((o) => { if (o.kind === 'confirm') uniqPush(st.secured, o.id); });
        /* Correct things stay in the basket; the rest go back to the cupboard. Nothing is awarded silently. */
        const wasEmpty = st.basket.length === 0;
        st.basket = st.basket.filter((id) => st.secured.includes(id));
        st.review = { items: outcomes, index: 0, empty: wasEmpty };
        st.checks += 1;
        ctx.save();
        ctx.go('3.1.4');
      }
    });
    ctx.intro(cfg.narration);
  };

  /* ---------- 3.1.4 check the basket ---------- */
  R.checkBasket = function (ctx) {
    const cfg = ctx.cfg;
    const st = ctx.st;
    const sc = S3.UI.scene(cfg.art, { alt: 'The person in charge looks at the things in the basket.' });
    sc.mount(ctx.stage);
    ctx.cleanup(() => sc.destroy());
    const both = () => S3.NOTE.available.every((id) => st.secured.includes(id));
    if (!st.review) st.review = { items: [], index: 0, empty: st.basket.length === 0 };
    const review = st.review;

    const card = (id, tag, cls) => h('figure', { class: 'cmp-card ' + (cls || '') },
      h('span', { class: 'cmp-pic' }, img(id, { size: 'sm', alt: '' })),
      h('figcaption', null, tag ? h('span', { class: 'cmp-tag', text: tag }) : null, h('strong', { text: W[id].name })));

    const outstandingRequest = () => {
      const line = S3.NOTE.lines.find((l) => S3.NOTE.available.includes(l.answer) && !st.secured.includes(l.answer)) ||
        S3.NOTE.lines.find((l) => S3.NOTE.pending.includes(l.answer));
      return line.vague;
    };

    function show() {
      ctx.tray.replaceChildren();
      const i = review.index;
      const o = review.items[i];
      if (o) {
        let line; let kind = 'try';
        if (o.kind === 'confirm') {
          line = S3.BASKET_RULES.confirm[o.id]; kind = 'ok';
          ctx.instruction(cfg.title);
          ctx.tray.append(h('div', { class: 'compare' }, card(o.id, 'In the basket', 'ok')));
        } else if (o.kind === 'compare') {
          line = S3.BASKET_RULES.compare[o.id].say;
          ctx.instruction(cfg.display);
          ctx.tray.append(h('div', { class: 'compare' }, card(o.id, 'You chose', 'no'),
            h('span', { class: 'cmp-vs', 'aria-hidden': 'true', text: '≠' }), card(o.need, 'We need', 'need')));
        } else {
          line = S3.BASKET_RULES.other(W[o.id], outstandingRequest());
          ctx.instruction(cfg.title);
          ctx.tray.append(h('div', { class: 'compare' }, card(o.id, 'You chose', 'no')));
        }
        ctx.counter(`${i + 1} of ${review.items.length}`);
        const cue = { who: 'pic', text: line, cue: `3.1.4:${o.id}` };
        S3.Speech.setReplay([cue]);
        ctx.feedback(line, kind, { who: 'pic', cue: cue.cue });
        ctx.next({ label: 'Next', enabled: true, onClick() { review.index += 1; ctx.save(); show(); } });
        return;
      }
      /* summary */
      ctx.counter(null);
      ctx.instruction(cfg.title);
      ctx.tray.append(basketView(ctx));
      if (both()) {
        ctx.done();
        S3.UI.clearMessage();
        ctx.next({ label: 'Continue' });
        return;
      }
      const line = review.empty ? S3.BASKET_RULES.empty
        : st.secured.length === 1 ? S3.BASKET_RULES.returnOne : S3.BASKET_RULES.returnBoth;
      const cue = { who: 'pic', text: line, cue: '3.1.4:return' };
      S3.Speech.setReplay([cue]);
      ctx.feedback(line, 'info', { who: 'pic', cue: cue.cue });
      ctx.next({ label: 'Back to the cupboard', enabled: true, onClick() { ctx.go('3.1.3'); } });
    }
    show();
  };

  /* ---------- 3.1.5 the missing things ---------- */
  R.missing = function (ctx) {
    const cfg = ctx.cfg;
    const st = ctx.st;
    const hs = S3.HOTSPOTS.SC03;
    const sc = S3.UI.scene(cfg.art, { alt: 'The store cupboard. Two spaces on the middle shelf are empty. A small yellow sticky note hangs on the shelf.' });
    sc.mount(ctx.stage);
    ctx.cleanup(() => sc.destroy());
    S3.NOTE.available.forEach((id) => {
      const v = h('span', { class: 'hotspot taken static', 'aria-hidden': 'true' });
      const r = hs.boxes[id];
      v.style.left = ((r[0] + r[2]) / 2 / S3.UI.REF_W) * 100 + '%';
      v.style.top = ((r[1] + r[3]) / 2 / S3.UI.REF_H) * 100 + '%';
      v.style.width = ((r[2] - r[0]) / S3.UI.REF_W) * 100 + '%';
      v.style.height = ((r[3] - r[1]) / S3.UI.REF_H) * 100 + '%';
      sc.layer.append(v);
    });
    Object.keys(hs.gaps).forEach((id) => sc.place(h('span', { class: 'gap-ring', 'aria-hidden': 'true' }), hs.gaps[id]));
    const sticky = sc.hotspot('sticky', hs.sticky, { 'aria-label': 'Sticky note on the middle shelf', class: 'hotspot sticky' });
    const basketHost = h('div', { class: 'basket-host' });
    ctx.tray.append(noteButton(true), basketHost);
    let open = null;

    function showNote() {
      if (open) return;
      open = h('button', { type: 'button', class: 'note-reveal sticky-open', 'aria-label': 'Close the sticky note', onclick: () => { open.remove(); open = null; sticky.focus({ preventScroll: true }); } },
        img(cfg.note, { alt: S3.Panels.NOTE_ALT.N03 }));
      sc.layer.append(open);
    }
    function paint() {
      basketHost.replaceChildren(basketView(ctx, { pending: true }));
      sticky.classList.toggle('pulse', !st.stickyFound);
      ctx.instruction(st.stickyFound ? cfg.displayAfter : cfg.display);
    }
    sticky.addEventListener('click', () => {
      const first = !st.stickyFound;
      if (first) {
        st.stickyFound = true;
        st.collected = S3.NOTE.available.slice();
        st.pending = S3.NOTE.pending.slice();
        ctx.done();
      }
      showNote();
      paint();
      if (first) ctx.feedback(cfg.feedback, 'ok', { cue: '3.1.5:fb' });
    });
    paint();
    if (st.stickyFound) { showNote(); ctx.intro(cfg.narration, { auto: false }); } else ctx.intro(cfg.narration);
  };

  /* ---------- 3.1.6 fix the note ---------- */
  R.fixNote = function (ctx) {
    const cfg = ctx.cfg;
    const st = ctx.st;
    ctx.instruction(cfg.display);
    if (!st.done[ctx.id]) ctx.lock({ notes: true });
    const list = h('ol', { class: 'paper-lines' });
    const paper = h('div', { class: 'paper-note' }, h('p', { class: 'paper-head', text: S3.NOTE.heading }), list);
    ctx.stage.append(h('div', { class: 'board' }, paper));

    function drawLines() {
      list.replaceChildren(...S3.NOTE.lines.map((line, i) => {
        const fixed = st.note.fixed[i];
        if (fixed) {
          return h('li', { class: 'fixed' }, h('span', { class: 'exact', text: W[fixed].name }),
            h('span', { class: 'tick', 'aria-hidden': 'true', text: '✓' }),
            h('span', { class: 'sr-only', text: ` (replaces: ${line.vague})` }));
        }
        return h('li', null,
          h('span', { class: 'vague', text: line.vague }),
          h('span', { class: 'arrow', 'aria-hidden': 'true', text: '→' }),
          h('button', { type: 'button', class: 'slot', dataset: { target: String(i) }, 'aria-label': `Line ${i + 1}: ${line.vague}. Place the exact name here.` },
            h('span', { 'aria-hidden': 'true', text: '_____' })));
      }));
    }
    drawLines();

    let hint = false;
    const tilesHost = h('div', { class: 'tiles' });
    const hintBtn = h('button', { type: 'button', class: 'btn ghost hint', 'aria-pressed': 'false', onclick: () => {
      hint = !hint;
      hintBtn.setAttribute('aria-pressed', String(hint));
      tilesHost.classList.toggle('with-pics', hint);
    } }, icon('bulb'), h('span', { text: 'Hint' }));
    const allFixed = () => st.note.fixed.every(Boolean);
    if (!allFixed()) ctx.tray.append(hintBtn, tilesHost);
    else ctx.tray.append(h('p', { class: 'tray-note', text: 'All four lines use exact names.' }));

    const order = S3.UI.savedOrder('note', S3.NOTE.tiles);
    const m = S3.UI.match({
      tray: tilesHost,
      order,
      tiles: S3.NOTE.tiles.map((id) => ({ id, node: () => [h('span', { class: 'tile-pic' }, img(id, { size: 'sm', alt: '' })), h('span', { text: W[id].name })] })),
      targets: () => list.querySelectorAll('[data-target]'),
      isPlaced: (id) => allFixed() || st.note.fixed.includes(id),
      accepts: (tileId, target) => noteLine(Number(target)).answer === tileId,
      onCorrect(tileId, target) {
        st.note.fixed[Number(target)] = tileId;
        ctx.save();
        drawLines();
        ctx.feedback(cfg.feedback.correct, 'ok', { cue: '3.1.6:ok' });
        if (allFixed()) {
          ctx.lock({ notes: false });
          ctx.done();
          ctx.tray.replaceChildren(h('p', { class: 'tray-note', text: 'All four lines use exact names.' }));
        }
      },
      onIncorrect() { ctx.feedback(cfg.feedback.incorrect, 'try', { cue: '3.1.6:try' }); },
      onNoTile() { ctx.feedback('Choose a name first.', 'info', { speak: false }); }
    });
    ctx.cleanup(() => m.destroy());
    ctx.intro(cfg.narration);
  };

  /* ---------- 3.1.7 and 3.1.9: original and corrected note side by side ---------- */
  R.compareNotes = function (ctx) {
    const cfg = ctx.cfg;
    const st = ctx.st;
    ctx.instruction(cfg.display);
    const fig = (key, alt, tag, bands, cls) => h('figure', { class: 'note-card ' + cls },
      h('div', { class: 'note-frame' }, img(key, { alt }),
        bands.map((b, i) => h('span', { class: 'band', 'aria-hidden': 'true', style: { left: b[0] * 100 + '%', top: b[1] * 100 + '%', width: b[2] * 100 + '%', height: b[3] * 100 + '%', animationDelay: (cfg.mode === 'lines' ? i * 1.1 : 0) + 's' } }))),
      h('figcaption', { text: tag }));
    ctx.stage.append(h('div', { class: 'board' },
      h('div', { class: 'notes-pair mode-' + cfg.mode },
        fig('N01', S3.Panels.NOTE_ALT.N01, 'Original note', S3.NOTE.bandsVague, 'before'),
        h('span', { class: 'pair-arrow', 'aria-hidden': 'true', text: '→' }),
        fig('N02', S3.Panels.NOTE_ALT.N02, 'Corrected note', S3.NOTE.bandsExact, 'after'))));

    if (cfg.saveNote) {
      const first = !st.note.saved;
      st.note.saved = true;
      if (!st.collected.length) { st.collected = S3.NOTE.available.slice(); st.pending = S3.NOTE.pending.slice(); }
      ctx.tray.append(h('div', { class: 'tray-row' },
        S3.Panels.checklist({ compact: true }),
        h('p', { class: 'saved-chip' }, h('span', { class: 'tick', 'aria-hidden': 'true', text: '✓' }), 'Saved in My Notes')));
      ctx.done();
      ctx.intro(cfg.narration, { auto: first }).then((ok) => { if (ok && ctx.alive() && first) ctx.feedback(cfg.feedback, 'ok', { cue: '3.1.7:fb' }); });
      if (!first) ctx.feedback(cfg.feedback, 'ok', { speak: false });
    } else {
      ctx.done();
      ctx.next({ label: cfg.next });
      ctx.intro(cfg.narration);
    }
  };

  /* ---------- 3.1.8 explore and label (also the unnumbered practice introduction) ---------- */
  R.practice = function (ctx) {
    const cfg = ctx.cfg;
    const st = ctx.st;
    const hs = S3.HOTSPOTS.SC04;
    const ids = S3.SETS.common;
    const phase = st.phase[ctx.id] || 'explore';
    const sc = S3.UI.scene(cfg.art, { alt: 'Practice cupboard with twelve things on three shelves.' });
    sc.mount(ctx.stage);
    sc.onCompactChange(() => ctx.rerender());
    ctx.cleanup(() => sc.destroy());
    sc.place(h('span', { class: 'practice-badge' }, icon('star'), h('span', { text: 'Practice' })), hs.badge);

    const cardHost = h('div', { class: 'card-host' });
    const showCard = (id, speak) => {
      cardHost.replaceChildren(S3.UI.wordCard(id));
      if (speak !== false) S3.UI.pronounce(id);
    };

    if (phase === 'explore') {
      ctx.instruction(cfg.displayExplore);
      const tg = objectTargets(ctx, sc, ids, hs.boxes, {
        label: (id) => (st.explored.practice.includes(id) ? W[id].name : W[id].desc),
        onPick(id) {
          uniqPush(st.explored.practice, id);
          ctx.save();
          tg.mark(id, 'seen', true);
          tg.setAria(id, W[id].name);
          tg.each((x) => tg.mark(x, 'current', x === id));
          showCard(id);
          paint();
        }
      });
      st.explored.practice.forEach((id) => tg.mark(id, 'seen', true));
      cardHost.append(...cardBlank());
      ctx.tray.append(cardHost);
      if (tg.grid) ctx.tray.append(tg.grid);
      const paint = () => {
        const n = st.explored.practice.length;
        ctx.counter(`${n} of ${ids.length}`);
        ctx.next({
          label: 'Match the names', enabled: n === ids.length,
          onClick() { st.phase[ctx.id] = 'label'; ctx.save(); S3.App.flags.labelPrompt = true; ctx.rerender(); }
        });
      };
      paint();
      ctx.intro(cfg.narrationExplore);
      return;
    }

    const done = phase === 'done';
    const tg = objectTargets(ctx, sc, ids, hs.boxes, {
      label: (id) => (st.matches.practice.includes(id) ? W[id].name : `${W[id].desc}. Place a name here.`),
      target: !done, slots: hs,
      onPick: done ? (id) => { tg.each((x) => tg.mark(x, 'current', x === id)); showCard(id); cardHost.append(h('p', { class: 'saved-chip' }, h('span', { class: 'tick', 'aria-hidden': 'true', text: '✓' }), 'Twelve words saved in My Words')); } : null
    });
    st.matches.practice.forEach((id) => { tg.setLabel(id, W[id].name); tg.mark(id, 'locked', true); });

    if (done) {
      ctx.instruction(cfg.displayDone);
      ctx.counter(`${ids.length} of ${ids.length}`);
      cardHost.append(...cardBlank(), h('p', { class: 'saved-chip' }, h('span', { class: 'tick', 'aria-hidden': 'true', text: '✓' }), 'Twelve words saved in My Words'));
      ctx.tray.append(cardHost);
      if (tg.grid) ctx.tray.append(tg.grid);
      ctx.done();
      ctx.intro([], { auto: false });
      return;
    }

    /* label phase: names hidden, no audio support on the first attempt */
    ctx.instruction(cfg.displayLabel);
    ctx.lock({ words: true });
    const tilesHost = h('div', { class: 'tiles' });
    if (tg.grid) ctx.tray.append(tg.grid);
    ctx.tray.append(tilesHost);
    const paint = () => ctx.counter(`${st.matches.practice.length} of ${ids.length}`);
    paint();
    ctx.next({ label: 'Continue', enabled: false });
    const m = S3.UI.match({
      tray: tilesHost,
      order: S3.UI.savedOrder('practice', ids),
      tiles: ids.map((id) => ({ id, node: () => h('span', { text: W[id].name }) })),
      targets: () => document.querySelectorAll('#stage [data-target], #tray .card-grid [data-target]'),
      isPlaced: (id) => st.matches.practice.includes(id),
      accepts: (tileId, target) => tileId === target,
      onCorrect(tileId) {
        uniqPush(st.matches.practice, tileId);
        tg.setLabel(tileId, W[tileId].name);
        tg.mark(tileId, 'locked', true);
        tg.setAria(tileId, W[tileId].name);
        paint();
        if (st.matches.practice.length === ids.length) {
          st.words.common = ids.slice();
          st.phase[ctx.id] = 'done';
          ctx.done();
          ctx.lock({ words: false });
          ctx.feedback('Saved in My Words.', 'ok', { speak: false });
          ctx.rerender();
        } else {
          ctx.save();
          ctx.feedback(cfg.feedback.correct, 'ok', { speak: false });
        }
      },
      onIncorrect() { ctx.feedback(cfg.feedback.incorrect, 'try', { speak: false }); },
      onNoTile() { ctx.feedback('Choose a name first.', 'info', { speak: false }); }
    });
    ctx.cleanup(() => m.destroy());
    const prompt = S3.App.flags.labelPrompt;
    S3.App.flags.labelPrompt = false;
    ctx.intro(cfg.narrationLabel, { force: !!prompt });
  };

  /* ---------- 3.2.1 choose a workplace ---------- */
  R.choose = function (ctx) {
    const cfg = ctx.cfg;
    const st = ctx.st;
    ctx.instruction(cfg.display);
    const opts = [['office', 'CH-O', 'Office', 'A desk with a computer and files'], ['workshop', 'CH-W', 'Workshop', 'A workbench with tools on the wall']];
    const buttons = {};
    const wrap = h('div', { class: 'choice-pair', role: 'group', 'aria-label': 'Workplace' });
    opts.forEach(([key, art, label, alt]) => {
      const b = h('button', { type: 'button', class: 'choice-card', 'aria-pressed': 'false', dataset: { branch: key }, onclick: () => {
        if (st.branchLocked) return;
        st.branch = key;
        ctx.save();
        paint();
      } }, h('span', { class: 'choice-pic' }, img(art, { alt })), h('span', { class: 'choice-label', text: label }));
      buttons[key] = b;
      wrap.append(b);
    });
    const note = h('p', { class: 'choice-note', hidden: true, text: 'You can explore the other workplace later in My Words.' });
    ctx.stage.append(h('div', { class: 'board' }, h('div', { class: 'choice-wrap' }, wrap, note)));
    function paint() {
      opts.forEach(([key]) => {
        buttons[key].setAttribute('aria-pressed', String(st.branch === key));
        buttons[key].disabled = st.branchLocked && st.branch !== key;
      });
      note.hidden = !st.branch;
      ctx.next({
        label: 'Continue', enabled: !!st.branch,
        onClick() {
          st.branchLocked = true;
          ctx.done();
          ctx.go(st.branch === 'office' ? '3.2.2' : '3.2.3');
        }
      });
    }
    paint();
    ctx.intro(cfg.narration);
  };

  /* ---------- 3.2.2 / 3.2.3 explore the chosen workplace ---------- */
  R.explore = function (ctx) {
    const cfg = ctx.cfg;
    const st = ctx.st;
    const hs = S3.HOTSPOTS[cfg.art];
    const ids = S3.SETS[cfg.set];
    const seen = st.explored[cfg.set];
    const sc = S3.UI.scene(cfg.art, { alt: cfg.set === 'office' ? 'An office desk with five things on it and one on a side table.' : 'A workbench with five tools on it and one hanging on the wall.' });
    sc.mount(ctx.stage);
    sc.onCompactChange(() => ctx.rerender());
    ctx.cleanup(() => sc.destroy());
    ctx.instruction(cfg.display);
    const cardHost = h('div', { class: 'card-host' });
    const tg = objectTargets(ctx, sc, ids, hs.boxes, {
      label: (id) => (seen.includes(id) ? W[id].name : W[id].desc),
      onPick(id) {
        uniqPush(seen, id);
        ctx.save();
        tg.mark(id, 'seen', true);
        tg.setAria(id, W[id].name);
        tg.each((x) => tg.mark(x, 'current', x === id));
        cardHost.replaceChildren(S3.UI.wordCard(id));
        S3.UI.pronounce(id);
        paint();
      }
    });
    seen.forEach((id) => tg.mark(id, 'seen', true));
    cardHost.append(...cardBlank());
    ctx.tray.append(cardHost);
    if (tg.grid) ctx.tray.append(tg.grid);
    function paint() {
      ctx.counter(`${seen.length} of ${ids.length}`);
      if (seen.length === ids.length) ctx.done(); else ctx.next({ label: 'Continue', enabled: false });
    }
    paint();
    ctx.intro(cfg.narration);
  };

  /* ---------- 3.2.4 label and say ---------- */
  R.labelSay = function (ctx) {
    const cfg = ctx.cfg;
    const st = ctx.st;
    const branch = st.branch || 'office';
    const art = branch === 'office' ? 'SC06' : 'SC07';
    const hs = S3.HOTSPOTS[art];
    const ids = S3.SETS[branch];
    const matched = st.matches.branch;
    const sc = S3.UI.scene(art, { alt: branch === 'office' ? 'The office desk.' : 'The workbench.' });
    sc.mount(ctx.stage);
    sc.onCompactChange(() => ctx.rerender());
    ctx.cleanup(() => sc.destroy());
    ctx.instruction(cfg.display);

    const settled = (id) => !!st.speech[id];
    const allDone = () => ids.every((id) => matched.includes(id) && settled(id));
    const tg = objectTargets(ctx, sc, ids, hs.boxes, {
      label: (id) => (matched.includes(id) ? `${W[id].name}. Listen and say.` : `${W[id].desc}. Place a name here.`),
      target: true, slots: hs
    });
    const tilesHost = h('div', { class: 'tiles' });
    const sayHost = h('div', { class: 'say-host' });
    ctx.tray.append(sayHost);
    if (tg.grid) ctx.tray.append(tg.grid);
    ctx.tray.append(tilesHost);
    let panel = null;
    let active = st.phase[ctx.id] || null;

    function paintLabels() {
      matched.forEach((id) => {
        tg.setLabel(id, W[id].name);
        tg.mark(id, 'locked', true);
        tg.mark(id, 'said', st.speech[id] === 'recorded');
        tg.mark(id, 'skipped', st.speech[id] === 'skipped');
        tg.setAria(id, `${W[id].name}. Listen and say.`);
      });
      ctx.counter(`${matched.length} of ${ids.length}`);
    }
    function setActive(id) {
      active = id;
      st.phase[ctx.id] = id;
      ctx.save();
      paintSay();
    }
    function paintSay() {
      if (panel) { panel.destroy(); panel = null; }
      sayHost.replaceChildren();
      if (!active || !matched.includes(active)) {
        active = ids.find((id) => matched.includes(id) && !settled(id)) || null;
      }
      tilesHost.hidden = !!active;
      if (tg.grid) tg.grid.classList.toggle('dim', !!active);
      if (!active) {
        if (allDone()) sayHost.append(h('p', { class: 'tray-note', text: 'Tap a thing to listen or record again.' }));
        return;
      }
      const id = active;
      let more = null;
      panel = S3.UI.sayPanel({
        key: id,
        frame: W[id].name,
        extraControls: () => more,
        listen: { who: 'model', text: W[id].name, cue: `word:${id}:name` },
        model: { who: 'model', text: W[id].name, cue: `word:${id}:name` },
        onSettled(status) {
          paintLabels();
          if (allDone()) finish();
          if (status === 'skipped') setActive(null); else paintSay2();
        }
      });
      more = h('button', { type: 'button', class: 'btn primary say-more', text: tilesHost.children.length ? 'Next name' : 'Done', hidden: !settled(id), onclick: () => setActive(null) });
      const paintSay2 = () => { more.hidden = !settled(id); };
      panel.redraw();
      sayHost.append(h('div', { class: 'say-card' },
        h('div', { class: 'say-pic' }, img(id, { alt: '' }), panel.onPicture()),
        h('div', { class: 'say-foot' }, panel.status, panel.controls)));
    }
    function finish() {
      st.words[branch] = ids.slice();
      ctx.done();
    }

    const m = S3.UI.match({
      tray: tilesHost,
      order: S3.UI.savedOrder('branch-' + branch, ids),
      tiles: ids.map((id) => ({ id, node: () => h('span', { text: W[id].name }) })),
      targets: () => document.querySelectorAll('#stage [data-target], #tray .card-grid [data-target]'),
      isPlaced: (id) => matched.includes(id),
      accepts: (tileId, target) => tileId === target,
      onCorrect(tileId) {
        uniqPush(matched, tileId);
        paintLabels();
        setActive(tileId);
        ctx.feedback(cfg.feedback.correct(W[tileId].name), 'ok', { cue: `3.2.4:ok:${tileId}` });
      },
      onIncorrect() { ctx.feedback(cfg.feedback.incorrect, 'try', { cue: '3.2.4:try' }); },
      onNoTile() { ctx.feedback('Choose a name first.', 'info', { speak: false }); },
      onLockedClick(target) { if (!panel || !panel.recording()) setActive(target); }
    });
    ctx.cleanup(() => { m.destroy(); if (panel) panel.destroy(); });
    paintLabels();
    paintSay();
    if (allDone()) finish(); else ctx.next({ label: 'Continue', enabled: false });
    ctx.intro(cfg.narration);
  };

  /* ---------- 3.2.5 personal word list ---------- */
  R.wordList = function (ctx) {
    const cfg = ctx.cfg;
    const st = ctx.st;
    const branch = st.branch || 'office';
    ctx.instruction(cfg.display);
    if (!st.words[branch].length && st.done['3.2.4']) st.words[branch] = S3.SETS[branch].slice();
    const host = h('div', { class: 'words-inline' });
    ctx.stage.append(h('div', { class: 'board' },
      h('div', { class: 'words-sheet' },
        h('header', { class: 'words-sheet-head' }, h('span', { class: 'panel-icon' }, icon('book')), h('h2', { text: 'My Words' })),
        host)));
    S3.Panels.buildWords(host, { fresh: S3.SETS[branch], open: branch, reference: false, manage: false });
    const first = !st.done[ctx.id];
    ctx.done();
    ctx.intro(cfg.narration, { auto: first }).then((ok) => { if (ok && first && ctx.alive()) ctx.feedback(cfg.feedback, 'ok', { cue: '3.2.5:fb' }); });
    if (!first) ctx.feedback(cfg.feedback, 'ok', { speak: false });
  };

  /* ---------- 3.3.1 reading card ---------- */
  R.reading = function (ctx) {
    const cfg = ctx.cfg;
    const rd = S3.READING;
    ctx.instruction(cfg.display);
    const terms = rd.difficult.slice().sort((a, b) => b.length - a.length);
    const re = new RegExp('\\b(' + terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\b', 'gi');
    const para = (text) => h('p', null, text.split(re).map((part, i) => (i % 2
      ? h('button', { type: 'button', class: 'term', 'aria-label': `Hear: ${part}`, onclick: () => S3.Speech.word(part) }, part)
      : part)));
    ctx.stage.append(h('div', { class: 'board' },
      h('div', { class: 'reading' },
        h('article', { class: 'reading-card' },
          h('h2', { text: rd.title }),
          rd.paragraphs.map(para)),
        h('aside', { class: 'reading-side' },
          h('figure', { class: 'reading-fig' }, img(cfg.art, { alt: 'A photocopy coming out of a machine. Two speech bubbles say Xerox and Photocopy.' })),
          h('ul', { class: 'reading-pics', 'aria-label': 'Photocopy, insulated flask, white glue and adhesive bandage' },
            S3.SETS.pairs.map((id) => h('li', null, img(id, { size: 'sm', alt: W[id].name })))),
          h('p', { class: 'reading-tip' }, icon('speaker'), 'Tap an underlined word to hear it.')))));
    ctx.done();
    ctx.intro(cfg.narration);
  };

  /* ---------- 3.3.2 match brand names to common names ---------- */
  R.pairs = function (ctx) {
    const cfg = ctx.cfg;
    const st = ctx.st;
    const ids = S3.SETS.pairs;
    ctx.instruction(cfg.display);
    const order = S3.UI.savedOrder('pairs', ids);
    const brands = h('div', { class: 'tiles brands', 'aria-label': 'Brand names' });
    const products = h('div', { class: 'products' });
    order.forEach((id) => {
      const linked = st.matches.pairs.includes(id);
      products.append(h('button', { type: 'button', class: 'product' + (linked ? ' locked' : ''), dataset: { target: id }, 'aria-label': linked ? `${W[id].brand} is matched with ${W[id].name}` : `${W[id].name}. Place a brand name here.` },
        h('span', { class: 'product-link' }, linked ? W[id].brand : ''),
        h('span', { class: 'product-pic' }, img(id, { size: 'sm', alt: '' })),
        h('span', { class: 'product-name', text: W[id].name })));
    });
    ctx.stage.append(h('div', { class: 'board' }, h('div', { class: 'pairs' }, brands, products)));
    const paint = () => ctx.counter(`${st.matches.pairs.length} of ${ids.length}`);
    paint();
    const m = S3.UI.match({
      tray: brands,
      order: ids,
      tiles: ids.map((id) => ({ id, node: () => h('span', { text: W[id].brand }) })),
      targets: () => products.querySelectorAll('[data-target]'),
      isPlaced: (id) => st.matches.pairs.includes(id),
      accepts: (tileId, target) => tileId === target,
      onCorrect(tileId, target, el) {
        uniqPush(st.matches.pairs, tileId);
        el.querySelector('.product-link').textContent = W[tileId].brand;
        el.setAttribute('aria-label', `${W[tileId].brand} is matched with ${W[tileId].name}`);
        paint();
        if (st.matches.pairs.length === ids.length) ctx.done(); else ctx.save();
        ctx.feedback(cfg.feedback.correct, 'ok', { cue: '3.3.2:ok' });
      },
      onIncorrect() { ctx.feedback(cfg.feedback.incorrect, 'try', { cue: '3.3.2:try' }); },
      onNoTile() { ctx.feedback('Choose a brand name first.', 'info', { speak: false }); }
    });
    ctx.cleanup(() => m.destroy());
    if (st.matches.pairs.length === ids.length) ctx.done(); else ctx.next({ label: 'Continue', enabled: false });
    ctx.intro(cfg.narration);
  };

  /* ---------- 3.3.3 comprehension check (retry until B) ---------- */
  R.mcq = function (ctx) {
    const cfg = ctx.cfg;
    const st = ctx.st;
    const sc = S3.UI.scene(cfg.art, { alt: `Two colleagues at a workplace desk. One says "${cfg.bubble}". The other looks confused.` });
    sc.mount(ctx.stage);
    ctx.cleanup(() => sc.destroy());
    sc.place(h('span', { class: 'bubble-text', 'aria-hidden': 'true', text: cfg.bubble }), S3.HOTSPOTS.SC08.bubble);
    ctx.instruction(cfg.display);
    const letters = ['A', 'B', 'C', 'D'];
    const list = h('div', { class: 'options n' + cfg.options.length, role: 'group', 'aria-label': 'Answers' });
    const buttons = cfg.options.map((text, i) => {
      const b = h('button', { type: 'button', class: 'option', onclick: () => choose(i) }, h('span', { class: 'option-letter', text: letters[i] }), h('span', { class: 'option-text', text }));
      list.append(b);
      return b;
    });
    ctx.tray.append(list);
    function paint() {
      buttons.forEach((b, i) => {
        const tried = st.mcq.tried.includes(i);
        b.classList.toggle('wrong', tried && i !== cfg.answer);
        b.classList.toggle('right', st.mcq.correct && i === cfg.answer);
        b.disabled = st.mcq.correct || tried;
      });
    }
    function choose(i) {
      if (st.mcq.correct || st.mcq.tried.includes(i)) return;
      st.mcq.tried.push(i);
      if (i === cfg.answer) {
        st.mcq.correct = true;
        ctx.done();
        paint();
        ctx.feedback(cfg.feedback.correct, 'ok', { cue: '3.3.3:ok' });
      } else {
        ctx.save();
        paint();
        ctx.feedback(cfg.feedback.incorrect, 'try', { cue: '3.3.3:try' });
        const nextBtn = buttons.find((b) => !b.disabled);
        if (nextBtn) nextBtn.focus({ preventScroll: true });
      }
    }
    paint();
    if (st.mcq.correct) { ctx.done(); ctx.feedback(cfg.feedback.correct, 'ok', { speak: false }); ctx.intro(cfg.narration, { auto: false }); }
    else { ctx.next({ label: 'Continue', enabled: false }); ctx.intro(cfg.narration); }
  };

  /* ---------- 3.3.4 describe what it does ---------- */
  R.describe = function (ctx) {
    const cfg = ctx.cfg;
    const st = ctx.st;
    const sc = S3.UI.scene(cfg.art, { alt: 'A colleague stands beside a desk. A stapler and two sheets of paper are on the desk.' });
    sc.mount(ctx.stage);
    ctx.cleanup(() => sc.destroy());
    ctx.instruction('Tell your colleague what it does.');
    const frame = () => (st.speech[cfg.speechKey] ? cfg.model.text : cfg.display);
    const panel = S3.UI.sayPanel({
      key: cfg.speechKey,
      frame,
      model: cfg.model, // revealed only after an attempt or an explicit skip
      onSettled(status, first) {
        ctx.done();
        panel.redraw();
        if (first) ctx.say([cfg.model].concat(cfg.after));
      }
    });
    ctx.cleanup(() => panel.destroy());
    sc.layer.append(panel.onPicture());
    ctx.status.append(panel.status);
    ctx.rowRight.append(panel.controls);
    if (st.speech[cfg.speechKey]) { ctx.done(); ctx.intro(cfg.narration, { auto: false }); }
    else { ctx.next({ label: 'Continue', enabled: false }); ctx.intro(cfg.narration); }
  };

  /* ---------- 3.4.1 a new place ---------- */
  R.toolIntro = function (ctx) {
    const cfg = ctx.cfg;
    const sc = S3.UI.scene(cfg.art, { alt: 'A living room. Your brother stands on a stool beside a wall shelf. Six tools lie on the floor next to an open tool box.' });
    sc.mount(ctx.stage);
    ctx.cleanup(() => sc.destroy());
    ctx.instruction(cfg.display);
    ctx.status.append(wordsHelpButton(cfg.help));
    ctx.done();
    ctx.next({ label: cfg.next });
    ctx.intro(cfg.narration);
  };

  /* ---------- 3.4.2 / 3.4.3 pass the right tool ---------- */
  R.handover = function (ctx) {
    const cfg = ctx.cfg;
    const st = ctx.st;
    const hs = S3.HOTSPOTS.SC10;
    const ids = S3.SETS.workshop;
    const handed = st.handover[cfg.key];
    const sceneAlt = 'Your brother stands beside the wall shelf and holds out his hand. Six tools lie on the floor.';
    const outcomeAlt = `Your brother uses the ${W[cfg.target].name.toLowerCase()} on the shelf.`;
    const sc = S3.UI.scene(handed ? cfg.outcome : cfg.art, { alt: handed ? outcomeAlt : sceneAlt });
    sc.mount(ctx.stage);
    sc.onCompactChange(() => { if (!busy) ctx.rerender(); });
    ctx.cleanup(() => sc.destroy());
    let busy = false;
    let panel = null;
    ctx.cleanup(() => { if (panel) panel.destroy(); });

    function showSay() {
      ctx.instruction('Say its name.');
      ctx.tray.replaceChildren();
      ctx.tray.classList.remove('compact');
      const frame = () => (st.speech[cfg.key] ? cfg.model.text : cfg.frame);
      panel = S3.UI.sayPanel({
        key: cfg.key, frame, model: cfg.model,
        onSettled(status, first) {
          ctx.done();
          panel.redraw();
          if (first) ctx.say([cfg.model].concat(cfg.after || []));
        }
      });
      sc.layer.append(panel.onPicture());
      ctx.status.replaceChildren(panel.status);
      ctx.rowRight.replaceChildren(panel.controls);
      if (st.speech[cfg.key]) ctx.done(); else ctx.next({ label: 'Continue', enabled: false });
    }

    if (handed) {
      showSay();
      ctx.intro(cfg.narration, { auto: false });
      return;
    }

    ctx.instruction(cfg.display);
    ctx.next({ label: 'Continue', enabled: false });
    const tg = objectTargets(ctx, sc, ids, hs.boxes, { label: (id) => W[id].desc, onPick: pick });
    ctx.status.append(h('p', { class: 'frame-line', text: cfg.frame }), wordsHelpButton('Need help? Open My Words.'));
    if (tg.grid) ctx.tray.append(tg.grid);

    function pick(id, el) {
      if (busy) return;
      if (id !== cfg.target) {
        tg.mark(id, 'nope', true);
        ctx.timer(() => tg.mark(id, 'nope', false), 520);
        ctx.feedback(cfg.feedback.incorrect, 'try', { who: 'narrator', cue: `${ctx.id}:try` });
        return;
      }
      busy = true;
      st.handover[cfg.key] = true;
      ctx.save();
      tg.each((x, e) => e.all.forEach((b) => { if (b.tagName === 'BUTTON') b.disabled = true; }));
      /* the chosen tool travels to the brother's hand, then the scene cross-fades to the outcome */
      const r = hs.boxes[id];
      const fly = h('span', { class: 'fly', 'aria-hidden': 'true' }, img(id, { size: 'sm', alt: '' }));
      fly.style.left = ((r[0] + r[2]) / 2 / S3.UI.REF_W) * 100 + '%';
      fly.style.top = ((r[1] + r[3]) / 2 / S3.UI.REF_H) * 100 + '%';
      sc.layer.append(fly);
      tg.mark(id, 'lifted', true);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        fly.style.left = (hs.hand[0] / S3.UI.REF_W) * 100 + '%';
        fly.style.top = (hs.hand[1] / S3.UI.REF_H) * 100 + '%';
        fly.classList.add('arrive');
      }));
      ctx.timer(() => {
        sc.swap(cfg.outcome, outcomeAlt).then(() => {
          if (!ctx.alive()) return;
          sc.layer.replaceChildren();
          busy = false;
          showSay();
          const sayBtn = document.querySelector('#stage .say-rec');
          if (sayBtn) sayBtn.focus({ preventScroll: true });
        });
        fly.classList.add('gone');
        ctx.feedback(cfg.feedback.correct, 'ok', { cue: `${ctx.id}:ok` });
      }, 760);
    }
    ctx.intro(cfg.narration);
  };

  /* ---------- 3.5.1 quiz introduction ---------- */
  R.quizIntro = function (ctx) {
    const cfg = ctx.cfg;
    ctx.instruction(cfg.display);
    ctx.lock({ words: true });
    ctx.stage.append(h('div', { class: 'board' },
      h('div', { class: 'quiz-stage intro' },
        h('figure', { class: 'quiz-card' }, img(cfg.art, { alt: 'A thing to name' })),
        h('div', { class: 'quiz-intro-text' },
          h('p', { class: 'eyebrow', text: 'Quick check' }),
          h('h2', { text: 'Name It!' }),
          h('p', { text: 'Eight things. Choose the correct name for each one.' })))));
    ctx.done();
    ctx.next({ label: cfg.next });
    ctx.intro(cfg.narration);
  };

  /* ---------- 3.5.2 – 3.5.11 picture-name questions ---------- */
  R.quiz = function (ctx) {
    const st = ctx.st;
    const q = S3.QUIZ[ctx.id];
    const ids = S3.quizIds(st.branch);
    const n = ids.indexOf(ctx.id) + 1;
    const letters = ['A', 'B', 'C', 'D'];
    ctx.instruction(ctx.cfg.display);
    ctx.counter(`Question ${n} of ${ids.length}`);
    ctx.stage.append(h('div', { class: 'board' },
      h('div', { class: 'quiz-stage' }, h('figure', { class: 'quiz-card' }, img(q.art, { alt: q.alt })))));
    const list = h('div', { class: 'options n4', role: 'group', 'aria-label': 'Names' });
    const buttons = q.options.map((text, i) => {
      const b = h('button', { type: 'button', class: 'option', onclick: () => choose(i) }, h('span', { class: 'option-letter', text: letters[i] }), h('span', { class: 'option-text', text }));
      list.append(b);
      return b;
    });
    ctx.tray.append(list);
    const answered = () => st.quiz[ctx.id] !== undefined && st.quiz[ctx.id] !== null;
    function paint() {
      const a = st.quiz[ctx.id];
      buttons.forEach((b, i) => {
        if (!answered()) return;
        b.setAttribute('aria-disabled', 'true');
        b.classList.add('locked');
        b.classList.toggle('right', i === q.answer);
        b.classList.toggle('wrong', i === a && a !== q.answer);
        b.classList.toggle('chosen', i === a);
        if (i === q.answer) b.append(h('span', { class: 'sr-only', text: ' (correct name)' }));
      });
    }
    function choose(i) {
      if (answered()) return; // the first response is locked; later taps never count again
      st.quiz[ctx.id] = i;
      ctx.lock({ words: false });
      ctx.done();
      paint();
      const ok = i === q.answer;
      ctx.feedback(ok ? q.correct : q.incorrect, ok ? 'ok' : 'try', { cue: `${ctx.id}:${ok ? 'ok' : 'try'}` });
      const nb = document.getElementById('btnNext');
      if (nb) nb.focus({ preventScroll: true });
    }
    if (answered()) {
      paint();
      ctx.done();
      const ok = st.quiz[ctx.id] === q.answer;
      ctx.feedback(ok ? q.correct : q.incorrect, ok ? 'ok' : 'try', { speak: false });
    } else {
      ctx.lock({ words: true });
      ctx.next({ label: 'Next', enabled: false });
      S3.UI.clearMessage();
    }
    ctx.next({ label: 'Next', enabled: answered() });
    S3.Speech.setReplay(null);
  };

  /* ---------- 3.5.12 wrap-up and handoff ---------- */
  R.wrapup = function (ctx) {
    const cfg = ctx.cfg;
    const st = ctx.st;
    const sc = S3.UI.scene(cfg.art, { alt: 'The workplace desk with the extension cord, the first-aid box and a yellow note. The person in charge points towards the front desk.' });
    sc.mount(ctx.stage);
    ctx.cleanup(() => sc.destroy());
    const videoSrc = S3.CONFIG.media.video[ctx.id];
    if (videoSrc) {
      const v = h('video', { class: 'scene-video', src: videoSrc, playsinline: true, preload: 'auto' });
      v.addEventListener('error', () => v.remove());
      sc.box.insertBefore(v, sc.layer);
      v.play().catch(() => v.remove());
      ctx.cleanup(() => { try { v.pause(); } catch (e) { /* ignore */ } });
    } else {
      sc.image.classList.add('kenburns', 'slow');
      sc.image.style.transformOrigin = '55% 62%';
    }
    ctx.instruction(cfg.display.join(' '));
    if (!st.collected.length) { st.collected = S3.NOTE.available.slice(); st.pending = S3.NOTE.pending.slice(); }
    const first = !st.complete;
    S3.App.complete(); // saves completion once and emits the host event once

    const endHost = h('div', { class: 'wrap-end' });
    ctx.tray.append(S3.Panels.checklist({ compact: true }), endHost);

    const hasNext = !!(S3.CONFIG.segment4Url || typeof S3.CONFIG.onContinue === 'function');
    ctx.done();
    if (hasNext) {
      ctx.next({ label: cfg.next, enabled: true, onClick() { S3.App.continueToNext(); } });
    } else {
      ctx.next({ hidden: true });
      endHost.append(
        h('p', { class: 'wrap-reminder' }, h('span', { class: 'checklist-icon' }, icon('checklist')), h('span', { text: cfg.localEnd })));
      ctx.rowRight.append(
        h('div', { class: 'wrap-controls' },
          h('button', { type: 'button', class: 'btn ghost small', onclick: () => S3.Panels.myWords() }, icon('book'), h('span', { text: 'Review My Words' })),
          h('button', { type: 'button', class: 'btn ghost small', text: 'Review My Notes', onclick: () => S3.Panels.myNotes() }),
          h('button', { type: 'button', class: 'btn quiet small', text: 'Start again', onclick: () => S3.App.restart() })));
    }
    ctx.intro(cfg.narration, { auto: first });
  };

  S3.Renderers = R;
})();
