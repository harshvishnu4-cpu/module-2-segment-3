/* Narration: plays quoted lines in order with captions.
   Source per cue: a local recording listed in S3.CONFIG.media.audio, otherwise browser speech synthesis.
   If neither can play, the caption still shows for a reading-time pause and the promise resolves. */
(function () {
  'use strict';
  const S3 = (window.S3 = window.S3 || {});
  const synth = 'speechSynthesis' in window ? window.speechSynthesis : null;

  let token = 0;          // increments on every stop(); stale sequences bail out
  let voices = [];
  let currentAudio = null;
  let lastCues = null;
  const pending = new Set(); // cancel functions for waits and utterances in flight

  function loadVoices() {
    if (!synth) return;
    voices = synth.getVoices().filter((v) => /^en([-_]|$)/i.test(v.lang));
  }
  if (synth) {
    loadVoices();
    if (typeof synth.addEventListener === 'function') synth.addEventListener('voiceschanged', loadVoices);
  }

  /* Distinct English voices per speaker where the device has them; pitch and rate otherwise. */
  const PROFILE = {
    narrator: { want: [/samantha/i, /google uk english female/i, /zira/i, /female/i, /en-in/i], pitch: 1.0, rate: 0.92 },
    model: { want: [/samantha/i, /google uk english female/i, /zira/i, /female/i], pitch: 1.05, rate: 0.85 },
    pic: { want: [/rishi/i, /google uk english male/i, /daniel/i, /david/i, /male/i], pitch: 0.82, rate: 0.92 },
    brother: { want: [/aaron/i, /alex/i, /google us english/i, /mark/i, /daniel/i], pitch: 1.12, rate: 0.96 },
    colleague: { want: [/daniel/i, /google uk english male/i, /rishi/i, /david/i], pitch: 0.95, rate: 0.94 }
  };
  function pickVoice(who) {
    if (!voices.length) loadVoices();
    if (!voices.length) return null;
    const p = PROFILE[who] || PROFILE.narrator;
    for (const re of p.want) {
      const v = voices.find((x) => re.test(x.name) || re.test(x.lang));
      if (v) return v;
    }
    return voices.find((v) => v.default) || voices[0];
  }

  function wait(ms, myToken) {
    return new Promise((resolve) => {
      const cancel = () => { clearTimeout(t); pending.delete(cancel); resolve(false); };
      const t = setTimeout(() => { pending.delete(cancel); resolve(myToken === token); }, ms);
      pending.add(cancel);
    });
  }
  const readingTime = (text) => Math.max(1400, Math.min(9000, text.length * 62));

  function playFile(src, myToken) {
    return new Promise((resolve) => {
      const a = new Audio(src);
      currentAudio = a;
      let settled = false;
      const cancel = () => finish(false);
      const finish = (ok) => { if (settled) return; settled = true; pending.delete(cancel); if (currentAudio === a) currentAudio = null; resolve(ok); };
      pending.add(cancel);
      a.addEventListener('ended', () => finish(true));
      a.addEventListener('error', () => finish(false));
      a.play().catch(() => finish(false));
    });
  }

  function speakTTS(cue, myToken) {
    return new Promise((resolve) => {
      if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return resolve(false);
      let settled = false;
      const cancel = () => done(false);
      const done = (ok) => { if (settled) return; settled = true; clearTimeout(guard); pending.delete(cancel); resolve(ok); };
      const u = new SpeechSynthesisUtterance(cue.text);
      const p = PROFILE[cue.who] || PROFILE.narrator;
      const v = pickVoice(cue.who);
      if (v) { u.voice = v; u.lang = v.lang; } else { u.lang = 'en-GB'; }
      u.pitch = p.pitch;
      u.rate = cue.rate || p.rate;
      u.onend = () => done(true);
      u.onerror = () => done(false);
      /* Some browsers never fire onend (no voices, background tab). Never leave the learner waiting. */
      const guard = setTimeout(() => done(false), 3500 + cue.text.length * 110);
      pending.add(cancel);
      try { synth.speak(u); } catch (e) { done(false); }
    });
  }

  const Speech = {
    get muted() { return !!S3.State.data.prefs.muted; },

    /* Called from the first user gesture so later speech is allowed. */
    unlock() {
      if (!synth) return;
      try {
        loadVoices();
        const u = new SpeechSynthesisUtterance(' ');
        u.volume = 0;
        synth.speak(u);
      } catch (e) { /* ignore */ }
    },

    /* Plays cues in order. Resolves true when all lines finished, false if interrupted. */
    async play(cues, opts) {
      opts = opts || {};
      this.stop();
      const myToken = token;
      const list = (Array.isArray(cues) ? cues : [cues]).filter(Boolean);
      if (opts.remember !== false) lastCues = list;
      for (const cue of list) {
        if (myToken !== token) return false;
        if (S3.Recorder && S3.Recorder.isRecording) return false; // never talk over a recording
        if (opts.caption !== false) S3.UI.caption(cue, opts.kind);
        if (opts.onLine) opts.onLine(cue);
        const started = Date.now();
        let ok = false;
        if (!this.muted) {
          const file = cue.cue && S3.CONFIG.media.audio[cue.cue];
          if (file) ok = await playFile(file, myToken);
          if (!ok && myToken === token) ok = await speakTTS(cue, myToken);
        }
        if (myToken !== token) return false;
        if (!ok) {
          const left = readingTime(cue.text) - (Date.now() - started);
          if (left > 0) await wait(left, myToken);
        } else {
          await wait(260, myToken);
        }
        if (myToken !== token) return false;
      }
      if (opts.caption !== false && opts.kind !== 'ok' && opts.kind !== 'try') S3.UI.captionDone();
      return true;
    },

    /* A single word or phrase (pronunciation help). Not remembered for Replay. */
    word(text, who) {
      return this.play([{ who: who || 'model', text }], { remember: false, caption: false });
    },

    replay() {
      if (lastCues && lastCues.length) return this.play(lastCues);
      return Promise.resolve(false);
    },

    setReplay(cues) { lastCues = cues && cues.length ? cues : null; },
    hasReplay() { return !!(lastCues && lastCues.length); },

    stop() {
      token++;
      Array.from(pending).forEach((cancel) => cancel());
      pending.clear();
      if (currentAudio) { try { currentAudio.pause(); } catch (e) { /* ignore */ } currentAudio = null; }
      if (synth) { try { synth.cancel(); } catch (e) { /* ignore */ } }
    }
  };

  S3.Speech = Speech;
})();
