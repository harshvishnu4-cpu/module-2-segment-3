# The Store Cupboard · Segment 3

Interactive HTML lesson covering stages 3.1 to 3.5 as one continuous player: 33 numbered screens, the Office and Workshop routes, the eight-question quiz and the handoff to Segment 4.

Plain HTML, CSS and JavaScript. No build step and no runtime dependencies.

## Run it

You need Node.js 18 or later.

```
npm start
```

Then open http://localhost:8080 in Chrome, Edge, Safari or Firefox.

- Another port: `node tools/serve.mjs 9000`
- Without Node: `python3 -m http.server 8080` from this folder works the same way.
- Open the lesson through `localhost` (or HTTPS when hosted). Browsers only allow the microphone on those addresses, so opening `index.html` directly from disk will show the lesson but recording may be blocked.

## Developer panel

Add `?dev=1` to the address: http://localhost:8080/?dev=1

A small "DEV" panel appears at the bottom of the screen; click it to open. It is not present at all in normal play. It lets you:

- jump to any screen on either route, with the earlier screens filled in as if completed
- outline every hotspot and label slot on the scene art, to check alignment
- check that all 58 assets load
- clear the saved state

## What is where

| Path | What it holds |
| --- | --- |
| `index.html` | The player shell: header, instruction card, picture and activity card, button row, caption and feedback strip |
| `css/styles.css` | All styling: layout tokens at the top, then the shell, each activity, and the tablet, mobile and reduced-motion rules |
| `js/content.js` | **All lesson content**: screens, narration, feedback, words, note, quiz, hotspot positions |
| `js/manifest.js` | Asset mapping: key → file, size, Drive ID. Generated, do not edit by hand |
| `js/config.js` | Host and media settings (see below) |
| `js/screens.js` | One renderer per screen type |
| `js/app.js` | Navigation, progress, completion, developer panel |
| `js/ui.js` | Scene fitting, hotspots, matching, word cards, pronunciation and record panels |
| `js/speech.js`, `js/recorder.js` | Narration and microphone recording |
| `js/state.js`, `js/panels.js` | Saved progress; My Words, My Notes, checklist |
| `assets/` | The 58 original PNGs, in the folders named in the asset register |
| `assets/derived/` | Lighter JPEG copies the player loads first |
| `fonts/` | Outfit (the interface font, one variable file), plus Kalam for the handwritten note |
| `media/audio`, `media/video` | Empty. Put recorded narration and video here later |
| `tools/` | Local server and asset scripts |
| `tests/e2e.mjs` | Browser test suite |

## Screen layout

Where things sit follows the Segment 6 and Segment 8 lessons (mod-2-seg-6.netlify.app, mod-2-seg-8.netlify.app): four small icons in the header, a slim instruction card with the replay button in it, the picture beside one compact card, and the main button inside that card, or on the picture when the picture is on its own. Colours stay those of the Segment 5 lesson. It scales with the window. `js/dock.js` places the button row; on narrow screens, or where the buttons would cover something, the row stays under the content.

Type follows the sizes Segment 5 shows on a laptop, not the enlarged sizes it uses on a large monitor: on a 1366 × 768 screen the instruction is 18 px, the stage title 18 px, and options and buttons 17 px. Everything grows in step with the window (about 1.4 times these sizes at 1920 × 1080), and body text never drops below 16 px. To make the whole lesson larger or smaller, change the one `font-size` line at the end of `:root` in `css/styles.css`.

| Area | What goes there |
| --- | --- |
| Header | Back, progress dots and stage title on the left; My Words, My Notes, Mute and More (Captions, Start again) on the right. Replay sits in the instruction card. |
| Instruction | A large plain heading, no box |
| Body | Picture on the left, white activity card on the right (options, name tiles, basket, word card). Screens with no activity use the full width |
| Microphone | The mic bar from the Figma file (Communication design, node 289:2970): a white pill on the lower edge of the picture with the round navy mic filling its right end. The bar holds the sentence to say; it shows "Recording…" and a timer while recording, and "Your audio..." in grey if a bar has no sentence. All its sizes are fractions of one value, `--bar-h` on `.ans-bar` in `css/styles.css` |
| Button row | Status on the left (for example "2 of 6"). On the right: the "Optional" label, Skip, playback buttons, then the main button last |
| Bottom strip | Captions while narration plays; feedback as a full-width bar (green for right, yellow for try again). |

Colours, spacing, corner sizes and margins are the variables at the top of `css/styles.css`. The type sizes are listed in the comment at the top of the same file.

