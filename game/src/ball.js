// The ball: a free body with friction, a little height when it is kicked
// hard, and one owner at a time. It never teleports: every frame it moves
// by its velocity, slows down, and bounces off the pitch edges (see pitch.js).
import { BALL, STEP } from './config.js';
import { bounceBallOffPitch, distance } from './pitch.js';

/** A ball at the centre spot, still. */
export function createBall() {
  return {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    z: 0, // height above the grass, in pixels on screen
    vz: 0,
    radius: BALL.radius,
    owner: null, // the player carrying it, or null when it is loose
    lastTouch: null,
    trail: [], // recent positions, for the motion streak at speed
  };
}

/** Put the ball on the centre spot for kick-off. */
export function placeBallAtCentre(ball, cx, cy) {
  ball.x = cx;
  ball.y = cy;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.trail.length = 0;
}

/** Kick the ball in direction `angle` at `speed`, lifting it by `lift`. */
export function kickBall(ball, angle, speed, lift) {
  ball.owner = null;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = lift || 0;
  ball.z = Math.max(ball.z, 0);
}

/** The ball's speed across the grass, ignoring its height. */
export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

/** True when the ball is slow enough for a player to trap it. */
export function ballIsTrappable(ball) {
  return ball.z <= 2 && ballSpeed(ball) <= BALL.trapSpeed;
}

/**
 * Advance the ball one fixed step. Returns 'goal-home' | 'goal-away' when
 * it crosses a goal line inside the mouth, else null. A carried ball rides
 * just ahead of its owner's feet instead.
 */
export function stepBall(ball, dt) {
  if (ball.owner) {
    const owner = ball.owner;
    const angle = owner.facing ?? 0;
    ball.x = owner.x + Math.cos(angle) * 18;
    ball.y = owner.y + Math.sin(angle) * 18;
    ball.vx = 0;
    ball.vy = 0;
    ball.z = 0;
    ball.vz = 0;
    ball.trail.length = 0;
    return null;
  }
  const decay = Math.exp(-BALL.friction * dt);
  ball.vx *= decay;
  ball.vy *= decay;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // Height: gravity pulls it back to the grass; it lands with a small bounce.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= 900 * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = ball.vz < -120 ? -ball.vz * 0.35 : 0;
    }
  }
  if (ballSpeed(ball) > 60) {
    ball.trail.unshift({ x: ball.x, y: ball.y });
    if (ball.trail.length > 7) ball.trail.pop();
  } else if (ball.trail.length > 0) {
    ball.trail.pop();
  }
  return bounceBallOffPitch(ball);
}

/**
 * Try to let `player` trap a loose ball: close enough, slow enough, on the
 * ground. `maxSpeed` lets a keeper smother a shot no outfield player could
 * hold. Returns true when the player now owns the ball.
 */
export function tryTrapBall(ball, player, maxSpeed) {
  if (ball.owner) return false;
  if (ball.z > 2) return false;
  if (ballSpeed(ball) > (maxSpeed ?? BALL.trapSpeed)) return false;
  if (distance(ball.x, ball.y, player.x, player.y) > BALL.catchRadius + player.radius) return false;
  ball.owner = player;
  ball.lastTouch = player;
  ball.vx = 0;
  ball.vy = 0;
  return true;
}

export { STEP };
