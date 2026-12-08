// The screenshot scenes behind ?shot=cover|goal|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (chase the ball, dribble up the pitch,
// shoot in range), so the frame is what a real game looks like and the
// same seed always gives the same frame.
import { STEP } from './config.js';
import { attackGoalX, pitch } from './pitch.js';
import { PHASE_GOAL, PHASE_KICKOFF, PHASE_OVER } from './scoreboard.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const COVER_SECONDS = 38;
const GOAL_LIMIT_SECONDS = 150;

/** Where the autopilot wants the controlled player to go, and what to do. */
function autopilotDriver(world) {
  const controlled = world.controlled;
  const ball = world.ball;
  const goalX = attackGoalX('home');
  if (ball.owner === controlled) {
    const distToGoal = Math.abs(goalX - controlled.x);
    if (distToGoal < 300) {
      return { dirX: 0, dirY: 0, sprint: false, shoot: true, aimY: controlled.y > pitch.centreY ? -0.4 : 0.4 };
    }
    const dx = goalX - controlled.x;
    const dy = pitch.centreY + (controlled.y - pitch.centreY) * 0.3 - controlled.y;
    const len = Math.hypot(dx, dy) || 1;
    return { dirX: dx / len, dirY: dy / len, sprint: distToGoal > 380, shoot: false, aimY: 0 };
  }
  if (ball.owner && ball.owner.team === 'home') {
    // Support: hold a lane ahead of the carrier.
    const forward = 120;
    const tx = ball.x + forward;
    const ty = controlled.homeY * 0.5 + ball.y * 0.5;
    const dx = tx - controlled.x;
    const dy = ty - controlled.y;
    const len = Math.hypot(dx, dy) || 1;
    return { dirX: dx / len, dirY: dy / len, sprint: false, shoot: false, aimY: 0 };
  }
  const dx = ball.x - controlled.x;
  const dy = ball.y - controlled.y;
  const len = Math.hypot(dx, dy) || 1;
  return { dirX: dx / len, dirY: dy / len, sprint: len > 220, shoot: false, aimY: 0 };
}

/** Step the world forward `seconds` with the autopilot driving. */
function playForward(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    world.step(autopilotDriver(world), STEP);
    if (world.match.phase === PHASE_OVER) break;
  }
}

/** Play forward until `stop` says so (or `seconds` run out). */
function playUntil(world, seconds, stop) {
  const steps = Math.round(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    world.step(autopilotDriver(world), STEP);
    if (stop(world)) break;
  }
}

/**
 * Set `world` to the named scene (cover, goal or end; any other name is
 * cover) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'goal') {
    // Play until the first goal goes in; the celebration frame is the shot.
    playUntil(world, GOAL_LIMIT_SECONDS, (w) => w.match.phase === PHASE_GOAL);
    if (world.match.phase !== PHASE_GOAL) {
      // No goal fell in open play: set up a real one — the controlled
      // forward takes the ball 220 px out and shoots, through the rules.
      // The keeper can smother one, so try a few aim points.
      const aims = [0.3, -0.45, 0.45, 0];
      for (const aimY of aims) {
        if (world.match.phase === PHASE_GOAL) break;
        world.stageGoalSetup();
        world.step({ dirX: 0, dirY: 0, sprint: false, shoot: true, aimY }, STEP);
        for (let index = 0; index < 150 && world.match.phase !== PHASE_GOAL; index += 1) {
          world.step({ dirX: 0, dirY: 0, sprint: false, shoot: false, aimY: 0 }, STEP);
        }
      }
    }
    // Let the celebration run a beat so the crowd is mid-jump.
    for (let index = 0; index < 45; index += 1) world.step({ dirX: 0, dirY: 0, sprint: false, shoot: false, aimY: 0 }, STEP);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    // Play to the whistle, however many goals and celebrations it takes.
    playUntil(world, 400, (w) => w.match.phase === PHASE_OVER);
    return { screen: world.match.phase === PHASE_OVER ? SCREEN_OVER : SCREEN_PLAY };
  }
  playForward(world, COVER_SECONDS);
  // A cover shows live play, not the goal banner or a kick-off huddle:
  // if the staging ended in a celebration, play through to open play.
  if (world.match.phase === PHASE_GOAL || world.match.phase === PHASE_KICKOFF) {
    playForward(world, 5);
  }
  return { screen: SCREEN_PLAY };
}

export { SCREEN_TITLE };
