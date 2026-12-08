// Shooting: a shot leaves hard and rises, so the keeper has a real chance
// to stop it and a shot from distance is a gamble, not a guarantee. A goal
// is the ball crossing the line inside the mouth; this file only names the
// shot, the pitch decides the goal.
import { BALL } from './config.js';
import { angleTo, attackGoalX, pitch } from './pitch.js';
import { kickBall } from './ball.js';

/** Where a shot from `shooter` is aimed: the far post, steered by `aimY` (-1..1 across the mouth). */
export function aimShotAtGoal(shooter, aimY) {
  const goalX = attackGoalX(shooter.team);
  const targetY = pitch.centreY + aimY * (pitch.goalBottom - pitch.goalTop) * 0.42;
  return { angle: angleTo(shooter.x, shooter.y, goalX, targetY), targetY };
}

/**
 * Take the shot. Power falls off with distance, so a close shot is fast
 * and a long one floats; the lift makes the ball rise off the grass and
 * read at speed. Returns the shot's angle and speed.
 */
export function takeShot(ball, shooter, aimY) {
  const goalX = attackGoalX(shooter.team);
  const dist = Math.abs(goalX - shooter.x);
  const power = Math.max(0.55, 1 - dist / 1400);
  const { angle } = aimShotAtGoal(shooter, aimY);
  const speed = BALL.shotSpeed * power;
  const lift = 130 + power * 90;
  kickBall(ball, angle, speed, lift);
  ball.lastTouch = shooter;
  shooter.shotCooldown = 0.5;
  return { angle, speed };
}

/** True when `shooter` is close enough to the goal that a shot is worth taking. */
export function inShootingRange(shooter) {
  const goalX = attackGoalX(shooter.team);
  return Math.abs(goalX - shooter.x) < 430;
}
