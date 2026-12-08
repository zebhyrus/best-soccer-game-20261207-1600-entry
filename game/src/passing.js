// Passing: pick the teammate the pass is meant for, then kick the ball
// toward where they will be, not where they stand. A pass that travels is
// a pass the receiver can run onto, and a pass played into space beats a
// pass played at a marked man.
import { angleTo, distance } from './pitch.js';
import { kickBall } from './ball.js';

/**
 * The best receiver for a pass aimed at `aimAngle` from `passer`: the
 * teammate most nearly in that direction, weighted toward the open ones.
 * Returns null when no teammate is a sensible target.
 */
export function choosePassReceiver(passer, teammates, aimAngle) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === passer) continue;
    const angle = angleTo(passer.x, passer.y, mate.x, mate.y);
    let diff = Math.abs(angle - aimAngle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > Math.PI * 0.55) continue; // behind the passer: not this pass
    const dist = distance(passer.x, passer.y, mate.x, mate.y);
    const score = 90 - diff * 55 - dist * 0.06 + (mate.open ? 25 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/**
 * Play the pass: the ball leaves toward the receiver's run, a little ahead
 * of them, at a speed that reaches them while they are still moving. The
 * receiver is marked so the control switches to them on arrival.
 */
export function playPass(ball, passer, receiver) {
  const lead = 0.35; // seconds of the receiver's run to aim ahead of
  const targetX = receiver.x + receiver.vx * lead;
  const targetY = receiver.y + receiver.vy * lead;
  const angle = angleTo(passer.x, passer.y, targetX, targetY);
  const dist = distance(passer.x, passer.y, targetX, targetY);
  // Fast enough to beat a press, slow enough to trap on arrival: the
  // ball sheds speed to friction on the way, so the speed is set from the
  // distance, not flat. A short pass arrives soft, a long one still dies.
  const speed = Math.min(560, Math.max(320, dist * 1.9));
  kickBall(ball, angle, speed, 0);
  ball.lastTouch = passer;
  receiver.expectingPass = true;
  return { angle, speed };
}
