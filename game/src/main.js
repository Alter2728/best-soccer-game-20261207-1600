// Boot and the one loop: input every frame, the world in fixed 1/60 s steps, and
// the renderer paints what is there. Screens: title, play, goal celebration and
// full time. ?shot=cover|pass|shot|goal|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { BALL, GOAL_BANNER_SECONDS, MATCH_SECONDS, PITCH, STEP } from './config.js';
import { SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_PLAY, SCREEN_TITLE, createState, resetKickoff } from './state.js';
import { EVENT_GOAL_AWAY, EVENT_GOAL_HOME, EVENT_KICK, EVENT_POST, EVENT_TACKLE, kickBall, movePlayer, passBall, stepBall, tryTackle } from './physics.js';
import { stepAi } from './ai.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PASS, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawPitch } from './render-pitch.js';
import { drawBall, drawConfetti, drawPlayers, spawnConfetti } from './render-players.js';
import { drawFullTime, drawGoalBanner, drawHints, drawPaused, drawScoreboard, drawTitle } from './render-hud.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const state = createState(seed);
const audio = createAudio();

/** The player the human drives: the nearest home outfielder to the ball. */
function pickControlled() {
  if (state.ball.owner && state.ball.owner.team === 0 && state.ball.owner.role !== 'GK') {
    state.controlled = state.ball.owner.team * 5 + state.ball.owner.index;
    return;
  }
  let best = null;
  let bestDist = Infinity;
  for (const player of state.players) {
    if (player.team !== 0 || player.role === 'GK') continue;
    const dist = Math.hypot(player.x - state.ball.x, player.y - state.ball.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = player;
    }
  }
  if (best) state.controlled = best.team * 5 + best.index;
}

function announce(message) {
  status.textContent = message;
}

function onGoal(scoringTeam) {
  state.score[scoringTeam] += 1;
  state.goalScorer = scoringTeam;
  state.goalBanner = GOAL_BANNER_SECONDS;
  state.screen = SCREEN_GOAL;
  state.crowdExcite = 1;
  spawnConfetti(state);
  audio.cheer();
  audio.whistle(1);
  announce(`Goal! ${scoringTeam === 0 ? 'Harbor Gulls' : 'Ember Foxes'} lead ${state.score[0]} to ${state.score[1]}.`);
}

function endMatch() {
  state.screen = SCREEN_FULLTIME;
  state.timeLeft = 0;
  audio.whistle(3);
  const winner =
    state.score[0] > state.score[1] ? 'Harbor Gulls win' : state.score[1] > state.score[0] ? 'Ember Foxes win' : 'A draw';
  announce(`Full time. ${state.score[0]} to ${state.score[1]}. ${winner}. Press R to play again.`);
}

function startMatch() {
  resetKickoff(state, 0);
  state.score = [0, 0];
  state.timeLeft = MATCH_SECONDS;
  state.screen = SCREEN_PLAY;
  state.confetti = [];
  state.crowdExcite = 0;
  audio.unlock();
  audio.whistle(1);
  announce('Kick off! Harbor Gulls against Ember Foxes.');
}

function stepWorld(dt, input) {
  if (state.screen === SCREEN_GOAL) {
    state.goalBanner -= dt;
    state.crowdExcite = Math.max(0, state.crowdExcite - dt * 0.4);
    for (const piece of state.confetti) {
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.rotation += dt * 3;
    }
    if (state.goalBanner <= 0) {
      // The team that conceded kicks off.
      resetKickoff(state, state.goalScorer === 0 ? 1 : 0);
      state.screen = SCREEN_PLAY;
      announce('Play resumes.');
    }
    return;
  }
  if (state.screen !== SCREEN_PLAY) return;

  state.timeLeft -= dt;
  if (state.timeLeft <= 0) {
    endMatch();
    return;
  }

  // Human input drives the controlled player.
  const controlled = state.players[state.controlled];
  const direction = input.direction();
  if (controlled) {
    movePlayer(controlled, direction.x, direction.y, input.sprinting(), dt);
    state.aim = input.aim();
    state.charging = input.charging();
    state.charge = input.charge();
    const power = input.takeShot();
    if (power >= 0 && state.ball.owner === controlled) {
      const speed = BALL.shotBase + BALL.shotExtra * power;
      const rise = BALL.shotRiseBase + BALL.shotRiseExtra * power;
      kickBall(state, controlled, state.aim.x, state.aim.y, speed, rise);
      audio.kick(power);
    }
  }
  const actions = input.takeActions(ACTION_PASS);
  if (actions & ACTION_PASS && state.ball.owner === controlled) {
    passBall(state, controlled, state.aim.x, state.aim.y);
    audio.pass();
  }

  let events = stepAi(state, state.controlled, dt);
  for (const player of state.players) {
    if (player.tackleImmune > 0) player.tackleImmune -= dt;
  }
  if (state.ball.owner) events |= tryTackle(state, state.ball.owner, dt);
  events |= stepBall(state, dt);
  if (events & EVENT_GOAL_HOME) onGoal(0);
  else if (events & EVENT_GOAL_AWAY) onGoal(1);
  if (events & EVENT_POST) audio.post();
  if (events & EVENT_TACKLE) audio.tackle();
  void EVENT_KICK;
  pickControlled();
}

function draw(now) {
  ctx.clearRect(0, 0, 1280, 720);
  drawPitch(ctx, state, now / 1000);
  drawPlayers(ctx, state, now / 1000);
  drawBall(ctx, state);
  drawConfetti(ctx, state);
  drawScoreboard(ctx, state);
  if (state.screen === SCREEN_PLAY || state.screen === SCREEN_GOAL) drawHints(ctx, state);
  if (state.screen === SCREEN_GOAL) drawGoalBanner(ctx, state);
  else if (state.screen === SCREEN_TITLE) drawTitle(ctx, state);
  else if (state.screen === SCREEN_FULLTIME) drawFullTime(ctx, state);
}

function runShot(name) {
  const screen = stageShot(name, state);
  void screen;
  let painted = 0;
  function paint() {
    draw(performance.now());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let paused = false;
  let accumulator = 0;
  let last = performance.now();

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      state.muted = !state.muted;
      audio.setMuted(state.muted);
      announce(state.muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && state.screen !== SCREEN_TITLE) {
      startMatch();
      paused = false;
      return;
    }
    if (actions & ACTION_PAUSE && state.screen === SCREEN_PLAY) {
      paused = !paused;
      announce(paused ? 'Paused.' : 'Playing.');
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (state.screen === SCREEN_TITLE) startMatch();
      else if (state.screen === SCREEN_FULLTIME) startMatch();
      else if (paused) {
        paused = false;
        announce('Playing.');
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (!paused && (state.screen === SCREEN_PLAY || state.screen === SCREEN_GOAL)) {
      while (accumulator >= STEP && (state.screen === SCREEN_PLAY || state.screen === SCREEN_GOAL)) {
        stepWorld(STEP, input);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    // Space pauses while playing (handled as a pass only when the ball is owned).
    draw(now);
    if (paused && state.screen === SCREEN_PLAY) drawPaused(ctx);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.screen === SCREEN_PLAY) {
      paused = true;
      announce('Paused.');
    }
  });

  window.__game = {
    state,
    screen: () => state.screen,
    paused: () => paused,
    pause: () => { paused = true; },
    resume: () => { paused = false; },
  };
  window.__shotReady = false;
  announce('Harbor Cup. Harbor Gulls against Ember Foxes. Press Enter or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) {
  window.__game = { state, screen: () => state.screen };
  runShot(shot);
} else {
  runGame();
}

export { PITCH };
