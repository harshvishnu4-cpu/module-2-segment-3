/* One versioned state record per learner and segment, with a memory fallback. */
(function () {
  'use strict';
  const S3 = (window.S3 = window.S3 || {});
  const VERSION = 1;
  const key = () => `storeCupboard.v${VERSION}.${S3.CONFIG.learnerId}.segment3`;

  function fresh() {
    return {
      v: VERSION,
      segment: 3,
      screen: 'start',
      started: false,
      branch: null,
      branchLocked: false,
      done: {},            // screen id -> true once its completion condition is met
      phase: {},           // screen id -> phase name
      basket: [],          // current selection (max 4, unique)
      secured: [],         // correct items kept by the PIC: subset of [C01, C03]
      review: null,        // 3.1.4: { items: [...], index, checked }
      checks: 0,
      stickyFound: false,
      collected: [],
      pending: [],
      note: { fixed: [null, null, null, null], saved: false },
      order: {},           // activity id -> saved shuffle
      explored: { practice: [], office: [], workshop: [] },
      matches: { practice: [], branch: [], pairs: [] },
      speech: {},          // key -> 'recorded' | 'skipped'
      words: { common: [], office: [], workshop: [] },
      mcq: { tried: [], correct: false },
      handover: { r1: false, r2: false },
      quiz: {},            // question id -> chosen option index (first response only)
      complete: false,
      completeEmitted: false,
      completedAt: null,
      prefs: { muted: false, captions: true, keepClips: null }
    };
  }

  const State = {
    data: fresh(),
    persistent: true,

    load() {
      let raw = null;
      try {
        const probe = '__s3_probe__';
        localStorage.setItem(probe, '1');
        localStorage.removeItem(probe);
        raw = localStorage.getItem(key());
      } catch (e) {
        this.persistent = false;
      }
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.v === VERSION && parsed.segment === 3) {
            this.data = merge(fresh(), parsed);
          }
        } catch (e) { /* corrupt record: start fresh */ }
      }
      return this.data;
    },

    save() {
      if (!this.persistent) return;
      try {
        localStorage.setItem(key(), JSON.stringify(this.data));
      } catch (e) {
        this.persistent = false;
        if (S3.App) S3.App.showNotice();
      }
    },

    /* Clears only this segment's record. Sound and caption preferences are kept. */
    reset() {
      const prefs = this.data.prefs;
      this.data = fresh();
      this.data.prefs = Object.assign(this.data.prefs, { muted: prefs.muted, captions: prefs.captions });
      if (this.persistent) {
        try { localStorage.removeItem(key()); } catch (e) { /* ignore */ }
      }
    },

    fresh
  };

  function merge(base, saved) {
    Object.keys(saved).forEach((k) => {
      const b = base[k];
      const s = saved[k];
      if (b && typeof b === 'object' && !Array.isArray(b) && s && typeof s === 'object' && !Array.isArray(s)) {
        base[k] = merge(b, s);
      } else if (s !== undefined) {
        base[k] = s;
      }
    });
    return base;
  }

  S3.State = State;
})();
