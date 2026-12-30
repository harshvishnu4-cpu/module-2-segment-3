#!/usr/bin/env node
/* End-to-end checks for The Store Cupboard · Segment 3.
   Needs a running server (npm start) and puppeteer-core with a local Chrome.
   Usage: node tests/e2e.mjs [baseUrl]            default http://localhost:8080
   CHROME=/path/to/chrome overrides the browser binary. */
import puppeteer from 'puppeteer-core';

const BASE = process.argv[2] || 'http://localhost:8080';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const results = [];
const problems = [];
let group = '';
const check = (name, ok, detail) => {
  results.push({ group, name, ok: !!ok, detail });
  console.log(`${ok ? '  ok  ' : '  FAIL'} ${group} · ${name}${ok || detail === undefined ? '' : ' -> ' + JSON.stringify(detail)}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: 'new',
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--mute-audio']
});

async function newPage(opts = {}) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport({ width: opts.w || 1440, height: opts.h || 900, deviceScaleFactor: 1, hasTouch: !!opts.touch });
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => problems.push(`requestfailed: ${r.url()}`));
  page.on('response', (r) => { if (r.status() >= 400) problems.push(`http ${r.status()}: ${r.url()}`); });
  /* Speech is stubbed so tests are fast and every utterance is recorded. */
  await page.evaluateOnNewDocument((micMode) => {
    window.__spoken = [];
    window.__events = [];
    window.addEventListener('segmentComplete', (e) => window.__events.push(e.detail));
    const synth = window.speechSynthesis;
    if (synth) {
      synth.speak = (u) => { if (u.text.trim()) window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 15); };
      synth.cancel = () => {};
    }
    if (micMode === 'denied') {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('denied', 'NotAllowedError'));
    } else if (micMode === 'missing') {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('none', 'NotFoundError'));
    } else {
      const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async (c) => { const s = await real(c); window.__stream = s; return s; };
    }
  }, opts.mic || 'allowed');
  await page.goto(`${BASE}/${opts.dev === false ? '' : '?dev=1'}`, { waitUntil: 'networkidle0' });
  await page.addStyleTag({ content: '.dev{display:none!important}' });
  return page;
}

const st = (page) => page.evaluate(() => JSON.parse(JSON.stringify(S3.State.data)));
const screen = (page) => page.evaluate(() => S3.App.current());
const msg = (page) => page.evaluate(() => { const l = document.querySelector('#message.show .line'); return l ? l.textContent : ''; });
const click = (page, sel) => page.evaluate((s) => { const el = document.querySelector(s); if (!el) throw new Error('missing ' + s); el.click(); }, sel);
const exists = (page, sel) => page.evaluate((s) => !!document.querySelector(s), sel);
const nextEnabled = (page) => page.evaluate(() => { const b = document.getElementById('btnNext'); return !b.hidden && b.getAttribute('aria-disabled') !== 'true'; });
const next = async (page) => { await click(page, '#btnNext'); await sleep(120); };
const jump = async (page, id, branch) => { await page.evaluate((i, b) => S3.Dev.jump(i, b), id, branch || 'office'); await sleep(150); };
const spoken = (page) => page.evaluate(() => window.__spoken.slice());
const clearSpoken = (page) => page.evaluate(() => { window.__spoken.length = 0; });
const begin = async (page) => { await click(page, '.start-card .btn.primary'); await sleep(200); };
const reload = async (page) => { await page.reload({ waitUntil: 'networkidle0' }); await page.addStyleTag({ content: '.dev{display:none!important}' }); };
const hot = (id) => `.hotspot[data-id="${id}"]`;

/* ================= 1. assets ================= */
group = '1 assets';
{
  const page = await newPage();
  const r = await page.evaluate(() => S3.Dev.checkAssets());
  const keys = await page.evaluate(() => Object.keys(S3.MANIFEST));
  check('58 unique keys in the manifest', keys.length === 58 && new Set(keys).size === 58, keys.length);
  check('58 local PNG originals decode at their recorded size', r.ok === 58 && r.failed.length === 0, r);
  const paths = await page.evaluate(() => Object.values(S3.MANIFEST).map((m) => m.src));
  check('paths keep spaces and case, all .png under assets/', paths.every((p) => p.startsWith('assets/') && p.endsWith('.png')) && paths.some((p) => p.includes('Choice cards/')));
  check('33 numbered screens are configured', await page.evaluate(() => S3.NUMBERED.length === 33 && S3.NUMBERED.every((id) => S3.SCREENS[id] && S3.Renderers[S3.SCREENS[id].type])));
  await page.close();
}

/* ================= 2. baskets, sticky note, checklist ================= */
group = '2 basket';
{
  const page = await newPage();
  await begin(page);
  check('Begin opens 3.1.1', (await screen(page)) === '3.1.1');
  await sleep(500);
  check('PIC line is spoken without the speaker name', (await spoken(page)).includes('Here is a note from the team. Please bring these four things from the store room.'));
  await next(page);
  check('3.1.2 reads the note', (await screen(page)) === '3.1.2' && await exists(page, '.note-reveal img[data-art="N01"]'));
  await next(page);
  check('3.1.3 cupboard', (await screen(page)) === '3.1.3');
  check('sticky note is not a control before discovery', !(await exists(page, '.hotspot.sticky')));
  check('ten story objects are real buttons with no names', await page.evaluate(() => {
    const hs = Array.from(document.querySelectorAll('#stage button.hotspot'));
    const names = Object.values(S3.WORDS).map((w) => w.name.toLowerCase());
    return hs.length === 10 && hs.every((b) => !names.includes(b.getAttribute('aria-label').toLowerCase()));
  }));

  // empty check
  await next(page);
  check('empty basket gives a neutral prompt', (await screen(page)) === '3.1.4' && (await msg(page)).startsWith('Your basket is empty'));
  check('empty check awards nothing', (await st(page)).secured.length === 0);
  await next(page);
  check('guided back to the cupboard', (await screen(page)) === '3.1.3');

  // wrong basket: charger, cutter, mop, broom, then a fifth, then remove one
  for (const id of ['C02', 'C06', 'C09', 'C10']) await click(page, hot(id));
  check('four unique choices', (await st(page)).basket.length === 4);
  await click(page, hot('C12'));
  check('a fifth choice is refused', (await st(page)).basket.length === 4 && (await msg(page)).includes('basket is full'));
  await click(page, '.basket-slot.filled[aria-label^="Remove"]:last-of-type');
  check('a selection can be removed', (await st(page)).basket.join() === 'C02,C06,C09');
  check('no correct or incorrect marks during the first attempt', !(await exists(page, '#stage .ok, #stage .right, #stage .wrong')));
  await next(page);
  check('charger is compared with the extension cord', (await msg(page)) === 'This is a charger. We need an extension cord.' && await exists(page, '.cmp-card.need img[data-art="C01"]'));
  await next(page);
  check('cutter is compared with scissors', (await msg(page)) === 'This is a cutter. We need scissors for cutting paper.' && await exists(page, '.cmp-card.need img[data-art="C05"]'));
  await next(page);
  check('other distractor: use plus outstanding request', (await msg(page)) === 'This is a mop. It cleans floors. Look at the note again: the long wire thing.');
  await next(page);
  check('nothing secured: guided return', (await msg(page)) === 'Go back to the cupboard and look again.' && (await st(page)).secured.length === 0);
  await next(page);
  check('incorrect things returned to the cupboard', (await st(page)).basket.length === 0 && (await screen(page)) === '3.1.3');

  // partial: only the extension cord
  await click(page, hot('C01'));
  await next(page);
  check('correct item confirmed', (await msg(page)) === 'Yes, this is the extension cord.');
  await next(page);
  check('one found: guided return for the remainder', (await msg(page)).startsWith('One more thing'));
  check('3.1.5 stays closed with one item', !(await st(page)).done['3.1.4']);
  await next(page);
  check('correct item stays in the basket', (await st(page)).basket.join() === 'C01' && await page.evaluate((s) => document.querySelector(s).disabled, hot('C01')));

  // glue stick and tool box comparisons, then the first-aid box
  await click(page, hot('C08')); await click(page, hot('C04')); await click(page, hot('C03'));
  await next(page);
  check('glue stick is compared with tape', (await msg(page)).startsWith('This is a glue stick.') && await exists(page, '.cmp-card.need img[data-art="C07"]'));
  await next(page);
  check('tool box is compared with the first-aid box', (await msg(page)) === 'This is a tool box. We need a first-aid box.' && await exists(page, '.cmp-card.need img[data-art="C03"]'));
  await next(page);
  check('first-aid box confirmed', (await msg(page)) === 'Yes, this is the first-aid box.');
  await next(page);
  check('both secured, basket holds exactly the two', (await st(page)).basket.sort().join() === 'C01,C03' && await nextEnabled(page));
  await next(page);
  check('3.1.5 opens once both targets are secured', (await screen(page)) === '3.1.5');
  check('sticky note is now a control; nothing pending yet', await exists(page, 'button.hotspot.sticky') && (await st(page)).pending.length === 0);
  check('3.1.5 cannot be passed before the sticky note', !(await nextEnabled(page)));
  await click(page, 'button.hotspot.sticky');
  await sleep(200);
  let s = await st(page);
  check('sticky note sets pending = [C05, C07]', s.pending.join() === 'C05,C07' && s.collected.join() === 'C01,C03' && s.stickyFound);
  check('sticky note text and feedback', await exists(page, '.sticky-open img[data-art="N03"]') && (await msg(page)) === 'You found two things. The other two are at the front desk.');
  check('basket is not forced to four', s.basket.length === 2);

  await reload(page);
  check('reload returns to the start gate with saved progress', await page.evaluate(() => document.querySelector('.start-card .btn.primary').textContent === 'Continue'));
  await begin(page);
  s = await st(page);
  check('exact progress restored after reload', (await screen(page)) === '3.1.5' && s.stickyFound && s.pending.join() === 'C05,C07' && await exists(page, '.sticky-open'));
  await page.close();
}

/* ================= 3. fix the note, practice ================= */
group = '3 note + practice';
{
  const page = await newPage({ touch: true });
  await begin(page);
  await jump(page, '3.1.6');
  check('eight tiles, shuffled once and saved', (await page.$$eval('.tile', (t) => t.length)) === 8 && (await st(page)).order.note.length === 8);
  const order1 = (await st(page)).order.note.join();
  check('My Notes hides answers during the attempt', await page.evaluate(() => S3.App.locks.notes === true));

  // touch: tap tile then target (wrong first)
  const tap = async (sel) => { const el = await page.$(sel); await el.tap(); await sleep(80); };
  await tap('.tile[data-tile="C02"]');
  await tap('.slot[data-target="0"]');
  check('wrong tile returns with feedback', (await msg(page)) === 'Think about what the object is used for.' && await exists(page, '.tile[data-tile="C02"]') && !(await st(page)).note.fixed[0]);
  await tap('.tile[data-tile="C01"]');
  await tap('.slot[data-target="0"]');
  check('touch: line 1 fixed with the exact name', (await st(page)).note.fixed[0] === 'C01' && (await msg(page)) === 'That is the exact name.');
  await tap('.tile[data-tile="C05"]');
  await tap('.slot[data-target="1"]');
  check('touch: line 2 fixed', (await st(page)).note.fixed[1] === 'C05');

  // Escape cancels a selection
  await page.focus('.tile[data-tile="C07"]');
  await page.keyboard.press('Enter');
  check('keyboard selects a tile', await page.evaluate(() => document.querySelector('.tile[data-tile="C07"]').getAttribute('aria-pressed') === 'true'));
  await page.keyboard.press('Escape');
  check('Escape cancels', await page.evaluate(() => document.querySelector('.tile[data-tile="C07"]').getAttribute('aria-pressed') === 'false'));
  // keyboard: Enter on tile, Space on target
  await page.focus('.tile[data-tile="C07"]');
  await page.keyboard.press('Enter');
  await page.focus('.slot[data-target="2"]');
  await page.keyboard.press('Space');
  await sleep(80);
  check('keyboard: line 3 fixed', (await st(page)).note.fixed[2] === 'C07');

  await reload(page); await begin(page);
  check('reload keeps fixed lines and tile order', (await st(page)).note.fixed.slice(0, 3).join() === 'C01,C05,C07' && (await st(page)).order.note.join() === order1 && (await page.$$eval('.tile', (t) => t.length)) === 5);

  // pointer drag for the last line
  const from = await (await page.$('.tile[data-tile="C03"]')).boundingBox();
  const to = await (await page.$('.slot[data-target="3"]')).boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y - 60, { steps: 6 });
  check('drag shows a ghost tile', await exists(page, '.tile-ghost'));
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 10 });
  await page.mouse.up();
  await sleep(120);
  let s = await st(page);
  check('drag: line 4 fixed, all four in order [C01, C05, C07, C03]', s.note.fixed.join() === 'C01,C05,C07,C03' && s.done['3.1.6'] && !(await exists(page, '.tile-ghost')));
  await next(page);
  s = await st(page);
  check('3.1.7 saves the corrected note and the 2 + 2 checklist', (await screen(page)) === '3.1.7' && s.note.saved && s.collected.length === 2 && s.pending.length === 2 && (await page.$$eval('.checklist li.got', (l) => l.length)) === 2 && (await page.$$eval('.checklist li.todo', (l) => l.length)) === 2);
  await next(page);

  // practice: exploration
  check('3.1.8 practice badge and twelve objects', (await screen(page)) === '3.1.8' && await exists(page, '.practice-badge .ico-star') && (await page.$$eval('#stage button.hotspot', (b) => b.length)) === 12);
  await sleep(400);
  check('practice introduction narration used on entry', (await spoken(page)).includes('Let us learn the names of the things in this cupboard. Tap each thing to hear its name and use.'));
  for (let i = 0; i < 4; i++) await click(page, hot('C01'));
  check('repeated taps never inflate the exploration count', (await st(page)).explored.practice.length === 1);
  check('word card shows picture, name, use and audio', await page.evaluate(() => { const c = document.querySelector('.word-card'); return c && c.querySelector('img') && c.querySelector('.word-name').textContent === 'Extension cord' && c.querySelector('.word-use').textContent === 'Connects devices to a distant power supply.' && !!c.querySelector('.art-btn'); }));
  check('labels stay closed until all twelve are explored', !(await nextEnabled(page)));
  for (const id of await page.evaluate(() => S3.SETS.common)) await click(page, hot(id));
  check('twelve distinct explorations', (await st(page)).explored.practice.length === 12 && await nextEnabled(page));
  await sleep(300);
  await clearSpoken(page);
  await next(page);
  await sleep(500);
  const names = await page.evaluate(() => S3.SETS.common.map((id) => S3.WORDS[id].name));
  check('label prompt does not repeat the exploration sentence', (await spoken(page)).join('|') === 'Then match the names to the correct things.');
  check('twelve name tiles, My Words suppressed', (await page.$$eval('.tile', (t) => t.length)) === 12 && await page.evaluate(() => S3.App.locks.words));
  await clearSpoken(page);
  // one wrong attempt, then all twelve
  await click(page, '.tile[data-tile="C02"]'); await click(page, '.hotspot[data-target="C01"]');
  check('wrong label returns the tile', (await st(page)).matches.practice.length === 0 && await exists(page, '.tile[data-tile="C02"]'));
  await click(page, hot('C05'));
  check('no name card opens during labelling', !(await exists(page, '.word-card')));
  for (const id of await page.evaluate(() => S3.SETS.common)) { await click(page, `.tile[data-tile="${id}"]`); await click(page, `.hotspot[data-target="${id}"]`); }
  await sleep(300);
  s = await st(page);
  const said = await spoken(page);
  check('first labelling attempt has no name audio', !said.some((t) => names.some((n) => t.includes(n))), said);
  check('twelve labels matched and twelve common words saved', s.matches.practice.length === 12 && s.words.common.length === 12 && s.phase['3.1.8'] === 'done' && s.done['3.1.8']);
  await reload(page); await begin(page);
  s = await st(page);
  check('checklist is still two plus two after practice and reload', s.collected.join() === 'C01,C03' && s.pending.join() === 'C05,C07' && (await screen(page)) === '3.1.8');
  await next(page);
  check('3.1.9 wrap-up has no extra quiz', (await screen(page)) === '3.1.9' && await nextEnabled(page) && !(await exists(page, '.option')));
  await next(page);
  check('stage 3.2 follows', (await screen(page)) === '3.2.1');
  await page.close();
}

/* ================= 4. both routes, My Words, microphone ================= */
for (const branch of ['office', 'workshop']) {
  group = `4 route ${branch}`;
  const other = branch === 'office' ? 'workshop' : 'office';
  const page = await newPage();
  await begin(page);
  await jump(page, '3.2.1');
  check('no branch before the choice', (await st(page)).branch === null && !(await nextEnabled(page)));
  await click(page, `.choice-card[data-branch="${branch}"]`);
  await next(page);
  const exploreId = branch === 'office' ? '3.2.2' : '3.2.3';
  check(`choice routes to ${exploreId}`, (await screen(page)) === exploreId && (await st(page)).branch === branch);
  const ids = await page.evaluate((b) => S3.SETS[b], branch);
  await click(page, hot(ids[0])); await click(page, hot(ids[0]));
  check('exploration counts distinct objects', (await st(page)).explored[branch].length === 1 && !(await nextEnabled(page)));
  for (const id of ids) await click(page, hot(id));
  check('six distinct explorations', (await st(page)).explored[branch].length === 6 && await nextEnabled(page));
  await next(page);
  check('3.2.4 follows directly', (await screen(page)) === '3.2.4' && (await page.$$eval('.tile', (t) => t.length)) === 6);

  // first word: wrong then right, then a real recording (fake microphone)
  await click(page, `.tile[data-tile="${ids[1]}"]`); await click(page, `.hotspot[data-target="${ids[0]}"]`);
  check('incorrect label feedback', (await msg(page)) === 'Think about what it does.');
  await click(page, `.tile[data-tile="${ids[0]}"]`); await click(page, `.hotspot[data-target="${ids[0]}"]`);
  const name0 = await page.evaluate((id) => S3.WORDS[id].name, ids[0]);
  check('correct label feedback names the object', (await msg(page)) === `Yes, this is the ${name0.toLowerCase()}.`);
  check('listen and record controls appear after a correct match', await exists(page, '.say-listen') && await exists(page, '.say-rec') && await exists(page, '.say-skip'));
  await clearSpoken(page);
  await click(page, '.say-rec');
  await page.waitForSelector('.say-stop', { timeout: 5000 });
  check('recording starts only on request', await page.evaluate(() => S3.Recorder.isRecording));
  await page.evaluate(() => S3.Speech.play([{ who: 'model', text: 'MODEL OVER RECORDING' }]));
  await sleep(200);
  check('no model audio plays over a recording', !(await spoken(page)).includes('MODEL OVER RECORDING'));
  await sleep(900);
  await click(page, '.say-stop');
  await page.waitForSelector('.say-play', { timeout: 5000 });
  let s = await st(page);
  check('recording saved as "recorded"; replay, record again and compare offered', s.speech[ids[0]] === 'recorded' && await exists(page, '.say-compare') && await page.evaluate(() => document.querySelector('.say-rec > .sr-only').textContent === 'Record again'));
  check('microphone tracks stopped after recording', await page.evaluate(() => window.__stream.getTracks().every((t) => t.readyState === 'ended')));
  check('permission to keep clips is asked, nothing stored yet', await exists(page, '.say-keep') && (await page.evaluate(() => S3.Clips.storedIds().then((x) => x.length))) === 0);
  await page.evaluate(() => Array.from(document.querySelectorAll('.say-keep .btn')).find((b) => b.textContent === 'Keep').click());
  await sleep(300);
  check('kept clip is stored locally in IndexedDB', (await page.evaluate((id) => S3.Clips.storedIds().then((x) => x.includes(id)), ids[0])) && (await st(page)).prefs.keepClips === true);
  await click(page, '.say-more');

  // interrupted recording on the second word
  await click(page, `.tile[data-tile="${ids[1]}"]`); await click(page, `.hotspot[data-target="${ids[1]}"]`);
  await click(page, '.say-rec');
  await page.waitForSelector('.say-stop', { timeout: 5000 });
  await page.evaluate(() => window.__stream.getTracks().forEach((t) => t.dispatchEvent(new Event('ended'))));
  await sleep(200);
  check('interrupted recording: message, no status, skip still offered', (await page.evaluate(() => document.querySelector('.say-note').textContent)).includes('stopped early') && !(await st(page)).speech[ids[1]] && await exists(page, '.say-skip') && !(await page.evaluate(() => S3.Recorder.isRecording)));
  await click(page, '.say-skip');
  check('skip is stored as "skipped", distinct from a recording', (await st(page)).speech[ids[1]] === 'skipped' && (await st(page)).speech[ids[0]] === 'recorded');
  check('quiz stays closed until all six are matched', !(await nextEnabled(page)));
  for (const id of ids.slice(2)) {
    await click(page, `.tile[data-tile="${id}"]`); await click(page, `.hotspot[data-target="${id}"]`);
    await click(page, '.say-skip');
  }
  s = await st(page);
  check('six matches, six speaking opportunities, six entries saved', s.matches.branch.length === 6 && ids.every((id) => s.speech[id]) && s.words[branch].length === 6 && s.done['3.2.4'] && await nextEnabled(page));
  check(`earned words: 12 common + 6 ${branch}, none for the other`, s.words.common.length === 12 && s.words[other].length === 0);
  await next(page);
  check('3.2.5 lists the four categories with six new entries', (await screen(page)) === '3.2.5' && await page.evaluate((b) => {
    const cats = Array.from(document.querySelectorAll('.words-inline details.cat')).map((d) => d.dataset.cat);
    return cats.join() === ['signs', 'warning', 'common', b].join() && document.querySelectorAll(`.words-inline details[data-cat="${b}"] .entry`).length === 6 && document.querySelectorAll('.words-inline details[data-cat="signs"] .cat-empty').length === 1;
  }, branch));

  // My Words panel: browse the other category, close, branch unchanged
  await page.focus('#btnWords');
  await click(page, '#btnWords');
  await sleep(200);
  check('My Words opens as a panel with the earned recording', await exists(page, 'dialog.words[open]') && await exists(page, `dialog.words .entry[data-word="${ids[0]}"] .entry-clip`));
  check('other workplace is a separate reference category', await exists(page, `dialog.words details.reference[data-cat="ref-${other}"]`) && (await page.$$eval('dialog.words details.reference .entry', (e) => e.length)) === 6);
  await click(page, `dialog.words details[data-cat="ref-${other}"] summary`);
  await page.keyboard.press('Escape');
  await sleep(200);
  s = await st(page);
  check('panel closes, focus returns, same activity', !(await exists(page, 'dialog.words')) && (await screen(page)) === '3.2.5' && await page.evaluate(() => document.activeElement.id === 'btnWords'));
  check('browsing the other category leaves the branch and earned words unchanged', s.branch === branch && s.words[other].length === 0 && (await page.evaluate(() => S3.quizIds(S3.State.data.branch).slice(6).join())) === (branch === 'office' ? '3.5.8,3.5.9' : '3.5.10,3.5.11'));
  await click(page, '#btnWords'); await sleep(150);
  await page.evaluate((id) => document.querySelector(`dialog.words .entry[data-word="${id}"] .entry-clip .btn.quiet`).click(), ids[0]);
  await sleep(300);
  check('a kept recording can be deleted', !(await page.evaluate((id) => S3.Clips.ids().then((x) => x.includes(id)), ids[0])));
  await page.keyboard.press('Escape');
  await next(page);
  check('stage 3.3 follows', (await screen(page)) === '3.3.1');
  await page.close();
}

group = '4 microphone denied';
for (const mic of ['denied', 'missing']) {
  const page = await newPage({ mic });
  await begin(page);
  await jump(page, '3.2.4');
  await page.evaluate(() => { const st = S3.State.data; st.matches.branch = []; st.speech = {}; st.words.office = []; st.done['3.2.4'] = false; S3.App.go('3.2.4'); });
  await click(page, '.tile[data-tile="C13"]'); await click(page, '.hotspot[data-target="C13"]');
  await click(page, '.say-rec');
  await sleep(300);
  check(`${mic} microphone: clear message and explicit skip`, (await page.evaluate(() => (document.querySelector('.say-note') || {}).textContent || '')).includes('skip the recording') && await exists(page, '.say-skip'));
  await click(page, '.say-skip');
  for (const id of ['C14', 'C15', 'C16', 'C17', 'C18']) { await click(page, `.tile[data-tile="${id}"]`); await click(page, `.hotspot[data-target="${id}"]`); await click(page, '.say-skip'); }
  check(`${mic} microphone: skipped recordings never block the next screen`, await nextEnabled(page) && Object.values((await st(page)).speech).every((v) => v === 'skipped'));
  await page.close();
}

/* ================= 5. brand pairs, comprehension, describe, handovers ================= */
group = '5 names + tools';
{
  const page = await newPage();
  await begin(page);
  await jump(page, '3.3.1');
  check('reading card: title, passage, four pictures, tappable words', await page.evaluate(() => document.querySelector('.reading-card h2').textContent === 'One Thing, Two Names' && document.querySelectorAll('.reading-pics img').length === 4 && document.querySelectorAll('.term').length >= 10 && !!document.querySelector('.reading-fig img[data-art="C29"]')));
  await clearSpoken(page);
  await page.evaluate(() => Array.from(document.querySelectorAll('.term')).find((t) => t.textContent === 'insulated flask').click());
  await sleep(100);
  check('difficult words are pronounced on tap', (await spoken(page)).includes('insulated flask'));
  check('reading waits for the learner', (await screen(page)) === '3.3.1');
  await next(page);

  check('four brand tiles and four shuffled common-name cards', (await page.$$eval('.tiles.brands .tile', (t) => t.map((x) => x.textContent).join())) === 'Xerox,Thermos,Fevicol,Band-Aid' && (await st(page)).order.pairs.length === 4);
  await click(page, '.tile[data-tile="C25"]'); await click(page, '.product[data-target="C26"]');
  check('wrong pair: try-again feedback', (await msg(page)) === 'Look at the picture and try again.' && (await st(page)).matches.pairs.length === 0);
  for (const id of ['C25', 'C26', 'C27', 'C28']) { await click(page, `.tile[data-tile="${id}"]`); await click(page, `.product[data-target="${id}"]`); }
  check('all four pairs stay connected', (await st(page)).matches.pairs.length === 4 && (await page.$$eval('.product.locked .product-link', (l) => l.map((x) => x.textContent).sort().join())) === 'Band-Aid,Fevicol,Thermos,Xerox' && (await msg(page)) === 'That is the common name.');
  await next(page);

  check('3.3.3 shows the brand name in the bubble and three options', (await page.evaluate(() => document.querySelector('.bubble-text').textContent)) === 'Xerox' && (await page.$$eval('.option', (o) => o.length)) === 3);
  await click(page, '.option:nth-child(1)');
  check('wrong answer: hint, stays open', (await msg(page)) === 'Think about someone who has never heard that brand name.' && !(await nextEnabled(page)));
  await click(page, '.option:nth-child(3)');
  check('second wrong answer still retries', !(await st(page)).mcq.correct);
  await click(page, '.option:nth-child(2)');
  check('answer B completes the check', (await st(page)).mcq.correct && (await msg(page)) === 'Yes. Not everyone knows the same brand names.' && await nextEnabled(page));
  await next(page);

  await sleep(500);
  let said = await spoken(page);
  check('3.3.4 question and prompt are spoken in order', said.indexOf('What is a stapler?') >= 0 && said.indexOf('Tell your colleague what it does.') > said.indexOf('What is a stapler?'));
  check('stapler model is withheld before an attempt', !said.includes('It is used to join sheets of paper.') && (await page.evaluate(() => document.querySelector('.say-frame').textContent)) === 'It is used to _____.' && !(await exists(page, '.say-listen')));
  await clearSpoken(page);
  await click(page, '.say-rec');
  await page.waitForSelector('.say-stop', { timeout: 5000 });
  await sleep(700);
  check('nothing is spoken while recording', (await spoken(page)).length === 0);
  await click(page, '.say-stop');
  await page.waitForSelector('.say-play', { timeout: 5000 });
  await sleep(700);
  said = await spoken(page);
  check('model then narrator play only after the attempt', said.join('|') === 'It is used to join sheets of paper.|When someone does not know the name, explain what the thing does.', said);
  check('describe attempt saved, never graded', (await st(page)).speech.describe === 'recorded' && (await page.evaluate(() => document.querySelector('.say-frame').textContent)) === 'It is used to join sheets of paper.');
  await next(page);

  check('3.4.1 shows the living room and the My Words help', (await screen(page)) === '3.4.1' && await exists(page, '.help-words') && await exists(page, '.scene-img[data-art="SC10"]'));
  await next(page);
  check('3.4.2 uses SC10 with six tools before the choice', await exists(page, '.scene-img[data-art="SC10"]') && (await page.$$eval('#stage button.hotspot', (b) => b.length)) === 6);
  await click(page, hot('C19'));
  check('wrong tool: hint, tool stays in the tray', (await msg(page)) === 'He needs something for turning screws. Check My Words.' && !(await st(page)).handover.r1 && await exists(page, hot('C19')));
  await clearSpoken(page);
  await click(page, hot('C20'));
  check('correct tool moves towards the hand', await exists(page, '.fly img[data-art="C20"]'));
  await page.waitForSelector('.say-rec', { timeout: 6000 });
  check('scene cross-fades to SC11', await exists(page, '.scene-img[data-art="SC11"]') && !(await exists(page, '.scene-img[data-art="SC10"]')) && (await msg(page)) === 'A screwdriver is used to turn screws.');
  check('model sentence withheld until the attempt', !(await spoken(page)).includes('Here is the screwdriver.') && (await page.evaluate(() => document.querySelector('.say-frame').textContent)) === 'Here is the _____.');
  await click(page, '.say-skip');
  await sleep(500);
  check('after the skip the model plays', (await spoken(page)).includes('Here is the screwdriver.') && (await st(page)).speech.r1 === 'skipped' && await nextEnabled(page));
  await next(page);
  check('3.4.3 resets the tray on SC10', (await screen(page)) === '3.4.3' && await exists(page, '.scene-img[data-art="SC10"]') && (await page.$$eval('#stage button.hotspot:not(:disabled)', (b) => b.length)) === 6);
  await click(page, hot('C20'));
  check('screwdriver is wrong for request 2', (await msg(page)) === 'He needs something to measure the shelf.' && !(await st(page)).handover.r2);
  await clearSpoken(page);
  await click(page, hot('C23'));
  await page.waitForSelector('.say-rec', { timeout: 6000 });
  check('measuring tape handover cross-fades to SC12', await exists(page, '.scene-img[data-art="SC12"]') && (await msg(page)) === 'Measuring tape is used to measure length.');
  await click(page, '.say-skip');
  await sleep(700);
  said = await spoken(page);
  check('model then the brother\'s thanks', said.indexOf('Here is the measuring tape.') >= 0 && said.indexOf('Thank you!') > said.indexOf('Here is the measuring tape.'), said);
  const s = await st(page);
  check('work checklist unchanged by the home task', s.collected.join() === 'C01,C03' && s.pending.join() === 'C05,C07');
  await next(page);
  check('stage 3.5 follows', (await screen(page)) === '3.5.1');
  await page.close();
}

/* ================= 6. quiz and completion ================= */
for (const [branch, key] of [['office', 'DCDCCABD'], ['workshop', 'DCDCCAAC']]) {
  group = `6 quiz ${branch}`;
  const page = await newPage();
  await begin(page);
  await jump(page, '3.5.1', branch);
  const ids = await page.evaluate(() => S3.quizIds(S3.State.data.branch));
  check('exactly eight questions', ids.length === 8, ids);
  check(`answer key ${key}`, (await page.evaluate((list) => list.map((id) => 'ABCD'[S3.QUIZ[id].answer]).join(''), ids)) === key);
  check('first quiz image is C05 with no visible name', await exists(page, '.quiz-card img[data-art="C05"]') && await page.evaluate(() => !/scissors/i.test(document.getElementById('stage').textContent + document.querySelector('.quiz-card img').alt)));
  await sleep(300);
  await clearSpoken(page);
  await next(page);
  check('question 1 of 8, A–D order kept', (await screen(page)) === '3.5.2' && (await page.$$eval('.option .option-text', (o) => o.map((x) => x.textContent).join())) === 'Knife,Cutter,Stapler,Scissors' && (await page.evaluate(() => document.getElementById('counter').textContent)) === 'Question 1 of 8');
  await sleep(200);
  check('no object-name audio or hints before the first response', (await spoken(page)).length === 0 && await page.evaluate(() => S3.App.locks.words) && !(await nextEnabled(page)));
  // wrong first response, then a double tap on the right one
  await click(page, '.option:nth-child(1)');
  await click(page, '.option:nth-child(4)'); await click(page, '.option:nth-child(4)');
  let s = await st(page);
  check('wrong first response is locked; later taps do not count', s.quiz['3.5.2'] === 0 && (await msg(page)) === 'These are scissors. They are used to cut paper.' && await exists(page, '.option:nth-child(4).right') && await exists(page, '.option:nth-child(1).wrong') && await nextEnabled(page));
  await next(page);
  check('question 2', (await screen(page)) === '3.5.3');
  await click(page, '#btnBack'); await sleep(120);
  check('Back keeps the locked answer', (await screen(page)) === '3.5.2' && (await st(page)).quiz['3.5.2'] === 0 && await exists(page, '.option.locked.right'));
  await reload(page); await begin(page);
  check('reload keeps the locked answer', (await screen(page)) === '3.5.2' && (await st(page)).quiz['3.5.2'] === 0 && await exists(page, '.option:nth-child(1).wrong'));
  await next(page);
  for (const id of ids.slice(1)) {
    check(`${id} is shown in order`, (await screen(page)) === id);
    const a = await page.evaluate((q) => S3.QUIZ[q].answer, id);
    await click(page, `.option:nth-child(${a + 1})`);
    await click(page, `.option:nth-child(${((a + 1) % 4) + 1})`);
    await next(page);
  }
  s = await st(page);
  check('wrap-up reached; each question counted once', (await screen(page)) === '3.5.12' && Object.keys(s.quiz).length === 8 && (await page.evaluate(() => S3.App.quizTotal())).correct === 7);
  check('branch questions only', ids.slice(6).every((id) => s.quiz[id] !== undefined) && Object.keys(s.quiz).every((id) => ids.includes(id)));
  await sleep(600);
  const said = await spoken(page);
  check('wrap-up narration then the PIC reminder', said.indexOf('The scissors and tape are at the front desk. You can collect them there.') > said.indexOf('Use the exact name when you ask for something. If someone does not understand the name, explain what it does.') && said.indexOf('Use the exact name when you ask for something. If someone does not understand the name, explain what it does.') >= 0);
  let events = await page.evaluate(() => window.__events);
  check('one segmentComplete event', events.length === 1);
  const d = events[0] || {};
  check('event carries segment, branch, quiz total, corrected note, word ids, pending ids', d.segment === 3 && d.branch === branch && d.quizTotal && d.quizTotal.total === 8 && d.quizTotal.correct === 7 && d.correctedNote.join() === 'Extension cord,Scissors,Tape,First-aid box' && d.wordIds.length === 18 && d.pendingIds.join() === 'C05,C07');
  check('no voice clips in the event', !/blob|audio\/|data:/i.test(JSON.stringify(d)));
  check('checklist shows two collected and two remaining', (await page.$$eval('.checklist li.got', (l) => l.length)) === 2 && (await page.$$eval('.checklist li.todo', (l) => l.length)) === 2);
  check('no invented destination: local ending with reminder and review controls', await page.evaluate(() => document.getElementById('btnNext').hidden && !!document.querySelector('.wrap-reminder') && document.querySelectorAll('.wrap-controls .btn').length === 3));
  await click(page, '#btnBack'); await sleep(100); await next(page); await sleep(200);
  events = await page.evaluate(() => window.__events);
  check('revisiting the wrap-up does not emit again', events.length === 1);
  await reload(page); await begin(page); await sleep(300);
  check('after reload the completion is kept and not emitted again', (await page.evaluate(() => window.__events.length)) === 0 && (await st(page)).complete && (await st(page)).completeEmitted && (await screen(page)) === '3.5.12');

  // restart clears only this segment
  await page.evaluate(() => localStorage.setItem('otherSegment', 'keep'));
  await page.evaluate(() => Array.from(document.querySelectorAll('.wrap-controls .btn')).find((b) => b.textContent === 'Start again').click());
  await sleep(200);
  check('restart asks for confirmation', await exists(page, 'dialog.confirm[open]'));
  await click(page, 'dialog.confirm .btn.danger');
  await sleep(300);
  check('restart clears only this segment', (await st(page)).started === false && (await page.evaluate(() => localStorage.getItem('otherSegment'))) === 'keep' && (await page.evaluate(() => document.querySelector('.start-card .btn.primary').textContent)) === 'Begin');
  await page.close();
}

group = '6 handoff';
{
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.evaluateOnNewDocument(() => { window.__go = []; window.STORE_CUPBOARD_HOST = { learnerId: 'learner-42', onContinue: (d) => window.__go.push(d), hostWords: { signs: [{ id: 'exit', name: 'Exit', use: 'The way out.' }], warning: [] } }; });
  await page.goto(`${BASE}/?dev=1`, { waitUntil: 'networkidle0' });
  await page.addStyleTag({ content: '.dev{display:none!important}' });
  await begin(page);
  await jump(page, '3.5.12', 'workshop');
  check('configured Segment 4 destination is used', (await page.evaluate(() => document.getElementById('btnNext').textContent)) === 'Continue to Segment 4');
  await next(page);
  check('host continue handler receives the detail', (await page.evaluate(() => window.__go.length === 1 && window.__go[0].branch === 'workshop')));
  check('state record is per learner and segment', await page.evaluate(() => Object.keys(localStorage).join() === 'storeCupboard.v1.learner-42.segment3'));
  await click(page, '#btnWords'); await sleep(150);
  check('host Signs are preserved; empty Warning Words shown', await page.evaluate(() => document.querySelectorAll('dialog.words details[data-cat="signs"] .entry').length === 1 && !!document.querySelector('dialog.words details[data-cat="warning"] .cat-empty')));
  await page.close();
}

/* ================= 7. layout on desktop, tablet, mobile ================= */
group = '7 layout';
for (const vp of [{ w: 1920, h: 1080, n: 'desktop' }, { w: 1366, h: 768, n: 'laptop' }, { w: 1024, h: 768, n: 'tablet' }, { w: 768, h: 1024, n: 'tablet portrait' }, { w: 390, h: 844, n: 'mobile', touch: true }]) {
  const page = await newPage(vp);
  await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important}' });
  const home = await page.evaluate(() => {
    const R = (sel) => { const e = document.querySelector(sel); return e ? e.getBoundingClientRect() : null; };
    const b = R('.start-card .btn.primary'), t = R('.map-title'), steps = document.querySelectorAll('.rm-step').length;
    const scrolls = getComputedStyle(document.getElementById('app')).display !== 'grid';
    const inView = (r) => !!r && r.width > 40 && r.height >= 43.5 && r.left >= 0 && r.right <= window.innerWidth && r.top >= 0 && (scrolls || r.bottom <= window.innerHeight);
    return { begin: inView(b), title: !!t && t.height > 10 && t.top >= 0 && t.bottom <= window.innerHeight, steps, hit: !!b && (scrolls || document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2).closest('.btn.primary') !== null) };
  });
  check(`${vp.n} ${vp.w}x${vp.h}: start screen shows the title, five stages and a reachable Begin button`, home.begin && home.title && home.steps === 5 && home.hit, home);
  await begin(page);
  const bad = [];
  for (const id of await page.evaluate(() => S3.NUMBERED)) {
    const branch = await page.evaluate((i) => (S3.SCREENS[i].branch || (S3.QUIZ[i] && S3.QUIZ[i].branch) || 'office'), id);
    await jump(page, id, branch);
    /* the screen must settle: a layout change may re-render it once, never in a loop */
    const renders = await page.evaluate(() => new Promise((resolve) => {
      let n = 0;
      const mo = new MutationObserver((ms) => { ms.forEach((m) => { if (m.addedNodes.length) n++; }); });
      mo.observe(document.getElementById('stage'), { childList: true });
      setTimeout(() => { mo.disconnect(); resolve(n); }, 350);
    }));
    if (renders > 2) bad.push(`${id}: keeps re-rendering (${renders} in 350 ms)`);
    const r = await page.evaluate(() => {
      const out = [];
      const R = (e) => e.getBoundingClientRect();
      const seen = (e) => { const r = R(e); const cs = getComputedStyle(e); return r.width > 2 && r.height > 2 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
      const clipped = (e, stop) => { for (let p = e.parentElement; p && p !== stop; p = p.parentElement) { const o = getComputedStyle(p); if (/auto|scroll|hidden/.test(o.overflowY + o.overflowX)) return true; } return false; };
      const pageScrolls = getComputedStyle(document.getElementById('app')).display !== 'grid';
      const stageEl = document.getElementById('stage'); const trayEl = document.getElementById('tray'); const rowEl = document.querySelector('.row-btns');
      if (seen(stageEl) && seen(trayEl)) {
        const a = R(stageEl), c = R(trayEl);
        if (a.right > c.left + 2 && a.left < c.right - 2 && a.bottom > c.top + 2 && a.top < c.bottom - 2) out.push('picture and activity card overlap');
      }
      if (!pageScrolls) {
        /* fixed 16:9 format: nothing in the picture or the activity card may spill out of its area or under the button row */
        for (const box of [stageEl, trayEl]) {
          if (!seen(box)) continue;
          const b = R(box);
          for (const e of box.querySelectorAll('*')) {
            if (!seen(e) || e.closest('.sr-only') || clipped(e, box)) continue;
            const r = R(e);
            if (r.bottom > b.bottom + 3 || r.right > b.right + 3 || r.left < b.left - 3 || r.top < b.top - 3) { out.push(`${box.id} content spills out (${e.className || e.tagName})`); break; }
          }
        }
        const body = R(document.getElementById('body'));
        const dock = document.getElementById('app').dataset.dock;
        const controls = [...rowEl.querySelectorAll('button, .counter, .status-slot > *, .opt-tag')].filter((e) => seen(e) && e.textContent.trim());
        if (!dock && seen(rowEl) && R(rowEl).top < body.bottom - 1) out.push('button row overlaps the body');
        if (dock && controls.length) {
          /* buttons sit inside the card or on the picture, and must not cover anything in it */
          const host = document.querySelector('[data-docked]'), h = R(host);
          const mine = controls.map(R);
          if (mine.some((r) => r.left < h.left - 2 || r.right > h.right + 2 || r.top < h.top - 2 || r.bottom > h.bottom + 2)) out.push('docked buttons outside their card');
          if (dock === 'card') {
            for (const e of host.querySelectorAll('button, img, input, textarea, p, li')) {
              if (!seen(e) || e.closest('.sr-only')) continue;
              const r = R(e);
              if (mine.some((m) => r.right > m.left + 2 && r.left < m.right - 2 && r.bottom > m.top + 2 && r.top < m.bottom - 2)) { out.push(`docked buttons cover ${e.className || e.tagName}`); break; }
            }
          }
        }
        if (body.height < 120) out.push('body area collapsed');
      }
      if (document.documentElement.scrollWidth > window.innerWidth + 1) out.push('horizontal overflow');
      const box = document.querySelector('.scene-box');
      const img = document.querySelector('.scene-img');
      if (box) {
        const b = box.getBoundingClientRect();
        const w = document.querySelector('.scene-wrap').getBoundingClientRect();
        const m = S3.MANIFEST[img.dataset.art];
        if (b.left < w.left - 1 || b.right > w.right + 1 || b.top < w.top - 1 || b.bottom > w.bottom + 1) out.push('scene outside its area');
        if (Math.abs(b.width / b.height - m.w / m.h) > 0.01) out.push('scene distorted');
        if (b.width < 200) out.push('scene too small');
      }
      document.querySelectorAll('#app button:not([hidden])').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (!r.width || el.classList.contains('inert') || el.closest('.dev')) return;
        if (r.width < 43.5 || r.height < 43.5) out.push(`small target ${el.className || el.id} ${Math.round(r.width)}x${Math.round(r.height)}`);
        if (r.right > window.innerWidth + 1 || r.left < -1) out.push(`off-screen ${el.className || el.id}`);
      });
      document.querySelectorAll('#app img').forEach((im) => {
        if (!im.complete || !im.naturalWidth) return;
        const r = im.getBoundingClientRect();
        if (!r.width || im.closest('.disc') || im.closest('.scene-box')) return;
        const cs = getComputedStyle(im);
        if (cs.objectFit === 'cover' || cs.objectFit === 'contain') return;
        if (Math.abs(r.width / r.height - im.naturalWidth / im.naturalHeight) > 0.03) out.push(`stretched image ${im.dataset.art}`);
      });
      return out;
    });
    if (r.length) bad.push(`${id}: ${[...new Set(r)].join('; ')}`);
  }
  check(`${vp.n} ${vp.w}x${vp.h}: all 33 screens fit, undistorted, 44 px targets, no overlap`, bad.length === 0, bad);

  /* mic bar on the picture, optional Skip and the main button in the row beneath (3.3.4) */
  await jump(page, '3.3.4', 'office');
  await page.evaluate(() => { const st = S3.State.data; delete st.speech.describe; st.done['3.3.4'] = false; S3.State.save(); S3.App.go('3.3.4'); });
  await page.waitForSelector('#stage .ans-wrap .say-rec', { timeout: 5000 });
  const mic = await page.evaluate(() => {
    const R = (s) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; };
    const pic = R('#stage .scene-wrap'), bar = R('#stage .ans-bar'), m = R('#stage .say-rec'), skip = R('.row-btns .say-skip'), nxt = R('#btnNext'), row = R('.row-btns');
    if (!pic || !bar || !m || !skip || !nxt) return { missing: true };
    return {
      barInPicture: bar.left >= pic.left - 1 && bar.right <= pic.right + 1 && bar.bottom <= pic.bottom + 1 && bar.top > pic.top + pic.height / 2,
      barCentred: Math.abs((bar.left + bar.right) / 2 - (pic.left + pic.right) / 2) < 3,
      micAtRightEnd: Math.abs(m.right - bar.right) < 8 && m.left > bar.left + bar.width / 2,
      micSize: Math.min(m.width, m.height),
      skipThenMain: skip.right <= nxt.left + 1 && skip.top >= row.top - 1 && nxt.right >= row.right - 2,
      rowBelowPicture: row.top >= pic.bottom - 1
    };
  });
  check(`${vp.n}: mic bar sits centred on the picture's lower edge with the mic at its right end`, !mic.missing && mic.barInPicture && mic.barCentred && mic.micAtRightEnd && mic.micSize >= 44, mic);
  check(`${vp.n}: Skip and the main button sit in the row under the picture, main button last`, !mic.missing && mic.skipThenMain && mic.rowBelowPicture, mic);
  await page.close();
}

group = '8 network';
check('zero broken requests and zero console errors in the whole run', problems.length === 0, problems.slice(0, 10));

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed`);
if (failed.length) { failed.forEach((f) => console.log(`FAILED: ${f.group} · ${f.name}`)); process.exit(1); }
