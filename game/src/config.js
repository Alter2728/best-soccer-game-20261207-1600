// Tunables for Harbor Cup, a 5-a-side top-down soccer game: pitch size, teams, match
// length, speeds, stamina and the shot/pass feel. Nothing here is a network address.
export const VIEW = { width: 1280, height: 720 };
export const PITCH = { x: 64, y: 64, width: 1152, height: 600 };
export const GOAL = { halfWidth: 62, depth: 26, postRadius: 5 };
export const MATCH_SECONDS = 180;
export const STEP = 1 / 60;
export const BALL_RADIUS = 9;
export const PLAYER_RADIUS = 15;export const TEAMS = [
  { name: 'HARBOR GULLS', short: 'GUL', colour: '#14b8a6', dark: '#0f766e', trim: '#f8fafc' },
  { name: 'EMBER FOXES', short: 'FOX', colour: '#f97316', dark: '#c2410c', trim: '#fff7ed' },
];
export const PLAYER = {
  walkSpeed: 235,
  sprintSpeed: 330,
  accel: 1900,
  friction: 6.5,
  staminaMax: 100,
  staminaDrain: 34,
  staminaRegen: 22,
  tackleRange: 16,
  tackleHoldSeconds: 0.7,
  tackleImmuneSeconds: 0.6,
  pickupRadius: 20,
};
export const BALL = {
  friction: 0.9,
  stopSpeed: 14,
  passSpeed: 520,
  shotBase: 560,
  shotExtra: 620,
  shotRiseBase: 70,
  shotRiseExtra: 150,
  gravity: 520,
  dribbleGap: 17,
};
export const AI = {
  pressRadius: 300,
  shootRange: 280,
  shootCooldownSeconds: 2.5,
  passCooldownSeconds: 3.5,
  supportSpread: 150,
};
export const GOAL_BANNER_SECONDS = 2.6;
export const CROWD_DOTS = 420;
