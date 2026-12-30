# Test report · The Store Cupboard, Segment 3

Tested 23 December 2026 on macOS with Google Chrome (headless, driven by the automated suite) plus a visual review of screenshots. This run covers the build after the layout, font, colours, type sizes and spacing were changed to follow the Segment 5 "Reading Signs" lesson, and after all type and spacing were then made about a third smaller because the first version looked too big on a laptop.

**Result: 230 of 230 automated checks pass. No broken requests and no console errors in the whole run.**

The suite was run once on the final files (smaller type, the Figma mic bar) and passed 230 of 230. On the earlier build, two of five runs stopped early with no failed check, because the test browser closed while the Mac was low on memory; a separate check confirmed the lesson page itself never crashed. If `npm test` stops early with "Target closed" or "frame was detached", close other apps and run it again.

Three things still need a person before release: listening to the narration on real devices, a pass on a real phone and tablet, and decisions on the asset mismatches listed below.

## How to run

```
npm start        # lesson at http://localhost:8080
npm install      # once, for the tests
npm test         # with the lesson running
```

Developer panel for jumping between screens: http://localhost:8080/?dev=1

## What was tested

| Area | What was checked | Result |
| --- | --- | --- |
| Assets | 58 keys in the manifest, 58 PNGs on disk, every image decodes, nothing served from Drive | Pass |
| 3.1 basket | Correct, wrong, empty and full baskets; comparison feedback for each wrong pick; return to cupboard; sticky note; basket survives reload | Pass |
| 3.1 note and practice | Fixing the note by tap, drag, touch and keyboard; wrong name returns to the tray; all 12 objects explored before labelling; no object name is spoken before the learner's first labelling attempt | Pass |
| 3.2 routes | Office and Workshop each give 12 common + 6 route words; the other route's words are a separate reference list, and browsing it changes neither the route nor the earned words | Pass |
| Microphone | Allowed, denied, no microphone, and interrupted mid-recording; record, replay, record again, compare with model; the model never plays over a recording; Skip always lets the learner continue | Pass |
| 3.3 names | Four brand pairs match; question answer is B; the stapler model is not played until the learner has tried | Pass |
| 3.4 tools | Screwdriver (C20) is handed over first, then the measuring tape (C23); a wrong tool gets a hint and stays in the tray; the model sentence waits for the learner's attempt | Pass |
| 3.5 quiz | Exactly eight questions per route. Office key D C D C C A B D, Workshop key D C D C C A A C. Wrong first answer, double tap, Back and reload do not change the score | Pass |
| Completion | One completion event only, also after revisiting and reloading; no voice clips in the data handed over; Segment 4 destination used only when configured | Pass |
| Saved progress | Resume after reload in the basket, note, practice, quiz and wrap-up; Start again clears this segment only, after confirmation; one record per learner | Pass |
| Layout | All 33 screens at 1920×1080, 1366×768, 1024×768, 768×1024 and 390×844: nothing overflows or overlaps, the picture and activity card stay inside their areas, art keeps its proportions, every control is at least 44 px, and no screen keeps redrawing itself | Pass |
| Start screen | Title, five stages and a reachable Begin button at all five sizes | Pass |
| Mic and button placement | At all five sizes the mic bar sits centred on the picture's lower edge with the mic at its right end, the mic exactly as tall as the bar (the Figma proportions); Skip and the main button sit in the row under the picture, main button last | Pass |
| Normal play | Developer panel absent without `?dev=1`; picture hint on the note tiles (both checked by hand, outside the 230) | Pass |

Screenshots of every screen type were also reviewed by eye at those five sizes and at 1470×840 (a MacBook Air window), and side by side with screenshots of the Segment 5 lesson. The Workshop route, the My Words, My Notes and Start again panels, and the recording states were reviewed at 1366×768.

## What follows Segment 5 and what does not

Placements now follow Segments 6 and 8 (four small header icons, instruction card with replay, picture beside a compact card, main button inside the card or on the picture); this replaces the Segment 5 placements described next. The layout check was changed to match: instead of requiring the button row to stay below the content, it now requires docked buttons to sit inside their card or picture and not cover anything in a card.

Follows Segment 5: the Outfit font, the navy, grey, blue, green and yellow colours, the type sizes (as Segment 5 shows them on a 1366 × 768 laptop: stage title 25 px, instruction 21 px, options and buttons 17 px, hints 13 px), the framed panel and side margins, the header (Back, progress dots, stage title, round buttons on the right), the instruction card, the picture-left / activity-card-right body, stacked answer options, the name-tile bank for matching, the mic bar on the picture, the Optional / Skip / main-button row, the full-width feedback bar, and the round buttons at the bottom left.

