// The match state: two 5-a-side teams, the ball, the clock, the score and the
// celebration. A fresh state is always built from a seed, so a staged screenshot
// and a real kickoff both start from the same deterministic place.
import { MATCH_SECONDS, PITCH, PLAYER, TEAMS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_FULLTIME = 'fulltime';

const ROLES = ['GK', 'DF', 'DF', 'MF', 'FW'];

/** Small seeded generator (mulberry32) so formations and crowd never change run to run. */
export function createRandom(seed) {
  let value = seed >>> 0;
  return function random() {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Formation anchors as fractions of the pitch, from each team's own goal outward. */
function formationSpots(team) {
  const spots = [
    [0.06, 0.5],
    [0.28, 0.22],
    [0.28, 0.78],
    [0.52, 0.5],
    [0.72, 0.5],
  ];
  return spots.map(([fx, fy]) => ({
    x: team === 0 ? PITCH.x + fx * PITCH.width : PITCH.x + (1 - fx) * PITCH.width,
    y: PITCH.y + fy * PITCH.height,
  }));
}

function makePlayer(team, index, random) {
  const spots = formationSpots(team);
  return {
    team,
    index,
    role: ROLES[index],
    number: index + 1,
    x: spots[index].x,
    y: spots[index].y,
    homeX: spots[index].x,
    homeY: spots[index].y,
    vx: 0,
    vy: 0,
    facing: team === 0 ? 0 : Math.PI,
    stamina: PLAYER.staminaMax,
    sprinting: false,
    tackleTime: 0,
    tackleImmune: 0,
    kickCooldown: 0,
    diveX: 0,
    diveY: 0,
    jitter: random(),
  };
}

export function createState(seed) {
  const random = createRandom(seed);
  const crowd = [];
  for (let i = 0; i < 420; i += 1) {
    // Dots in the stands around the pitch: left/right strips and the bottom strip.
    const side = i % 3;
    let x;
    let y;
    if (side === 0) {
      x = 6 + random() * (PITCH.x - 14);
      y = PITCH.y + random() * PITCH.height;
    } else if (side === 1) {
      x = PITCH.x + PITCH.width + 8 + random() * (PITCH.x - 14);
      y = PITCH.y + random() * PITCH.height;
    } else {
      x = PITCH.x + random() * PITCH.width;
      y = PITCH.y + PITCH.height + 8 + random() * 34;
    }
    crowd.push({ x, y, colour: ['#f8fafc', '#fde68a', '#fca5a5', '#93c5fd', '#86efac'][i % 5], phase: random() * Math.PI * 2 });
  }
  const state = {
    seed,
    random,
    screen: SCREEN_TITLE,
    timeLeft: MATCH_SECONDS,
    score: [0, 0],
    players: [],
    ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: -1 },
    controlled: 4,
    goalBanner: 0,
    goalScorer: -1,
    confetti: [],
    crowdExcite: 0,
    crowd,
    aim: { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 },
    charge: 0,
    charging: false,
    muted: false,
    message: '',
    events: 0,
  };
  for (let team = 0; team < 2; team += 1) {
    for (let index = 0; index < 5; index += 1) state.players.push(makePlayer(team, index, random));
  }
  resetKickoff(state, 0);
  return state;
}

/** Put both teams on their spots and the ball on the centre spot for a kickoff. */
export function resetKickoff(state, kickingTeam) {
  const spots0 = formationSpots(0);
  const spots1 = formationSpots(1);
  for (const player of state.players) {
    const spot = player.team === 0 ? spots0[player.index] : spots1[player.index];
    player.x = spot.x;
    player.y = spot.y;
    player.vx = 0;
    player.vy = 0;
    player.stamina = PLAYER.staminaMax;
    player.tackleTime = 0;
    player.kickCooldown = 0;
    player.diveX = 0;
    player.diveY = 0;
  }
  const centre = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
  state.ball.x = centre.x;
  state.ball.y = centre.y;
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.owner = state.players[kickingTeam === 0 ? 4 : 9];
  state.ball.lastTouch = state.ball.owner.index + state.ball.owner.team * 5;
  // The kicking forward stands on the centre spot to take the kickoff.
  state.ball.owner.x = centre.x - 24;
  state.ball.owner.y = centre.y;
  state.ball.owner.facing = kickingTeam === 0 ? 0 : Math.PI;
  state.controlled = kickingTeam === 0 ? 4 : 4;
  state.aim.x = centre.x + (kickingTeam === 0 ? 200 : -200);
  state.aim.y = centre.y;
}

export function teamName(team) {
  return TEAMS[team].name;
}

export function formatClock(seconds) {
  const left = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}
