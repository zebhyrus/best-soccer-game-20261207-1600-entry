// Players: eleven bodies on the grass (five a side), each with a home
// spot, a role, and a stamina bar. One of the home side is yours; the rest
// are run by simple football sense: support the carrier, press the ball,
// track back when beaten, and keepers who guard their line.
import { FORMATION, PLAYER, TEAMS } from './config.js';
import { clampPlayerToPitch, defendGoalX, distance, formationSpot, pitch } from './pitch.js';
import { createStamina, updateStamina } from './stamina.js';

let nextId = 1;

/** Build both teams from the formation, keepers first. */
export function createTeams() {
  const teams = { home: [], away: [] };
  for (const key of ['home', 'away']) {
    FORMATION.forEach((slot, index) => {
      const spot = formationSpot(key, slot);
      teams[key].push({
        id: nextId++,
        team: key,
        role: slot.role,
        number: index + 1,
        name: TEAMS[key].name,
        homeX: spot.x,
        homeY: spot.y,
        x: spot.x,
        y: spot.y,
        vx: 0,
        vy: 0,
        facing: key === 'home' ? 0 : Math.PI,
        stamina: createStamina(),
        sprinting: false,
        exhausted: false,
        open: false, // no opponent within pressing distance
        expectingPass: false,
        shotCooldown: 0,
        stealCooldown: 0,
        dive: 0, // keeper dive timer, for the animation
      });
    });
  }
  return teams;
}

/** Put every player back on their home spot (kick-off, after a goal). */
export function resetTeamsToKickoff(teams) {
  for (const key of ['home', 'away']) {
    for (const player of teams[key]) {
      player.x = player.homeX;
      player.y = player.homeY;
      player.vx = 0;
      player.vy = 0;
      player.facing = key === 'home' ? 0 : Math.PI;
      player.expectingPass = false;
      player.stealCooldown = 0;
    }
  }
}

/** Move a player by an input direction, with acceleration and friction. */
export function movePlayer(player, dirX, dirY, wantSprint, carrying, dt) {
  const length = Math.hypot(dirX, dirY);
  let nx = 0;
  let ny = 0;
  if (length > 0.01) {
    nx = dirX / length;
    ny = dirY / length;
    player.facing = Math.atan2(ny, nx);
  }
  const maySprint = updateStamina(player.stamina, dt, wantSprint && length > 0.01, carrying);
  player.sprinting = maySprint;
  const topSpeed = carrying
    ? PLAYER.dribbleSpeed * (maySprint ? 1.25 : 1)
    : maySprint
      ? PLAYER.sprintSpeed
      : PLAYER.walkSpeed;
  player.vx += nx * PLAYER.accel * dt;
  player.vy += ny * PLAYER.accel * dt;
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > topSpeed) {
    player.vx = (player.vx / speed) * topSpeed;
    player.vy = (player.vy / speed) * topSpeed;
  }
  const drag = Math.exp(-PLAYER.friction * dt);
  if (length <= 0.01) {
    player.vx *= drag;
    player.vy *= drag;
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  clampPlayerToPitch(player, PLAYER.radius);
}

/** Mark each player open when no opponent is close enough to press them. */
export function markOpenPlayers(allPlayers) {
  for (const player of allPlayers) {
    player.open = true;
    for (const other of allPlayers) {
      if (other.team === player.team) continue;
      if (distance(player.x, player.y, other.x, other.y) < 70) {
        player.open = false;
        break;
      }
    }
  }
}

/**
 * One AI step for a single outfield player who is not the controlled one.
 * The ball's carrier is chased; everyone else takes a support spot between
 * their home position and the play, biased up the pitch when their team
 * has the ball and back toward their own goal when it does not.
 */
