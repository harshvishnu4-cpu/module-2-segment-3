/* Microphone capture (getUserMedia + MediaRecorder) and local clip storage (IndexedDB).
   Clips never leave the device and are never graded. */
(function () {
  'use strict';
  const S3 = (window.S3 = window.S3 || {});

  const TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/ogg'];
  let stream = null;
  let recorder = null;
  let chunks = [];
  let stopResolve = null;
  let onInterrupt = null;

  function pickType() {
    if (typeof MediaRecorder === 'undefined') return null;
    for (const t of TYPES) {
      try { if (MediaRecorder.isTypeSupported(t)) return t; } catch (e) { /* keep looking */ }
    }
    return '';
  }

  function releaseStream() {
    if (stream) {
      stream.getTracks().forEach((t) => { try { t.stop(); } catch (e) { /* ignore */ } });
      stream = null;
    }
  }

  const Recorder = {
    isRecording: false,

    supported() {
      return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && typeof MediaRecorder !== 'undefined' && window.isSecureContext !== false);
    },

    /* Starts only on request. Rejects with { code: 'unsupported' | 'denied' | 'missing' | 'failed' }. */
    async start(interruptHandler) {
      if (this.isRecording) return;
      if (!this.supported()) throw { code: 'unsupported' };
      S3.Speech.stop(); // stop playback first
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (err) {
        const name = (err && err.name) || '';
        if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') throw { code: 'denied' };
        if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') throw { code: 'missing' };
        throw { code: 'failed' };
      }
      const type = pickType();
      try {
        recorder = type ? new MediaRecorder(stream, { mimeType: type }) : new MediaRecorder(stream);
      } catch (e) {
        releaseStream();
        throw { code: 'unsupported' };
      }
      chunks = [];
      onInterrupt = interruptHandler || null;
      const rec = recorder;
      const myStream = stream;
      const myChunks = chunks;
      rec.addEventListener('dataavailable', (e) => { if (e.data && e.data.size) myChunks.push(e.data); });
      rec.addEventListener('stop', () => {
        myStream.getTracks().forEach((t) => { try { t.stop(); } catch (e) { /* ignore */ } });
        if (recorder !== rec) return; // cancelled or superseded
        const blob = myChunks.length ? new Blob(myChunks, { type: rec.mimeType || type || 'audio/webm' }) : null;
        this.isRecording = false;
        stream = null;
        recorder = null;
        const r = stopResolve;
        stopResolve = null;
        if (r) r(blob);
      });
      const interrupted = () => {
        if (!this.isRecording) return;
        const cb = onInterrupt;
        onInterrupt = null;
        this.cancel();
        if (cb) cb();
      };
      recorder.addEventListener('error', interrupted);
      stream.getTracks().forEach((t) => t.addEventListener('ended', interrupted));
      recorder.start();
      this.isRecording = true;
    },

    /* Resolves with the recorded Blob, or null if nothing was captured. */
    stop() {
      return new Promise((resolve) => {
        if (!recorder || !this.isRecording) { releaseStream(); return resolve(null); }
        stopResolve = resolve;
        onInterrupt = null;
        try { recorder.stop(); } catch (e) { this.isRecording = false; releaseStream(); stopResolve = null; resolve(null); }
      });
    },

    /* Drops any recording in progress and releases the microphone. */
    cancel() {
      onInterrupt = null;
      stopResolve = null;
      chunks = [];
      const rec = recorder;
      recorder = null;
      if (rec && rec.state !== 'inactive') { try { rec.stop(); } catch (e) { /* ignore */ } }
      this.isRecording = false;
      releaseStream();
    }
  };

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && Recorder.isRecording) {
      const cb = onInterrupt;
      Recorder.cancel();
      if (cb) cb();
    }
  });

  /* ---------- Clip store ---------- */
  const DB_NAME = () => `storeCupboard.segment3.clips.${S3.CONFIG.learnerId}`;
  const STORE = 'clips';
  const memory = new Map(); // session clips (also the fallback when IndexedDB is unavailable)

  function openDb() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(new Error('no indexedDB'));
      let req;
      try { req = indexedDB.open(DB_NAME(), 1); } catch (e) { return reject(e); }
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  function tx(mode, fn) {
    return openDb().then((db) => new Promise((resolve, reject) => {
      const t = db.transaction(STORE, mode);
      const out = fn(t.objectStore(STORE));
      t.oncomplete = () => { db.close(); resolve(out && out.result); };
      t.onerror = () => { db.close(); reject(t.error); };
      t.onabort = () => { db.close(); reject(t.error); };
    }));
  }

  const Clips = {
    /* Keeps a clip for this session; persists it only when the learner agreed to keep recordings. */
    async put(id, blob) {
      memory.set(id, blob);
      if (S3.State.data.prefs.keepClips === true) {
        try { await tx('readwrite', (s) => s.put(blob, id)); } catch (e) { /* stays in memory */ }
      }
    },
    async get(id) {
      if (memory.has(id)) return memory.get(id);
      try {
        const blob = await tx('readonly', (s) => s.get(id));
        return blob || null;
      } catch (e) { return null; }
    },
    async has(id) { return !!(await this.get(id)); },
    async remove(id) {
      memory.delete(id);
      try { await tx('readwrite', (s) => s.delete(id)); } catch (e) { /* ignore */ }
    },
    async persistSession() {
      for (const [id, blob] of memory) {
        try { await tx('readwrite', (s) => s.put(blob, id)); } catch (e) { /* ignore */ }
      }
    },
    async clearAll() {
      memory.clear();
      try { await tx('readwrite', (s) => s.clear()); } catch (e) { /* ignore */ }
    },
    async clearStored() {
      try { await tx('readwrite', (s) => s.clear()); } catch (e) { /* ignore */ }
    },
    /* ids persisted in IndexedDB only (not the session copies) */
    async storedIds() {
      try { return await tx('readonly', (s) => s.getAllKeys()); } catch (e) { return []; }
    },
    async ids() {
      const set = new Set(memory.keys());
      try { (await tx('readonly', (s) => s.getAllKeys())).forEach((k) => set.add(k)); } catch (e) { /* ignore */ }
      return Array.from(set);
    }
  };

  /* Plays a clip. Resolves when playback ends. Object URLs are always released. */
  let playing = null;
  function playBlob(blob) {
    stopBlob();
    return new Promise((resolve) => {
      const url = URL.createObjectURL(blob);
      const a = new Audio(url);
      const finish = () => { URL.revokeObjectURL(url); if (playing && playing.a === a) playing = null; resolve(); };
      playing = { a, finish };
      a.addEventListener('ended', finish);
      a.addEventListener('error', finish);
      a.play().catch(finish);
    });
  }
  function stopBlob() {
    if (playing) {
      const p = playing;
      playing = null;
      try { p.a.pause(); } catch (e) { /* ignore */ }
      p.finish();
    }
  }

  S3.Recorder = Recorder;
  S3.Clips = Clips;
  S3.playBlob = playBlob;
  S3.stopBlob = stopBlob;
})();
