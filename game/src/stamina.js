// Stamina: sprinting spends it, jogging gets it back. A player who runs
// it dry cannot sprint again until the bar climbs back past the recovery
// line, so sprinting is a choice, not a way to hold Shift forever.
import { STAMINA } from './config.js';

/** A fresh stamina bar: full, and allowed to sprint. */
export function createStamina() {
  return { value: STAMINA.max, exhausted: false };
}

/**
 * Spend or recover stamina for one step. `sprinting` is true when the
 * player is asking for sprint speed; `carrying` when they have the ball.
 * Returns true when the player may sprint this step.
 */
export function updateStamina(bar, dt, sprinting, carrying) {
  if (sprinting && !bar.exhausted) {
    bar.value -= STAMINA.sprintDrain * dt;
    if (bar.value <= 0) {
      bar.value = 0;
      bar.exhausted = true;
    }
  } else {
    bar.value += STAMINA.jogRegen * dt;
    if (carrying) bar.value -= STAMINA.dribbleDrain * dt;
    if (bar.value > STAMINA.max) bar.value = STAMINA.max;
  }
  if (bar.exhausted && bar.value >= STAMINA.recoverAbove) bar.exhausted = false;
  return sprinting && !bar.exhausted;
}

/** Fraction of the bar that is filled, 0..1, for the stamina meter. */
export function staminaFraction(bar) {
  return bar.value / STAMINA.max;
}
