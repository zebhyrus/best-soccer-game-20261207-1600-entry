// Pitch geometry only: where the lines are, where the goals are, and what
// counts as inside the field. Nothing here moves; the ball and players ask
// these helpers where they are allowed to be.
import { FIELD, GOAL, PITCH } from './config.js';

export const pitch = {
  left: PITCH.x,
  right: PITCH.x + PITCH.width,
  top: PITCH.y,
  bottom: PITCH.y + PITCH.height,
  centreX: PITCH.x + PITCH.width / 2,
  centreY: PITCH.y + PITCH.height / 2,
  goalTop: PITCH.y + PITCH.height / 2 - GOAL.mouth / 2,
  goalBottom: PITCH.y + PITCH.height / 2 + GOAL.mouth / 2,
};

/** The goal a team attacks: 'left' for the away side, 'right' for the home side. */
export function attackGoalX(teamKey) {
  return teamKey === 'home' ? pitch.right : pitch.left;
}

/** The goal a team defends. */
export function defendGoalX(teamKey) {
  return teamKey === 'home' ? pitch.left : pitch.right;
}

/** True when (x, y) is inside the goal mouth of the goal at `goalX`. */
export function insideMouth(y) {
  return y > pitch.goalTop + 2 && y < pitch.goalBottom - 2;
}

/** Keep a player on the pitch (players never leave the grass). */
export function clampPlayerToPitch(player, radius) {
  player.x = Math.min(pitch.right - radius, Math.max(pitch.left + radius, player.x));
  player.y = Math.min(pitch.bottom - radius, Math.max(pitch.top + radius, player.y));
}

/**
 * Keep the ball on the pitch, bouncing off the touchlines and the goal
 * line outside the mouth, and off the goal posts themselves. Returns
 * 'goal-home' | 'goal-away' | null: a goal is scored when the ball crosses
 * a goal line inside the mouth.
 */
export function bounceBallOffPitch(ball) {
  const r = ball.radius;
  if (ball.y < pitch.top + r) {
    ball.y = pitch.top + r;
    ball.vy = Math.abs(ball.vy) * 0.6;
  } else if (ball.y > pitch.bottom - r) {
    ball.y = pitch.bottom - r;
    ball.vy = -Math.abs(ball.vy) * 0.6;
  }
  if (ball.x < pitch.left + r) {
    if (insideMouth(ball.y)) return 'goal-away';
    ball.x = pitch.left + r;
    ball.vx = Math.abs(ball.vx) * 0.55;
  } else if (ball.x > pitch.right - r) {
    if (insideMouth(ball.y)) return 'goal-home';
    ball.x = pitch.right - r;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  return null;
}

/** The two goal posts of the goal at `goalX`, as {x, y} points. */
export function goalPosts(goalX) {
  return [
    { x: goalX, y: pitch.goalTop },
    { x: goalX, y: pitch.goalBottom },
  ];
}

/** Home position of a player from its formation slot (0..1 across the pitch). */
export function formationSpot(teamKey, slot) {
  const attack = teamKey === 'home' ? 1 : -1;
  const fx = attack === 1 ? slot.x : 1 - slot.x;
  return {
    x: pitch.left + fx * PITCH.width,
    y: pitch.top + slot.y * PITCH.height,
  };
}

/** Distance between two points. */
export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

/** Angle from (ax, ay) toward (bx, by). */
export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

export { FIELD, GOAL, PITCH };