Differences that remain, and why:

- **Supplied artwork is untouched** (scenes, object cards, note). Controls now use line icons instead of the supplied symbol cards SY01–SY10, and the mic button uses the Figma mic icon.
- **No enlargement on large monitors.** Segment 5 enlarges its screens by up to 1.6 times on a large monitor (1.5 times at 1920 × 1080). This build does not: it keeps the laptop proportions at every size, so on a 1920 × 1080 monitor its type is two thirds the size of Segment 5's.
- **Round header buttons are 44 px, not Segment 5's 38 px**, to keep the 44 px touch size.
- **Start-screen stage title is smaller for long titles.** Short titles such as "Name It" use the full size; "Find it, name it and fix the note" steps down by a quarter to stay on two lines.
- **"Optional" beside Skip is dark grey, not Segment 5's pale grey**, so it stays readable on small screens.
- **Not copied:** Segment 5's timer, pause, full-screen and stage-menu buttons (Segment 3 has no timer or stage menu), its mascot, and its "Tap to select an option" hint lines (the instruction card already says what to do).

Two things to know:

- **Tablets in landscape (1024×768).** The screen is squarer than the 16:9 pictures, so a picture beside an activity card has soft blurred bands above and below it. The art is never cropped or stretched.
- **Phones.** Captions appear in a small box at the bottom while narration plays and can sit over the edge of the content until the learner scrolls.

One fault was found and fixed during this run: at window widths around 1024 px the cupboard, office and workshop screens redrew themselves continuously. The suite now checks for this on every screen at every size.

## What was not tested

- **Narration by ear.** The suite replaces the browser voice with a silent stand-in so it can check what is said and when. Nobody has listened to it. Browser voices differ between devices, and some Android devices have no English voice installed.
- **Real devices.** Tablet and mobile were Chrome at those screen sizes, not physical hardware.
- **Other browsers.** Safari and Firefox were not run. The code avoids Chrome-only features, but recording formats differ in Safari and should be tried.
- **A real microphone.** Recording used Chrome's simulated microphone.
- **Screen readers.** Labels, focus order and live announcements are in place but were not checked with VoiceOver or TalkBack.

## Assets: missing or mismatched

All 58 files downloaded and are in place. None are missing. These do not match the script or each other:

| Asset | What is different | What the build does |
| --- | --- | --- |
| N03 sticky note | Art reads "Scissors and tape at the front desk." The script has a dash: "Scissors and tape – at the front desk." | Art shown as supplied; on-screen text and the read-aloud use the script wording |
| N02 corrected note | All four lines are ticked, so it reads as "collected" although two things are still at the front desk | Used only as the corrected note in the comparison; the collected/pending checklist is drawn separately |
| SC05 basket check | The basket always shows an extension cord and a charger, and the Person in Charge holds a cutter, whatever the learner picked | The learner's actual picks are shown as cards under the scene |
| SC13 wrap-up | The Person in Charge looks like a different, younger person than in SC01 and SC05 | Used as supplied |
| SC08 brand confusion | Speech bubble is blank; a name badge reading "ARIF" is drawn into the art | "Xerox" is placed in the bubble as text |
| BRO brother character | Not needed: scenes SC10 to SC12 already include the brother | Kept in the asset folder, not shown |
| Object cards | Solid lavender backgrounds, not transparent | Shown as supplied, as rounded squares on neutral grey frames |

## Temporary replacements

- **Narration and pronunciation**: the browser's built-in voice, with captions. No audio files were supplied.
- **Video beats (3.1.1 and 3.5.12)**: the still scene with a slow zoom and timed captions. No video files were supplied.

Both can be swapped for real files by listing them in `js/config.js`; see the README.

## Wording added where the brief was silent

The brief's dialogue and feedback are used word for word. These short lines were added to make the interface work and should be reviewed by the content owner:

- Prompts and neutral feedback: "Choose a name first.", "Matched.", "Not this one. Try again.", and the basket empty, full and return messages.
- Labels: "You chose" / "We need" on the comparison cards, "Original note" / "Corrected note", "Practice", "Optional" beside Skip on speaking tasks.
- Start screen: "Up next", "Continue here", "Done", the number of parts and the time for each stage, and "Sound is on. Captions are shown."
- Ending shown when no Segment 4 destination is configured: "Scissors and tape are waiting at the front desk."
- The 3.3.1 reading passage is the brief's proposed text and is still marked as awaiting approval.

Two behaviours were also decided here: the four note lines in 3.1.6 can be fixed in any order, and My Words is closed during labelling and before each quiz answer so it cannot give answers away.
