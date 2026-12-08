// Liga Senja — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it
// to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The pitch rectangle, inside the stands. Goals sit on its left and right edges. */
export const PITCH = { x: 90, y: 96, width: 1100, height: 528 };
export const GOAL = { mouth: 150, depth: 30, post: 6 };

/** A match lasts two minutes of play; ?match=N overrides it (seconds). */
export const MATCH_SECONDS = 120;
/** How long the GOOOL! celebration holds before kick-off resumes. */
export const CELEBRATION_SECONDS = 2.6;

export const TEAMS = {
  home: {
    key: 'home',
    name: 'SENJA',
    fullName: 'Senja FC',
    shirt: '#f59e1b',
    shirtDark: '#b96f00',
    shorts: '#2b2118',
    socks: '#f59e1b',
    attack: 1, // attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'BULAN',
    fullName: 'Bulan FC',
    shirt: '#14b8a6',
    shirtDark: '#0a6e64',
    shorts: '#0f2a2e',
    socks: '#14b8a6',
    attack: -1, // attacks the left-hand goal
  },
};

/** Five a side: keeper, two defenders, one midfielder, one forward. */
export const FORMATION = [
  { role: 'GK', x: 0.06, y: 0.5 },
  { role: 'DF', x: 0.26, y: 0.28 },
  { role: 'DF', x: 0.26, y: 0.72 },
  { role: 'MF', x: 0.48, y: 0.5 },
  { role: 'FW', x: 0.68, y: 0.5 },
];

export const PLAYER = {
  radius: 13,
  walkSpeed: 205,
  sprintSpeed: 305,
  dribbleSpeed: 185,
  accel: 2400,
  friction: 6.5,
  /** A defender this close to the carrier can poke the ball loose. */
  stealRadius: 22,
  stealCooldown: 0.9,
};

export const BALL = {
  radius: 8,
  friction: 1.15, // per second, exponential decay of speed
  passSpeed: 560,
  shotSpeed: 740,
  maxSpeed: 900,
  /** The ball must be this slow before a player can trap it. */
  trapSpeed: 260,
  catchRadius: 20,
};

export const STAMINA = {
  max: 100,
  sprintDrain: 26, // per second while sprinting
  jogRegen: 13, // per second while not sprinting
  dribbleDrain: 4, // per second while carrying the ball
  /** Below this, sprint does nothing until the bar recovers past it. */
  exhaustedBelow: 12,
  recoverAbove: 30,
};

export const PALETTE = {
  backdrop: '#171a12',
  standTop: '#232a1e',
  standBottom: '#1d241a',
  grassA: '#3f9e4d',
  grassB: '#379245',
  line: '#e8f5e9',
  goalNet: '#f5f5f0',
  ball: '#ffffff',
  ballMark: '#222222',
  text: '#f4f1e6',
  muted: '#b9c4a8',
  panel: '#20261c',
  panelEdge: '#f59e1b',
  home: '#f59e1b',
  away: '#14b8a6',
  gold: '#ffd54a',
  shadow: 'rgba(0, 0, 0, 0.35)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'liga-senja.best';