export function stepOutfieldAi(player, ball, teams, dt) {
  const ownGoalX = defendGoalX(player.team);
  const hasBall = ball.owner && ball.owner.team === player.team;
  const ballLoose = !ball.owner;
  let targetX = player.homeX;
  let targetY = player.homeY;
  let urgency = 0.55;

  if (ball.owner === player) {
    // Carrying: dribble up the pitch toward the goal, away from pressure.
    const goalX = player.team === 'home' ? pitch.right : pitch.left;
    targetX = goalX;
    targetY = pitch.centreY + (player.y - pitch.centreY) * 0.4;
    urgency = 0.8;
  } else if (hasBall || ballLoose) {
    const dx = ball.x - player.x;
    const dy = ball.y - player.y;
    const dist = Math.hypot(dx, dy);
    const closest = nearestTeammateToBall(player.team, teams, ball);
    if (closest === player) {
      // Closest to the ball goes and gets it.
      targetX = ball.x;
      targetY = ball.y;
      urgency = 0.95;
    } else {
      // The rest offer a passing lane: ahead of the ball, spread wide to
      // one side so the run never goes through the carrier.
      const forward = player.team === 'home' ? 1 : -1;
      const lane = player.number % 2 === 0 ? 110 : -110;
      targetX = ball.x + forward * 150 * (player.role === 'FW' ? 1.4 : 0.6);
      targetY = player.homeY * 0.45 + ball.y * 0.55 + lane;
      urgency = 0.6;
    }
    if (dist < 200 && closest === player) urgency = 1;
  } else {
    // Defending: drop between the ball and our own goal, on our side.
    const towardGoal = 0.35;
    targetX = player.homeX * (1 - towardGoal) + ownGoalX * towardGoal;
    targetY = player.homeY * 0.4 + ball.y * 0.6;
    urgency = 0.7;
    const carrier = ball.owner;
    if (carrier) {
      const dist = distance(player.x, player.y, carrier.x, carrier.y);
      const closest = nearestTeammateToBall(player.team, teams, ball);
      if (closest === player && dist < 380) {
        targetX = carrier.x;
        targetY = carrier.y;
        urgency = 1;
      }
    }
  }

  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 6) {
    movePlayer(player, 0, 0, false, false, dt);
    return;
  }
  const sprint = dist > 170 && urgency > 0.8;
  movePlayer(player, (dx / dist) * urgency, (dy / dist) * urgency, sprint, false, dt);
}

/** The teammate closest to the ball (keepers excluded). */
export function nearestTeammateToBall(teamKey, teams, ball) {
  let best = null;
  let bestDist = Infinity;
  for (const player of teams[teamKey]) {
    if (player.role === 'GK') continue;
    const dist = distance(player.x, player.y, ball.x, ball.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = player;
    }
  }
  return best;
}

/**
 * One AI step for a keeper: shuffle along the goal line tracking the ball,
 * and rush out to smother a slow ball near the box. A dive starts when a
 * fast shot is heading for the goal.
 */
export function stepKeeperAi(keeper, ball, dt) {
  const goalX = defendGoalX(keeper.team);
  const lineX = keeper.team === 'home' ? goalX + 26 : goalX - 26;
  let targetX = lineX;
  let targetY = pitch.centreY + (ball.y - pitch.centreY) * 0.6;
  let sprint = false;
  if (!ball.owner && ball.z < 4) {
    const dist = distance(ball.x, ball.y, keeper.x, keeper.y);
    if (dist < 150) {
      targetX = ball.x;
      targetY = ball.y;
      sprint = true;
    }
    // A fast ball heading for our goal: dive for the line it will cross.
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const towardGoal = (keeper.team === 'home' && ball.vx < 0) || (keeper.team === 'away' && ball.vx > 0);
    if (ballSpeed > 350 && towardGoal) {
      const secondsToLine = Math.abs((goalX - ball.x) / (ball.vx || 1));
      const crossY = ball.y + ball.vy * secondsToLine;
      if (crossY > pitch.goalTop - 50 && crossY < pitch.goalBottom + 50) {
        targetX = lineX;
        targetY = crossY;
        sprint = true;
        keeper.dive = 0.35;
      }
    }
  }
  if (keeper.dive > 0) keeper.dive -= dt;
  const dx = targetX - keeper.x;
  const dy = targetY - keeper.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) {
    movePlayer(keeper, 0, 0, false, false, dt);
    return;
  }
  movePlayer(keeper, (dx / dist) * 0.9, (dy / dist) * 0.9, sprint, false, dt);
}

/**
 * A defender's steal: when an opponent carrier is inside the steal radius,
 * the carrier is not under post-trap protection, and the cooldown is clear,
 * poke the ball loose in front of them.
 */
export function trySteal(defender, ball, dt, now) {
  if (defender.stealCooldown > 0) {
    defender.stealCooldown -= dt;
    return false;
  }
  const carrier = ball.owner;
  if (!carrier || carrier.team === defender.team) return false;
  if (carrier.protectUntil && carrier.protectUntil > now) return false;
  if (distance(defender.x, defender.y, carrier.x, carrier.y) > PLAYER.stealRadius + PLAYER.radius) return false;
  defender.stealCooldown = PLAYER.stealCooldown;
  const angle = Math.atan2(carrier.y - defender.y, carrier.x - defender.x);
  ball.owner = null;
  ball.vx = Math.cos(angle) * 260;
  ball.vy = Math.sin(angle) * 260;
  ball.x = carrier.x + Math.cos(angle) * 20;
  ball.y = carrier.y + Math.sin(angle) * 20;
  return true;
}
