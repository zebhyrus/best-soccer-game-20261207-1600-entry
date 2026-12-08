// The crowd: two stands of supporters around the pitch. They sway gently
// all match, and when a goal goes in they jump, wave, and roar — the
// excitement rises at once and fades slowly back to a murmur.
import { createRandom } from './random.js';

const STANDS = [
  { y: 14, rows: 2, count: 46 },
  { y: 668, rows: 2, count: 46 },
];
const SHIRT_COLOURS = ['#f59e1b', '#14b8a6', '#e8e4d8', '#d94f3d', '#7fb069', '#5b8dd9', '#e5b8d0'];

/** Build the crowd once: fixed seats, varied colours, a little phase each. */
export function createCrowd(random) {
  const fans = [];
  for (const stand of STANDS) {
    for (let row = 0; row < stand.rows; row += 1) {
      for (let index = 0; index < stand.count; index += 1) {
        fans.push({
          x: 60 + (index + 0.5) * ((1280 - 120) / stand.count) + random.range(-6, 6),
          y: stand.y + row * 22,
          colour: random.pick(SHIRT_COLOURS),
          phase: random.range(0, Math.PI * 2),
          size: random.range(5, 8),
          flag: random.next() < 0.12, // a few fans wave little flags
        });
      }
    }
  }
  return { fans, excitement: 0.15, time: 0 };
}

/** A goal sends the excitement to the roof; it decays back to a murmur. */
export function crowdGoal(crowd) {
  crowd.excitement = 1;
}

/** Advance the crowd one step: sway, and excitement easing down. */
export function stepCrowd(crowd, dt) {
  crowd.time += dt;
  crowd.excitement += (0.15 - crowd.excitement) * dt * 0.35;
}

/** How high a fan is jumping right now, 0 when calm, 1 at full roar. */
export function fanJump(crowd, fan) {
  const wave = Math.sin(crowd.time * 6 + fan.phase);
  const base = 0.12 + 0.1 * Math.max(0, wave);
  const roar = crowd.excitement * Math.max(0, Math.sin(crowd.time * 9 + fan.phase * 2));
  return base + roar * 0.9;
}
