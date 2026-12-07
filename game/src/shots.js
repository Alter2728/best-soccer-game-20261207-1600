// Staged screenshot scenes (?shot=cover|pass|shot|goal with &seed=N). Each one
// builds a real match state — the same state the live game uses — and places the
// players and the ball by hand, so the frame is exactly what a good moment of
// play looks like and the same seed always gives the same frame.
import { BALL, GOAL, PITCH } from './config.js';
import { SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_PLAY, resetKickoff } from './state.js';
import { spawnConfetti } from './render-players.js';

const CENTRE = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };

function place(state, team, index, x, y, facing = 0) {
  const player = state.players[team * 5 + index];
  player.x = x;
  player.y = y;
  player.vx = 0;
  player.vy = 0;
  player.facing = facing;
  return player;
}

/** Kickoff: both teams in shape, the ball on the spot, clock at 3:00. */
function stageCover(state) {
  resetKickoff(state, 0);
  state.screen = SCREEN_PLAY;
  state.timeLeft = 180;
  state.aim.x = CENTRE.x + 260;
  state.aim.y = CENTRE.y - 60;
  return state.screen;
}

/** Build-up: a Gull receives a pass in midfield while Foxes press. */
function stagePass(state) {
  resetKickoff(state, 0);
  state.screen = SCREEN_PLAY;
  state.timeLeft = 142;
  place(state, 0, 4, 560, 330, 0.2);
  place(state, 0, 3, 430, 300, 0.3);
  place(state, 0, 2, 500, 500, -0.4);
  place(state, 0, 1, 300, 220, 0.1);
  place(state, 0, 0, 150, 364, 0);
  place(state, 1, 4, 700, 300, Math.PI);
  place(state, 1, 3, 640, 430, Math.PI - 0.3);
  place(state, 1, 2, 760, 480, Math.PI + 0.2);
  place(state, 1, 1, 900, 220, Math.PI);
  place(state, 1, 0, 1090, 364, Math.PI);
  // The ball is mid-pass between the midfielder and the forward.
  state.ball.owner = null;
  state.ball.x = 490;
  state.ball.y = 316;
  state.ball.z = 6;
  state.ball.vx = 300;
  state.ball.vy = 40;
  state.ball.vz = 0;
  state.controlled = 4;
  state.aim.x = 760;
  state.aim.y = 300;
  return state.screen;
}

/** The shot: a Gull drives at goal, the ball rising, the keeper diving. */
function stageShotScene(state) {
  resetKickoff(state, 0);
  state.screen = SCREEN_PLAY;
  state.timeLeft = 87;
  const shooter = place(state, 0, 4, 900, 330, -0.15);
  place(state, 0, 3, 760, 250, 0.1);
  place(state, 0, 2, 700, 480, 0);
  place(state, 0, 1, 560, 200, 0.2);
  place(state, 0, 0, 150, 364, 0);
  place(state, 1, 0, 1150, 400, Math.PI);
  place(state, 1, 1, 1000, 250, Math.PI);
  place(state, 1, 2, 1040, 470, Math.PI);
  place(state, 1, 3, 860, 420, Math.PI + 0.3);
  place(state, 1, 4, 980, 330, Math.PI);
  // Ball rising toward the top corner, keeper diving across.
  state.ball.owner = null;
  state.ball.x = 990;
  state.ball.y = 330;
  state.ball.z = 34;
  state.ball.vx = 620;
  state.ball.vy = -25;
  state.ball.vz = 60;
  state.ball.lastTouch = 4;
  state.players[5].x = 1130;
  state.players[5].y = 396;
  state.players[5].vx = -160;
  state.players[5].vy = -120;
  state.controlled = 4;
  state.aim.x = 1216;
  state.aim.y = 330;
  void shooter;
  return state.screen;
}

/** The goal: banner up, confetti falling, crowd jumping, 1–0 on the board. */
function stageGoal(state) {
  resetKickoff(state, 0);
  state.screen = SCREEN_GOAL;
  state.timeLeft = 61;
  state.score = [1, 0];
  state.goalScorer = 0;
  state.goalBanner = 1.4;
  state.crowdExcite = 1;
  place(state, 0, 4, 1080, 330, -0.5);
  place(state, 0, 3, 980, 260, -0.3);
  place(state, 0, 2, 940, 440, 0.2);
  place(state, 0, 1, 700, 200, 0);
  place(state, 0, 0, 150, 364, 0);
  place(state, 1, 0, 1140, 430, Math.PI);
  place(state, 1, 1, 1000, 240, Math.PI);
  place(state, 1, 2, 900, 480, Math.PI);
  place(state, 1, 3, 820, 340, Math.PI);
  place(state, 1, 4, 1060, 300, Math.PI);
  state.ball.owner = null;
  state.ball.x = 1190;
  state.ball.y = 330;
  state.ball.z = 0;
  state.ball.vx = 40;
  state.ball.vy = 10;
  state.ball.vz = 0;
  spawnConfetti(state);
  return state.screen;
}

/** Full-time panel, kept for the playtest, not a screenshot. */
function stageEnd(state) {
  resetKickoff(state, 0);
  state.screen = SCREEN_FULLTIME;
  state.timeLeft = 0;
  state.score = [2, 1];
  return state.screen;
}

const STAGES = { cover: stageCover, pass: stagePass, shot: stageShotScene, goal: stageGoal, end: stageEnd };

/** Set `state` to the named scene and return the screen to draw. */
export function stageShot(name, state) {
  const stage = STAGES[name] ?? STAGES.cover;
  return stage(state);
}

export { BALL, GOAL };
