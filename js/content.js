/* The Store Cupboard · Segment 3 — content contract.
   Screen and dialogue configuration. Narration, display copy and feedback are separate fields.
   Everything a content reviewer may need to edit lives in this file. */
(function () {
  'use strict';
  const S3 = (window.S3 = window.S3 || {});

  /* ---------- Planning metadata (not shown to learners) ---------- */
  S3.META = {
    segment: 3,
    title: 'The Store Cupboard',
    timing: { overallMinutes: 51, overallTolerance: 14, centralStageEstimateMinutes: 39 },
    objectives: {
      'V-T1': 'Show how exact names reduce mistakes and explain brand versus common names.',
      'V-P2': 'Identify items by their names and uses.',
      'V-P3': 'Save words and consult them in another setting.',
      'S-P3': "Describe an item's function when its name is unfamiliar."
    }
  };

  S3.STAGES = [
    { n: 1, id: '3.1', title: 'Find it, name it and fix the note', timing: '15 min' },
    { n: 2, id: '3.2', title: 'Build your word list', timing: '9 ± 2 min' },
    { n: 3, id: '3.3', title: 'One thing, two names', timing: '6 ± 2 min' },
    { n: 4, id: '3.4', title: 'Find the right tool', timing: '4 ± 2 min' },
    { n: 5, id: '3.5', title: 'Name It', timing: '5 ± 2 min' }
  ];

  /* ---------- Speakers (labels are visual only; never spoken) ---------- */
  S3.SPEAKERS = {
    narrator: { label: 'Narrator' },
    pic: { label: 'Person in charge' },
    brother: { label: 'Brother' },
    colleague: { label: 'Colleague' },
    model: { label: 'Model answer' }
  };

  /* ---------- Word bank ----------
     name / use: exact lesson copy. desc: visual description used while the name is unrevealed. */
  S3.WORDS = {
    C01: { name: 'Extension cord', use: 'Connects devices to a distant power supply.', desc: 'Long white cable with a strip of sockets' },
    C02: { name: 'Charger', use: 'Charges a device.', desc: 'Small white plug with a thin cable' },
    C03: { name: 'First-aid box', use: 'Contains medical supplies.', desc: 'White box with a red handle and a red cross' },
    C04: { name: 'Tool box', use: 'Stores tools.', desc: 'Teal box with a handle and metal clasps' },
    C05: { name: 'Scissors', use: 'Cut paper.', desc: 'Two metal blades with teal finger loops' },
    C06: { name: 'Cutter', use: 'Cuts materials such as cardboard.', desc: 'Yellow handle with a sliding blade' },
    C07: { name: 'Tape', use: 'Sticks things together.', desc: 'Clear sticky roll' },
    C08: { name: 'Glue stick', use: 'Sticks paper together.', desc: 'Small white tube with a blue cap' },
    C09: { name: 'Mop', use: 'Cleans floors.', desc: 'Long blue pole with white strings' },
    C10: { name: 'Broom', use: 'Sweeps floors.', desc: 'Long wooden pole with orange bristles' },
    C11: { name: 'Ladder', use: 'Helps reach higher places.', desc: 'Metal frame with steps' },
    C12: { name: 'Stool', use: 'Used for sitting.', desc: 'Small wooden seat with four legs' },
    C13: { name: 'Stapler', use: 'Joins sheets of paper.', desc: 'Blue desk tool with a hinged top' },
    C14: { name: 'Hole punch', use: 'Makes holes in paper.', desc: 'Grey desk tool with a wide handle' },
    C15: { name: 'Calculator', use: 'Helps with calculations.', desc: 'Dark device with a small screen and keys' },
    C16: { name: 'Marker', use: 'Writes or draws thick lines.', desc: 'White pen with a blue cap' },
    C17: { name: 'File folder', use: 'Keeps papers together.', desc: 'Blue cover holding papers' },
    C18: { name: 'Printer', use: 'Prints text and pictures on paper.', desc: 'White machine with paper coming out' },
    C19: { name: 'Hammer', use: 'Drives nails into wood.', desc: 'Tool with a heavy metal head and a yellow handle' },
    C20: { name: 'Screwdriver', use: 'Turns screws.', desc: 'Thin metal rod with a yellow handle' },
    C21: { name: 'Spanner', use: 'Turns nuts and bolts.', desc: 'Flat metal tool with two open ends' },
    C22: { name: 'Pliers', use: 'Hold or bend small things.', desc: 'Tool with two red handles and metal jaws' },
    C23: { name: 'Measuring tape', use: 'Measures length.', desc: 'Yellow case with a marked strip' },
    C24: { name: 'Drill', use: 'Makes holes in materials such as wood.', desc: 'Yellow power tool with a pointed tip' },
    C25: { name: 'Photocopy', brand: 'Xerox', desc: 'Machine printing a copied page' },
    C26: { name: 'Insulated flask', brand: 'Thermos', desc: 'Steel bottle with a handle' },
    C27: { name: 'White glue', brand: 'Fevicol', desc: 'White bottle with an orange cap' },
    C28: { name: 'Adhesive bandage', brand: 'Band-Aid', desc: 'Small sticky strip with a pad' }
  };

  S3.SETS = {
    common: ['C01', 'C02', 'C03', 'C04', 'C05', 'C06', 'C07', 'C08', 'C09', 'C10', 'C11', 'C12'],
    storyShelf: ['C01', 'C02', 'C03', 'C04', 'C06', 'C08', 'C09', 'C10', 'C11', 'C12'],
    office: ['C13', 'C14', 'C15', 'C16', 'C17', 'C18'],
    workshop: ['C19', 'C20', 'C21', 'C22', 'C23', 'C24'],
    pairs: ['C25', 'C26', 'C27', 'C28']
  };

  S3.CATEGORIES = {
    signs: { label: 'Signs', icon: 'sign' },
    warning: { label: 'Warning Words', icon: 'warning' },
    common: { label: 'Common Workplace Objects', icon: 'basket' },
    office: { label: 'Office', icon: 'desk' },
    workshop: { label: 'Workshop', icon: 'box' }
  };

  /* ---------- The note ---------- */
  S3.NOTE = {
    heading: 'Please bring:',
    lines: [
      { vague: 'The long wire thing', answer: 'C01' },
      { vague: 'The cutting thing', answer: 'C05' },
      { vague: 'The sticky roll', answer: 'C07' },
      { vague: 'The red box with a cross', answer: 'C03' }
    ],
    tiles: ['C01', 'C05', 'C07', 'C03', 'C02', 'C06', 'C08', 'C04'],
    /* Text-line bands measured on N01 / N02 (fractions of the 1254 px card): [x, y, w, h] */
    bandsVague: [[0.185, 0.31, 0.66, 0.115], [0.185, 0.44, 0.59, 0.115], [0.185, 0.575, 0.5, 0.115], [0.185, 0.71, 0.74, 0.115]],
    bandsExact: [[0.2, 0.31, 0.54, 0.115], [0.2, 0.44, 0.33, 0.115], [0.2, 0.575, 0.2, 0.115], [0.2, 0.71, 0.52, 0.115]],
    sticky: 'Scissors and tape – at the front desk.',
    available: ['C01', 'C03'],
    pending: ['C05', 'C07']
  };

  /* 3.1.4 comparisons: selected -> required */
  S3.BASKET_RULES = {
    confirm: {
      C01: 'Yes, this is the extension cord.',
      C03: 'Yes, this is the first-aid box.'
    },
    compare: {
      C02: { need: 'C01', say: 'This is a charger. We need an extension cord.' },
      C06: { need: 'C05', say: 'This is a cutter. We need scissors for cutting paper.' },
      C08: { need: 'C07', say: 'This is a glue stick. We need tape to stick things together.' },
      C04: { need: 'C03', say: 'This is a tool box. We need a first-aid box.' }
    },
    /* other distractors: "[This is a X]. [Use]. Look at the note again: [outstanding request]." */
    other: (word, requestLine) => `This is a ${word.name.toLowerCase()}. It ${otherUse(word)} Look at the note again: ${requestLine.toLowerCase()}.`,
    empty: 'Your basket is empty. Choose a thing from the cupboard.',
    full: 'Your basket is full. Remove a thing to choose another.',
    returnOne: 'One more thing is in the cupboard. Go back and find it.',
    returnBoth: 'Go back to the cupboard and look again.'
  };
  function otherUse(word) {
    const u = word.use.charAt(0).toLowerCase() + word.use.slice(1);
    return u.startsWith('used') ? 'is ' + u : u;
  }

  /* ---------- Hotspot bounds ----------
     Measured on the original art at a 1280 x 720 reference (scenes are 16:9, 1672 x 941).
     [x1, y1, x2, y2] per target. Label slots sit below each object. */
  const cupboard = {
    C01: [286, 112, 502, 214], C02: [526, 114, 652, 212], C03: [664, 88, 830, 214], C04: [848, 96, 1020, 214],
    C05: [306, 262, 462, 340], C06: [492, 284, 666, 338], C07: [730, 270, 826, 342], C08: [912, 246, 964, 346],
    C09: [286, 372, 446, 632], C10: [450, 372, 610, 630], C11: [628, 386, 840, 634], C12: [850, 460, 1026, 632]
  };
  const cupboardLabelY = { C01: 215, C02: 215, C03: 215, C04: 215, C05: 341, C06: 341, C07: 341, C08: 341, C09: 634, C10: 634, C11: 634, C12: 634 };
  S3.HOTSPOTS = {
    ref: [1280, 720],
    SC03: { boxes: cupboard, sticky: [624, 338, 692, 394], gaps: { C05: cupboard.C05, C07: cupboard.C07 } },
    SC04: { boxes: cupboard, labelY: cupboardLabelY, labelW: 152, labelH: 30, badge: [20, 20, 118, 118] },
    SC06: {
      boxes: { C13: [98, 440, 262, 560], C14: [296, 434, 462, 548], C15: [512, 432, 674, 556], C16: [706, 476, 898, 526], C17: [916, 428, 1204, 572], C18: [1000, 238, 1198, 366] },
      labelY: { C13: 578, C14: 578, C15: 578, C16: 578, C17: 578, C18: 368 }, labelW: 172, labelH: 32
    },
    SC07: {
      boxes: { C19: [198, 390, 358, 558], C20: [404, 396, 492, 554], C21: [588, 392, 704, 554], C22: [794, 390, 914, 552], C23: [984, 418, 1118, 520], C24: [526, 116, 742, 294] },
      labelY: { C19: 560, C20: 560, C21: 560, C22: 560, C23: 560, C24: 296 }, labelW: 172, labelH: 32
    },
    SC08: { bubble: [418, 44, 582, 132] },
    SC10: {
      boxes: { C19: [356, 576, 452, 702], C20: [474, 580, 524, 696], C21: [556, 580, 612, 690], C22: [644, 574, 730, 688], C23: [750, 594, 838, 670], C24: [842, 566, 994, 694] },
      hand: [850, 226]
    }
  };

  /* ---------- 3.3.1 reading — EDITABLE, flagged by the source for content approval ---------- */
  S3.READING = {
    approved: false, // source note: proposed shorter passage, subject to content approval
    title: 'One Thing, Two Names',
    paragraphs: [
      'Sometimes people use a brand name instead of the common name of a thing.',
      'For example, some people say Xerox when they mean a photocopy. They may say Thermos for an insulated flask, Fevicol for white glue or Band-Aid for an adhesive bandage.',
      'Not everyone knows the same brand names. Using the common name can make your message clearer.',
      'If someone does not understand the name, describe what the thing does.'
    ],
    /* tappable for pronunciation */
    difficult: ['brand names', 'brand name', 'common name', 'Xerox', 'photocopy', 'Thermos', 'insulated flask', 'Fevicol', 'white glue', 'Band-Aid', 'adhesive bandage', 'describe']
  };

  /* ---------- Quiz (3.5.2 – 3.5.11). Option order A–D is fixed. ---------- */
  S3.QUIZ = {
    '3.5.2': { art: 'C05', alt: 'Two metal blades with finger loops', options: ['Knife', 'Cutter', 'Stapler', 'Scissors'], answer: 3, correct: 'These are scissors.', incorrect: 'These are scissors. They are used to cut paper.' },
    '3.5.3': { art: 'C06', alt: 'Retractable tool with a visible handle and blade', options: ['Knife', 'Ruler', 'Cutter', 'Scissors'], answer: 2, correct: 'This is a cutter.', incorrect: 'A cutter is used to cut materials such as cardboard.' },
    '3.5.4': { art: 'C01', alt: 'Long electrical cable with a plug and several sockets', options: ['Rope', 'Torch', 'Charger', 'Extension cord'], answer: 3, correct: 'This is an extension cord.', incorrect: 'An extension cord helps connect devices to a power supply farther away.' },
    '3.5.5': { art: 'C02', alt: 'Small adapter with a cable', options: ['Torch', 'Remote', 'Charger', 'Extension cord'], answer: 2, correct: 'This is a charger.', incorrect: 'A charger is used to charge a device.' },
    '3.5.6': { art: 'C03', alt: 'White box with a red cross symbol', options: ['Tool box', 'Lunch box', 'First-aid box', 'Pencil box'], answer: 2, correct: 'This is a first-aid box.', incorrect: 'A first-aid box contains basic medical supplies.' },
    '3.5.7': { art: 'C07', alt: 'Clear roll with a loose end', options: ['Tape', 'String', 'Ribbon', 'Glue stick'], answer: 0, correct: 'This is tape.', incorrect: 'Tape is used to stick things together.' },
    '3.5.8': { art: 'C13', branch: 'office', alt: 'Desk tool with a metal base and hinged top', options: ['Hole punch', 'Stapler', 'Calculator', 'Marker'], answer: 1, correct: 'This is a stapler.', incorrect: 'A stapler joins sheets of paper.' },
    '3.5.9': { art: 'C14', branch: 'office', alt: 'Desk tool with a wide handle and two round cutters', options: ['Stapler', 'Printer', 'Marker', 'Hole punch'], answer: 3, correct: 'This is a hole punch.', incorrect: 'A hole punch makes holes in paper.' },
    '3.5.10': { art: 'C21', branch: 'workshop', alt: 'Flat metal tool with an open-ended head', options: ['Spanner', 'Pliers', 'Hammer', 'Screwdriver'], answer: 0, correct: 'This is a spanner.', incorrect: 'A spanner is used to turn nuts and bolts.' },
    '3.5.11': { art: 'C22', branch: 'workshop', alt: 'Tool with two handles and gripping jaws', options: ['Hammer', 'Spanner', 'Pliers', 'Drill'], answer: 2, correct: 'These are pliers.', incorrect: 'Pliers are used to hold or bend small things.' }
  };
  S3.quizIds = (branch) => ['3.5.2', '3.5.3', '3.5.4', '3.5.5', '3.5.6', '3.5.7'].concat(branch === 'workshop' ? ['3.5.10', '3.5.11'] : ['3.5.8', '3.5.9']);

  /* ---------- Screens ----------
     narration: array of { who, text, cue }. cue ids let local recordings replace speech synthesis later
     (see S3.MEDIA in config.js). display: on-screen copy. feedback: rendered only after the action. */
  const N = (text, cue) => ({ who: 'narrator', text, cue });
  S3.SCREENS = {
    'start': { stage: 0, type: 'start', title: 'The Store Cupboard', backdrop: 'SC02' },

    '3.1.1': {
      stage: 1, type: 'video', title: 'Receive your first task', art: 'SC01', reveal: 'N01', focus: [0.445, 0.66],
      narration: [{ who: 'pic', text: 'Here is a note from the team. Please bring these four things from the store room.', cue: '3.1.1:pic-1' }],
      display: 'Monday, about 10 AM. Your first task.', next: 'Continue to the store room'
    },
    '3.1.2': {
      stage: 1, type: 'readNote', title: 'Read the note', art: 'SC02', note: 'N01',
      narration: [N('Read the note and find the four things.', '3.1.2:nar-1')],
      display: 'Read the note.', next: 'Find the Things'
    },
    '3.1.3': {
      stage: 1, type: 'cupboard', title: 'Round 1 – Find the things', art: 'SC03',
      narration: [N('Look at the note. Choose the things you think the team needs.', '3.1.3:nar-1')],
      display: 'Find four things.', basketLabel: 'Basket', action: 'Check Basket'
    },
    '3.1.4': {
      stage: 1, type: 'checkBasket', title: 'Check the basket', art: 'SC05',
      display: 'Look at the two things.'
    },
    '3.1.5': {
      stage: 1, type: 'missing', title: 'Find the missing things', art: 'SC03', note: 'N03',
      narration: [N('Two things are missing. Look at the sticky note.', '3.1.5:nar-1')],
      display: 'Two things are missing. Tap the sticky note.',
      displayAfter: 'Scissors and tape – at the front desk.',
      feedback: 'You found two things. The other two are at the front desk.'
    },
    '3.1.6': {
      stage: 1, type: 'fixNote', title: 'Round 2 – Fix the note',
      narration: [N('The note did not give the exact names. Replace the unclear words with the correct names.', '3.1.6:nar-1')],
      display: 'Replace the unclear words with the exact names.',
      feedback: { correct: 'That is the exact name.', incorrect: 'Think about what the object is used for.' }
    },
    '3.1.7': {
      stage: 1, type: 'compareNotes', title: 'View the corrected note', mode: 'lines',
      narration: [N('Now the note gives the exact names. Anyone reading it can find the right things.', '3.1.7:nar-1')],
      display: 'Now the note gives the exact names.',
      transcript: 'Please bring: Extension cord. Scissors. Tape. First-aid box.',
      feedback: 'Now the instructions are clear.', saveNote: true
    },
    '3.1.8': {
      stage: 1, type: 'practice', title: 'Round 3 – Explore and label', art: 'SC04', set: 'common', wordKey: 'practice',
      narrationExplore: [N('Let us learn the names of the things in this cupboard. Tap each thing to hear its name and use.', '3.1.8:intro-1')],
      /* The numbered prompt, used at the transition to labels without repeating the exploration sentence. */
      narrationLabel: [N('Then match the names to the correct things.', '3.1.8:nar-2')],
      displayExplore: 'Tap a thing to learn its name.',
      displayLabel: 'Match the names to the correct things.',
      displayDone: 'All twelve names are matched.',
      feedback: { correct: 'Matched.', incorrect: 'Not this one. Try again.' }, speakFeedback: false
    },
    '3.1.9': {
      stage: 1, type: 'compareNotes', title: 'Wrap-up', mode: 'words',
      narration: [N('Things can look similar but have different names and uses. Using the exact name helps people find the right thing.', '3.1.9:nar-1')],
      display: 'Use the exact name.', next: 'Continue'
    },

    '3.2.1': {
      stage: 2, type: 'choose', title: 'Choose a workplace',
      narration: [N('Where would you like to work? Choose an office or a workshop.', '3.2.1:nar-1')],
      display: 'Choose a workplace.'
    },
    '3.2.2': {
      stage: 2, type: 'explore', title: 'Explore office objects', art: 'SC06', set: 'office', branch: 'office',
      narration: [N('Tap each thing to learn its name and use.', '3.2.2:nar-1')],
      display: 'Explore office objects.'
    },
    '3.2.3': {
      stage: 2, type: 'explore', title: 'Explore workshop tools', art: 'SC07', set: 'workshop', branch: 'workshop',
      narration: [N('Tap each tool to learn its name and what it does.', '3.2.3:nar-1')],
      display: 'Explore workshop tools.'
    },
    '3.2.4': {
      stage: 2, type: 'labelSay', title: 'Label and say the names',
      narration: [N('Match each name to the correct thing. Then listen and say its name.', '3.2.4:nar-1')],
      display: 'Match the names. Listen and say.',
      feedback: { correct: (name) => `Yes, this is the ${name.toLowerCase()}.`, incorrect: 'Think about what it does.' }
    },
    '3.2.5': {
      stage: 2, type: 'wordList', title: 'Create your personal word list',
      narration: [N('Your new words have been added to My Words. You can open this list whenever you forget a name.', '3.2.5:nar-1')],
      display: 'Added to My Words.', feedback: 'Your word list is growing.'
    },

    '3.3.1': {
      stage: 3, type: 'reading', title: 'Understand the concept', art: 'C29',
      narration: [N('Some people call a photocopy a Xerox. Xerox is a brand name. Photocopy is the common name. Read to find out more.', '3.3.1:nar-1')],
      display: 'Read to find out more.'
    },
    '3.3.2': {
      stage: 3, type: 'pairs', title: 'Match the two names',
      narration: [N('Match each brand name to its common name.', '3.3.2:nar-1')],
      display: 'Match each brand name to its common name.',
      feedback: { correct: 'That is the common name.', incorrect: 'Look at the picture and try again.' }
    },
    '3.3.3': {
      stage: 3, type: 'mcq', title: 'Check your understanding', art: 'SC08', bubble: 'Xerox',
      narration: [N('Why can using only a brand name cause confusion?', '3.3.3:nar-1')],
      display: 'Why can using only a brand name cause confusion?',
      options: ['Everyone uses the same brand name.', 'The other person may not know the brand.', 'Brand names tell us how to use a thing.'],
      answer: 1,
      feedback: { correct: 'Yes. Not everyone knows the same brand names.', incorrect: 'Think about someone who has never heard that brand name.' }
    },
    '3.3.4': {
      stage: 3, type: 'describe', title: 'What if someone does not know the name?', art: 'SC09', speechKey: 'describe',
      narration: [
        { who: 'colleague', text: 'What is a stapler?', cue: '3.3.4:col-1' },
        N('Tell your colleague what it does.', '3.3.4:nar-1')
      ],
      display: 'It is used to _____.',
      model: { who: 'model', text: 'It is used to join sheets of paper.', cue: '3.3.4:model' },
      after: [N('When someone does not know the name, explain what the thing does.', '3.3.4:nar-2')]
    },

    '3.4.1': {
      stage: 4, type: 'toolIntro', title: 'Apply in a new place', art: 'SC10',
      narration: [N('Imagine you are helping your brother fix a shelf. He cannot remember the names of two tools. Help him find them.', '3.4.1:nar-1')],
      display: 'Find the right tool.', help: 'Need help? Open My Words.', next: 'Start'
    },
    '3.4.2': {
      stage: 4, type: 'handover', title: 'Request 1', art: 'SC10', outcome: 'SC11', target: 'C20', key: 'r1',
      narration: [
        { who: 'brother', text: 'Could you pass me the thing for turning screws?', cue: '3.4.2:bro-1' },
        N('Choose the tool and say its name.', '3.4.2:nar-1')
      ],
      display: 'Listen and choose.', frame: 'Here is the _____.',
      feedback: { correct: 'A screwdriver is used to turn screws.', incorrect: 'He needs something for turning screws. Check My Words.' },
      model: { who: 'model', text: 'Here is the screwdriver.', cue: '3.4.2:model' }
    },
    '3.4.3': {
      stage: 4, type: 'handover', title: 'Request 2', art: 'SC10', outcome: 'SC12', target: 'C23', key: 'r2',
      narration: [{ who: 'brother', text: 'Now pass me the thing for measuring the shelf.', cue: '3.4.3:bro-1' }],
      display: 'Listen and choose.', frame: 'Here is the _____.',
      feedback: { correct: 'Measuring tape is used to measure length.', incorrect: 'He needs something to measure the shelf.' },
      model: { who: 'model', text: 'Here is the measuring tape.', cue: '3.4.3:model' },
      after: [{ who: 'brother', text: 'Thank you!', cue: '3.4.3:bro-2' }]
    },

    '3.5.1': {
      stage: 5, type: 'quizIntro', title: 'Name It – Quick check', art: 'C05',
      narration: [N('Look at each thing and choose its correct name.', '3.5.1:nar-1')],
      display: 'Name It! What is this?', next: 'Start'
    },
    '3.5.12': {
      stage: 5, type: 'wrapup', title: 'Segment wrap-up', art: 'SC13',
      narration: [
        N('Use the exact name when you ask for something. If someone does not understand the name, explain what it does.', '3.5.12:nar-1'),
        { who: 'pic', text: 'The scissors and tape are at the front desk. You can collect them there.', cue: '3.5.12:pic-1' }
      ],
      display: ['Use the exact name.', 'Describe its use if needed.', 'Keep your word list handy.'],
      next: 'Continue to Segment 4',
      localEnd: 'Scissors and tape are waiting at the front desk.'
    }
  };
  Object.keys(S3.QUIZ).forEach((id, i) => {
    S3.SCREENS[id] = { stage: 5, type: 'quiz', title: 'Name It', display: 'What is this?' };
  });

  /* Ordered path through the lesson for a branch (office is only the placeholder before a choice). */
  S3.flow = function (branch) {
    const b = branch === 'workshop' ? 'workshop' : 'office';
    return ['start',
      '3.1.1', '3.1.2', '3.1.3', '3.1.4', '3.1.5', '3.1.6', '3.1.7', '3.1.8', '3.1.9',
      '3.2.1', b === 'office' ? '3.2.2' : '3.2.3', '3.2.4', '3.2.5',
      '3.3.1', '3.3.2', '3.3.3', '3.3.4',
      '3.4.1', '3.4.2', '3.4.3',
      '3.5.1'].concat(S3.quizIds(b), ['3.5.12']);
  };

  /* All 33 numbered source screens, for the developer panel and coverage checks. */
  S3.NUMBERED = ['3.1.1', '3.1.2', '3.1.3', '3.1.4', '3.1.5', '3.1.6', '3.1.7', '3.1.8', '3.1.9',
    '3.2.1', '3.2.2', '3.2.3', '3.2.4', '3.2.5', '3.3.1', '3.3.2', '3.3.3', '3.3.4', '3.4.1', '3.4.2', '3.4.3',
    '3.5.1', '3.5.2', '3.5.3', '3.5.4', '3.5.5', '3.5.6', '3.5.7', '3.5.8', '3.5.9', '3.5.10', '3.5.11', '3.5.12'];
})();
