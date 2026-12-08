// Scoreboard and match clock: the score, the time played, and the three
// phases of a match — kick-off, playing, and the full-time whistle. The
// match can end, and when it does the panel says who won.
import { MATCH_SECONDS } from './config.js';

export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_OVER = 'over';

/** A fresh match: 0-0, no time played, waiting for kick-off. */
export function createMatch(matchSeconds) {
  return {
    home: 0,
    away: 0,
    clock: 0,
    duration: matchSeconds || MATCH_SECONDS,
    phase: PHASE_KICKOFF,
    phaseTime: 0,
    lastScorer: null, // 'home' | 'away' | null
    winner: null,
  };
}

/** Advance the clock one step; the whistle blows at full time. */
export function stepMatchClock(match, dt) {
  if (match.phase !== PHASE_PLAY) return;
  match.clock += dt;
  if (match.clock >= match.duration) {
    match.clock = match.duration;
    match.phase = PHASE_OVER;
    match.phaseTime = 0;
    match.winner = match.home === match.away ? 'draw' : match.home > match.away ? 'home' : 'away';
  }
}

/** Record a goal for `teamKey` and hold the celebration phase. */
export function recordGoal(match, teamKey) {
  if (teamKey === 'home') match.home += 1;
  else match.away += 1;
  match.lastScorer = teamKey;
  match.phase = PHASE_GOAL;
  match.phaseTime = 0;
}

/** Seconds left on the clock, never below zero. */
export function secondsLeft(match) {
  return Math.max(0, match.duration - match.clock);
}

/** The clock as MM:SS, counting up from 00:00. */
export function clockText(match) {
  const total = Math.floor(match.clock);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/** "SENJA 2 - 1 BULAN", the line the scoreboard shows. */
export function scoreText(match) {
  return `SENJA ${match.home} - ${match.away} BULAN`;
}

/** The result line for the full-time panel. */
export function resultText(match) {
  if (match.winner === 'draw') return 'IMBANG! Kedua tim sama kuat malam ini.';
  if (match.winner === 'home') return 'SENJA FC MENANG! Juara Liga Senja malam ini.';
  return 'BULAN FC MENANG! Senja harus coba lagi besok.';
}
