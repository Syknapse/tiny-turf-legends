/* Every adjustable value, described once. Screens, defaults and resets are all built from these lists.
   COMFORT settings can change any time. RULES are fixed when a club is founded. */

const OPT = (...a) => a.map((x) => ({ v: x[0], t: x[1] }));
export const COMFORT = [
  {
    id: 'snd',
    title: '🔊 Sound',
    items: [
      { k: 'sound', label: 'Sound', type: 'toggle', def: true },
      { k: 'vol', label: 'Master volume', type: 'range', min: 0, max: 100, step: 10, def: 100, unit: '%' },
      { k: 'vhit', label: 'Shots & collisions', type: 'range', min: 0, max: 150, step: 10, def: 100, unit: '%' },
      { k: 'vcrowd', label: 'Goals & crowd', type: 'range', min: 0, max: 150, step: 10, def: 100, unit: '%' },
      { k: 'vsave', label: 'Saves, blocks & clears', type: 'range', min: 0, max: 150, step: 10, def: 100, unit: '%' },
    ],
  },
  {
    id: 'vib',
    title: '📳 Vibration',
    note: 'If you feel nothing, check vibration / haptics in your phone settings.',
    items: [
      { k: 'vib', label: 'Vibration', type: 'toggle', def: true },
      {
        k: 'vstr',
        label: 'Strength',
        type: 'choice',
        def: 1,
        opts: OPT([0.6, 'Light'], [1, 'Normal'], [1.6, 'Strong']),
      },
      { k: 'vb_shot', label: 'When you shoot', type: 'toggle', def: true },
      { k: 'vb_hit', label: 'Hard collisions', type: 'toggle', def: true },
      { k: 'vb_save', label: 'Saves, blocks & clears', type: 'toggle', def: true },
      { k: 'vb_goal', label: 'Goals', type: 'toggle', def: true },
    ],
  },
  {
    id: 'scr',
    title: '📺 On screen',
    items: [
      { k: 'labels', label: 'SAVE! / BLOCK! / CLEAR! labels', type: 'toggle', def: true },
      { k: 'hints', label: '"Pull back a player" hint', type: 'toggle', def: true },
      { k: 'aiLine', label: "Show the opponent's pull line", type: 'toggle', def: true },
      {
        k: 'think',
        label: 'Opponent thinking time',
        type: 'choice',
        def: 1,
        opts: OPT([0.5, 'Quick'], [1, 'Normal'], [1.6, 'Slow']),
      },
      {
        k: 'banner',
        label: 'Goal banner',
        type: 'choice',
        def: 3.1,
        opts: OPT([2.2, 'Short'], [3.1, 'Normal'], [4, 'Long']),
      },
    ],
  },
  {
    id: 'rep',
    title: '🎬 Instant replays',
    note: 'Only your own goals get a replay.',
    items: [
      { k: 'replay', label: 'Instant replays', type: 'toggle', def: true },
      { k: 'rpn', label: 'Shots replayed', type: 'range', min: 1, max: 5, step: 1, def: 3, unit: '' },
      { k: 'rp1', label: 'Replay speed', type: 'range', min: 0.3, max: 1, step: 0.1, def: 0.6, unit: '×' },
      { k: 'rpslow', label: 'Repeat the goal in slow motion', type: 'toggle', def: true },
      { k: 'rp2', label: 'Slow-motion speed', type: 'range', min: 0.2, max: 0.6, step: 0.05, def: 0.4, unit: '×' },
      {
        k: 'rpend',
        label: 'When the replay ends',
        type: 'choice',
        def: 'wait',
        opts: OPT(['wait', 'Wait for me'], ['auto', 'Carry on']),
      },
      {
        k: 'rpbanner',
        label: '"Instant replay" banner',
        type: 'choice',
        def: 1.6,
        opts: OPT([1, 'Short'], [1.6, 'Normal'], [2.4, 'Long']),
      },
    ],
  },
  {
    id: 'ctl',
    title: '🎮 Controls',
    items: [
      {
        k: 'pull',
        label: 'Pull for full power',
        help: 'Shorter = more sensitive',
        type: 'range',
        min: 70,
        max: 130,
        step: 5,
        def: 92,
        unit: ' px',
      },
      {
        k: 'curve',
        label: 'Power build-up',
        help: 'Gentle gives finer control of soft shots',
        type: 'choice',
        def: 1.6,
        opts: OPT([1.9, 'Gentle'], [1.6, 'Normal'], [1.3, 'Direct']),
      },
      {
        k: 'minpull',
        label: 'Smallest pull that shoots',
        help: 'Protects against accidental touches',
        type: 'range',
        min: 10,
        max: 35,
        step: 1,
        def: 22,
        unit: '%',
      },
      {
        k: 'hold',
        label: 'Shortest hold that shoots',
        type: 'range',
        min: 0,
        max: 250,
        step: 10,
        def: 120,
        unit: ' ms',
      },
    ],
  },
  {
    id: 'cam',
    title: '🎥 Edge camera',
    note: 'Moves the pitch when you pull near the screen edge.',
    items: [
      { k: 'cam', label: 'Edge camera', type: 'toggle', def: true },
      {
        k: 'edge',
        label: 'Starts this close to the edge',
        type: 'range',
        min: 30,
        max: 70,
        step: 5,
        def: 46,
        unit: ' px',
      },
      {
        k: 'pan',
        label: 'Camera speed',
        type: 'choice',
        def: 240,
        opts: OPT([160, 'Slow'], [240, 'Normal'], [340, 'Fast']),
      },
    ],
  },
  {
    id: 'oth',
    title: '☁️ Backup',
    items: [{ k: 'bremind', label: 'Remind me to back up after each cup', type: 'toggle', def: true }],
  },
];
// skill matches: chosen on the quick match screen
export const SKILL_RULES = [
  {
    id: 'skill',
    items: [
      { k: 'target', label: 'Points to win', type: 'range', min: 5, max: 12, step: 1, def: 7, unit: ' pts' },
      {
        k: 'plays',
        label: 'Plays per turn',
        help: 'How many shots in a row each team takes before the turn passes',
        type: 'choice',
        def: 1,
        opts: [1, 2, 3].map((v) => ({ v, t: String(v) })),
      },
    ],
  },
];
const FORM_NAMES = ['Diamond', 'Arrow', 'Flat three', 'Box', 'Slant', 'Wide'];
export const RULES = [
  {
    id: 'match',
    title: '⚽ Match',
    items: [
      { k: 'goals', label: 'Goals to win', type: 'choice', def: 3, opts: OPT([3, '3']), disabled: true },
      {
        k: 'kick',
        label: 'Who kicks off',
        type: 'choice',
        def: 'random',
        opts: OPT(['random', 'Random'], ['me', 'Always me'], ['alt', 'Take turns']),
      },
      {
        k: 'form',
        label: 'Starting formation',
        help: 'Both teams always use the same one',
        type: 'choice',
        def: 'random',
        opts: OPT(['random', 'Random'], ...FORM_NAMES.map((n, i) => [i, n])),
      },
    ],
  },
  {
    id: 'diff',
    title: '💪 Difficulty',
    career: true,
    items: [
      {
        k: 'diff',
        label: 'Opponent strength',
        type: 'choice',
        def: 0,
        opts: OPT([-0.16, 'Very easy'], [-0.08, 'Easy'], [0, 'Normal'], [0.08, 'Hard'], [0.16, 'Very hard']),
      },
      {
        k: 'grow',
        label: 'Rivals raise their game each round',
        type: 'choice',
        def: 0.04,
        opts: OPT([0, 'No'], [0.02, 'A little'], [0.04, 'Normal'], [0.06, 'A lot']),
      },
      {
        k: 'cupGrow',
        label: 'Rivals improve from cup to cup',
        type: 'choice',
        def: 0.012,
        opts: OPT([0, 'No'], [0.006, 'Slowly'], [0.012, 'Normal'], [0.02, 'Faster']),
      },
    ],
  },
  {
    id: 'prog',
    title: '📈 Progression',
    items: [
      {
        k: 'lv',
        label: 'Skill levelling speed',
        help: 'How many goals, touches and saves Aim, Power and Keeping need',
        type: 'choice',
        def: 1,
        career: true,
        opts: OPT([1.6, 'Slow'], [1, 'Normal'], [0.6, 'Fast'], [0.35, 'Very fast']),
      },
      {
        k: 'guide',
        label: 'Aim line',
        help: "Earned: grows with each player's goals",
        type: 'choice',
        def: 'earn',
        opts: OPT(['earn', 'Earned'], [0, 'None'], [2, 'Short'], [3, 'Medium'], [5, 'Full']),
      },
      { k: 'powb', label: 'Power levels add shot strength', type: 'toggle', def: true, career: true },
      { k: 'reach', label: 'Keeping levels add reach in the goal area', type: 'toggle', def: true, career: true },
    ],
  },
  {
    id: 'world',
    title: '🏆 Cup world',
    career: true,
    items: [
      { k: 'cupsize', label: 'Clubs in each cup', type: 'choice', def: 32, opts: OPT([32, '32']), disabled: true },
      {
        k: 'upset',
        label: 'Upsets in other ties',
        help: 'How often lower-rated clubs knock out stronger ones',
        type: 'choice',
        def: 1.6,
        opts: OPT([2.6, 'Rare'], [1.6, 'Normal'], [1, 'Common'], [0.4, 'Chaos']),
      },
      {
        k: 'rot',
        label: 'Clubs swapped in and out each cup',
        type: 'choice',
        def: '2-3',
        opts: OPT(['0-1', '0–1'], ['2-3', '2–3'], ['4-6', '4–6']),
      },
      {
        k: 'nemT',
        label: 'Nemesis',
        help: 'How quickly a club that keeps beating you becomes your nemesis',
        type: 'choice',
        def: 5,
        opts: OPT([3.5, 'Quickly'], [5, 'Normal'], [7, 'Slowly']),
      },
    ],
  },
  {
    id: 'phys',
    title: '🔬 Physics (advanced)',
    note: 'Percentages are relative to the normal game.',
    items: [
      { k: 'maxv', label: 'Shot power', type: 'range', min: 750, max: 1100, step: 25, def: 900, pct: true },
      {
        k: 'fric',
        label: 'Friction',
        help: 'Higher = the ball and players stop sooner',
        type: 'range',
        min: 0.7,
        max: 1.4,
        step: 0.05,
        def: 1,
        pct: true,
      },
      { k: 'bwall', label: 'Wall bounce', type: 'range', min: 0.7, max: 1.3, step: 0.05, def: 1, pct: true },
      {
        k: 'body',
        label: 'Bounce between pieces',
        type: 'range',
        min: 0.5,
        max: 0.9,
        step: 0.02,
        def: 0.72,
        pct: true,
      },
      {
        k: 'bmass',
        label: 'Ball weight',
        help: 'Heavier = harder to knock away',
        type: 'range',
        min: 0.5,
        max: 1.1,
        step: 0.05,
        def: 0.75,
        pct: true,
      },
      {
        k: 'corners',
        label: 'Corner bumpers',
        type: 'choice',
        def: 26,
        opts: OPT([0, 'Off'], [18, 'Small'], [26, 'Normal'], [34, 'Large']),
      },
      { k: 'gw', label: 'Goal width', type: 'range', min: 90, max: 140, step: 2, def: 112, pct: true },
    ],
  },
];
export const COMFORT_PAGES = [
  ['feel', '🔊 Sound & vibration', ['snd', 'vib']],
  ['screen', '📺 Screen & replays', ['scr', 'rep']],
  ['controls', '🎮 Controls & camera', ['ctl', 'cam', 'oth']],
];
function defsOf(sch) {
  const d = {};
  for (const sec of sch) for (const it of sec.items) if (!it.disabled) d[it.k] = it.def;
  return d;
}
export const CDEF = defsOf(COMFORT),
  RDEF = defsOf(RULES),
  KDEF = defsOf(SKILL_RULES);
export const ruleSet = (st) => Object.assign({}, RDEF, st || {});