| What | Value |
| --- | --- |
| Font | Outfit, weights 500 (text), 600 (labels and buttons), 700 (titles) |
| Frame and text | Navy `#0E1A40`; main buttons are the same navy with white text |
| Panel | Light grey `#F3F4F6` with white cards |
| Accent | Blue `#3557C5`: selections, drop slots, tappable words |
| Right / done | Green `#2FAE62` on `#C9F0D6` |
| Try again | Yellow `#FFE3A8` |
| Side margin, gap, corners | 120 px, 18 px, 18 px at 1920 × 1080 (`--mx`, `--gap`, `--rad`); the margin is 58 px on tablets |

The scenes, object cards and note are the supplied artwork, unchanged. Controls and labels use line icons (`icon()` in `js/ui.js`) instead of the supplied symbol cards SY01–SY10, which stay in the asset folder but are not shown. The mic button uses the Figma icon (`assets/ui/mic.svg`). Header tools are small icons; the less used ones are under More.

On phones and tablets held upright the picture and the activity card stack in one column and the page scrolls. Below a picture width of 600 px the objects in the picture become too small to tap, so they are offered as a grid of cards in the activity card instead.

## Change the content

Edit `js/content.js`. Nothing else needs to change for wording.

- `S3.SCREENS` holds every screen in order: the instruction, narration lines, button labels and feedback.
- `S3.WORDS` holds the 28 object names with their use and description.
- `S3.QUIZ` holds the questions, options and answer keys.
- `S3.READING` holds the 3.3.1 passage. It is marked `approved: false` because the brief describes it as a proposed text awaiting content approval.
- `S3.HOTSPOTS` holds the position of every tappable object, as boxes on a 1280 × 720 reference grid. Use the developer panel outline to check them after a change.

## Replace the temporary narration and video

No audio or video files were supplied, so the player uses the browser's built-in voice and still scenes with timed captions. To swap in real media, list the files in `js/config.js` (or in the host settings below). Nothing else changes.

```js
media: {
  audio: { '3.1.1:pic-1': 'media/audio/3.1.1_pic-1.mp3' },   // key = cue id from content.js
  video: { '3.1.1': 'media/video/3.1.1.mp4', '3.5.12': 'media/video/3.5.12.mp4' }   // key = screen id
}
```

Each narration line in `js/content.js` has a `cue` id. A line with a file listed plays the file; every other line keeps using the browser voice.

## Put it inside a host platform

Define `window.STORE_CUPBOARD_HOST` before the lesson scripts load. Every field is optional.

```html
<script>
  window.STORE_CUPBOARD_HOST = {
    learnerId: 'learner-123',                 // one saved record per learner
    segment4Url: '/segment-4/',               // or onContinue: (detail) => { ... }
    onComplete: (detail) => { /* save the result */ },
    hostWords: { signs: [], warning: [] },    // words the learner already holds: [{ id, name, use, image }]
    media: { audio: {}, video: {} }
  };
</script>
```

- **Completion** is reported once, when the learner reaches the wrap-up: a `segmentComplete` event on `window`, a `postMessage` to the parent frame, and the `onComplete` callback. The detail includes the route, quiz total, corrected note and the 18 words. Voice recordings are never included.
- **Segment 4**: the Continue button only appears when `segment4Url` or `onContinue` is set. With neither, the lesson ends locally with the front-desk reminder.
- **Saved progress** lives in the browser's `localStorage` under `storeCupboard.v1.<learnerId>.segment3`. If storage is blocked, the lesson still works and tells the learner that progress will last for this visit only.
- **Recordings** stay in memory. They are kept on the device (IndexedDB) only if the learner chooses "Keep", and are never uploaded or graded.

## Assets

The originals are already in `assets/`. To rebuild from scratch:

```
npm run assets:fetch      # download any missing originals from the shared Drive folder
npm run assets:derive     # rebuild the JPEG copies in assets/derived (macOS, uses sips)
npm run assets:manifest   # regenerate js/manifest.js from the register and the PNG sizes
```

`tools/asset-register.tsv` is the list the scripts read: key, path under `assets/`, Drive file ID. Images are always served from this folder; the Drive IDs are only used by the download script.

## Tests

```
npm install     # once, installs puppeteer-core
npm start       # in one terminal
npm test        # in another
```

The suite drives Google Chrome through all 33 screens on both routes and five screen sizes. It expects Chrome at the standard macOS location; set `CHROME=/path/to/chrome` to use another. See [TEST-REPORT.md](TEST-REPORT.md) for what it covers and the latest result.
# module-2-segment-3
