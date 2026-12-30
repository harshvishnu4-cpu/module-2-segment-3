/* Dismissible panels: My Words, My Notes, confirmations. Closing restores focus and the same activity. */
(function () {
  'use strict';
  const S3 = (window.S3 = window.S3 || {});
  const { h, img, icon } = S3.UI;

  let openCount = 0;

  /* Native <dialog>: focus is trapped while open, Escape closes, focus returns to the opener. */
  function open(opts) {
    const opener = document.activeElement;
    const dlg = h('dialog', { class: 'panel ' + (opts.cls || ''), 'aria-labelledby': 'panelTitle' });
    const close = h('button', { type: 'button', class: 'icon-btn panel-close', 'aria-label': 'Close', onclick: () => dlg.close() },
      svgClose());
    const head = h('header', { class: 'panel-head' },
      opts.icon || null,
      h('h2', { id: 'panelTitle', text: opts.title }),
      opts.dismissible === false ? null : close);
    const body = h('div', { class: 'panel-body' });
    dlg.append(head, body);
    document.body.append(dlg);
    const cleanups = [];
    const api = { el: dlg, body, close: () => dlg.close(), onClose: (fn) => cleanups.push(fn) };
    opts.render(body, api);
    dlg.addEventListener('click', (e) => { if (e.target === dlg && opts.dismissible !== false) dlg.close(); });
    dlg.addEventListener('cancel', (e) => { if (opts.dismissible === false) e.preventDefault(); });
    dlg.addEventListener('close', () => {
      openCount = Math.max(0, openCount - 1);
      cleanups.forEach((fn) => fn());
      S3.stopBlob();
      if (opts.stopSpeechOnClose !== false) S3.Speech.stop();
      dlg.remove();
      if (opts.onClose) opts.onClose();
      if (opener && document.contains(opener) && typeof opener.focus === 'function') opener.focus({ preventScroll: true });
    });
    openCount++;
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    return api;
  }
  function svgClose() {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>';
    return s;
  }

  function confirm(opts) {
    return new Promise((resolve) => {
      let answer = false;
      open({
        title: opts.title, cls: 'confirm',
        render(body, api) {
          body.append(
            h('p', { class: 'confirm-text', text: opts.text }),
            h('div', { class: 'confirm-row' },
              h('button', { type: 'button', class: 'btn ghost', text: opts.no || 'Cancel', onclick: () => api.close() }),
              h('button', { type: 'button', class: 'btn danger', text: opts.yes || 'Yes', onclick: () => { answer = true; api.close(); } })));
        },
        onClose: () => resolve(answer)
      });
    });
  }

  /* ---------- My Words ---------- */
  function wordEntry(id, clipIds, refresh) {
    const w = S3.WORDS[id];
    const row = h('li', { class: 'entry', dataset: { word: id } },
      h('span', { class: 'entry-pic' }, img(id, { size: 'sm', alt: '' })),
      h('span', { class: 'entry-text' }, h('strong', { text: w.name }), h('span', { text: w.use || '' })),
      h('button', { type: 'button', class: 'art-btn', 'aria-label': `Hear ${w.name}`, onclick: () => { S3.stopBlob(); S3.UI.pronounce(id); } }, icon('speaker')));
    if (clipIds.includes(id)) {
      row.append(h('span', { class: 'entry-clip' },
        h('button', { type: 'button', class: 'btn ghost small', text: 'My recording', 'aria-label': `Play my recording of ${w.name}`, onclick: async () => { S3.Speech.stop(); const b = await S3.Clips.get(id); if (b) S3.playBlob(b); } }),
        h('button', { type: 'button', class: 'btn quiet small', text: 'Delete', 'aria-label': `Delete my recording of ${w.name}`, onclick: async () => { await S3.Clips.remove(id); refresh(); } })));
    }
    return row;
  }
  function hostEntry(e) {
    return h('li', { class: 'entry' },
      e.image ? h('span', { class: 'entry-pic' }, h('img', { src: e.image, alt: '' })) : h('span', { class: 'entry-pic blank', 'aria-hidden': 'true' }),
      h('span', { class: 'entry-text' }, h('strong', { text: e.name || '' }), h('span', { text: e.use || '' })),
      h('button', { type: 'button', class: 'art-btn', 'aria-label': `Hear ${e.name}`, onclick: () => S3.Speech.word(e.name) }, icon('speaker')));
  }

  /* Builds the category list. Used by the panel and by screen 3.2.5.
     opts.fresh: ids to mark as newly added. opts.open: category key to expand. */
  function buildWords(container, opts) {
    opts = opts || {};
    const st = S3.State.data;
    const draw = async () => {
      const clipIds = await S3.Clips.ids();
      const cats = [];
      const host = S3.CONFIG.hostWords;
      cats.push({ key: 'signs', items: (host.signs || []).map(hostEntry) });
      cats.push({ key: 'warning', items: (host.warning || []).map(hostEntry) });
      cats.push({ key: 'common', items: st.words.common.map((id) => wordEntry(id, clipIds, draw)), ids: st.words.common });
      if (st.branch) cats.push({ key: st.branch, items: st.words[st.branch].map((id) => wordEntry(id, clipIds, draw)), ids: st.words[st.branch] });
      const list = h('div', { class: 'cats' });
      cats.forEach((c) => {
        const meta = S3.CATEGORIES[c.key];
        const isOpen = opts.open ? opts.open === c.key : c.items.length > 0;
        const d = h('details', { class: 'cat', dataset: { cat: c.key }, open: isOpen },
          h('summary', null,
            h('span', { class: 'cat-icon' }, icon(meta.icon)),
            h('span', { class: 'cat-label', text: meta.label }),
            h('span', { class: 'cat-count', text: String(c.items.length), 'aria-label': `${c.items.length} words` })),
          c.items.length
            ? h('ul', { class: 'entries' + (opts.fresh && c.ids && c.ids.some((id) => opts.fresh.includes(id)) ? ' fresh' : '') }, c.items)
            : h('p', { class: 'cat-empty', text: 'No words here yet.' }));
        list.append(d);
      });

      /* Reference browsing is kept apart from earned words. */
      const other = st.branch === 'office' ? 'workshop' : st.branch === 'workshop' ? 'office' : null;
      if (other && st.done['3.2.4'] && opts.reference !== false) {
        const meta = S3.CATEGORIES[other];
        list.append(
          h('p', { class: 'cats-divider', text: 'For reference' }),
          h('details', { class: 'cat reference', dataset: { cat: 'ref-' + other }, open: opts.open === 'ref-' + other },
            h('summary', null,
              h('span', { class: 'cat-icon' }, icon(meta.icon)),
              h('span', { class: 'cat-label', text: meta.label }),
              h('span', { class: 'cat-count ref', text: 'Reference' })),
            h('ul', { class: 'entries' }, S3.SETS[other].map((id) => wordEntry(id, [], draw)))));
      }
      if (clipIds.length && opts.manage !== false) {
        list.append(h('div', { class: 'cats-foot' },
          h('button', { type: 'button', class: 'btn quiet small', text: 'Delete all my recordings', onclick: async () => { await S3.Clips.clearAll(); draw(); } })));
      }
      container.replaceChildren(list);
    };
    draw();
    return { redraw: draw };
  }

  function myWords() {
    if (S3.App.locks.words) return null;
    if (S3.Recorder.isRecording) return null;
    return open({
      title: 'My Words', cls: 'words',
      icon: h('span', { class: 'panel-icon' }, icon('book')),
      render(body) { buildWords(body); }
    });
  }

  /* ---------- My Notes ---------- */
  function checklist(opts) {
    const st = S3.State.data;
    const item = (id, got) => h('li', { class: got ? 'got' : 'todo' },
      h('span', { class: 'check-mark', 'aria-hidden': 'true' }),
      h('span', { class: 'check-pic' }, img(id, { size: 'sm', alt: '' })),
      h('span', { class: 'check-text' }, h('strong', { text: S3.WORDS[id].name }), h('span', { text: got ? 'Collected' : 'To collect from front desk' })));
    return h('div', { class: 'checklist' + (opts && opts.compact ? ' compact' : '') },
      h('p', { class: 'checklist-head' }, h('span', { class: 'checklist-icon' }, icon('checklist')),
        h('span', { text: `${st.collected.length} collected · ${st.pending.length} to collect` })),
      h('ul', null, st.collected.map((id) => item(id, true)), st.pending.map((id) => item(id, false))));
  }

  const NOTE_ALT = {
    N01: 'Handwritten note. Please bring: 1. The long wire thing. 2. The cutting thing. 3. The sticky roll. 4. The red box with a cross.',
    N02: 'Corrected note. Please bring: 1. Extension cord. 2. Scissors. 3. Tape. 4. First-aid box.',
    N03: 'Sticky note. Scissors and tape – at the front desk.'
  };

  function myNotes() {
    if (S3.Recorder.isRecording) return null;
    const st = S3.State.data;
    return open({
      title: 'My Notes', cls: 'notes',
      render(body) {
        const answersHidden = S3.App.locks.notes;
        const cards = [];
        if (st.done['3.1.1']) cards.push(h('figure', { class: 'note-fig' }, img('N01', { alt: NOTE_ALT.N01 }), h('figcaption', { text: 'The note from the team' })));
        if (st.note.saved && !answersHidden) cards.push(h('figure', { class: 'note-fig' }, img('N02', { alt: NOTE_ALT.N02 }), h('figcaption', { text: 'Corrected note' })));
        if (st.stickyFound && !answersHidden) cards.push(h('figure', { class: 'note-fig small' }, img('N03', { alt: NOTE_ALT.N03 }), h('figcaption', { text: 'Sticky note from the cupboard' })));
        if (!cards.length) { body.append(h('p', { class: 'cat-empty', text: 'No notes yet.' })); return; }
        body.append(h('div', { class: 'note-grid' }, cards));
        if (st.note.saved && !answersHidden) body.append(checklist());
      }
    });
  }

  S3.Panels = { open, confirm, myWords, myNotes, buildWords, checklist, NOTE_ALT, isOpen: () => openCount > 0 };
})();
