// Neon Clash: Rooftop Duel — shared constants and move data.
// Every number the fight runs on lives here so the two fighters' kits can be
// compared at a glance: Vex is quick with short reach, Bruno is slow and long.

export const VIEW = { width: 1280, height: 720 };
export const FLOOR_Y = 612;
export const STAGE = { left: 70, right: 1210 };
export const STEP = 1 / 60;
export const ROUND_SECONDS = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HEALTH = 100;
export const MAX_METER = 100;
export const SPECIAL_COST = 40;
export const GRAVITY = 2600;
export const JUMP_VELOCITY = 1180;

// Move table. Times are in 60fps frames: startup before the hit can land,
// active while it can, recovery before the fighter can act again. Reach is
// how far past the fighter's front edge the strike extends, in pixels.
export const MOVES = {
  vex: {
    light: { startup: 6, active: 4, recovery: 10, reach: 82, height: 118, damage: 5, push: 90, hitstop: 4, stun: 12 },
    heavy: { startup: 12, active: 5, recovery: 20, reach: 100, height: 128, damage: 10, push: 170, hitstop: 7, stun: 18 },
    special: { startup: 14, active: 1, recovery: 24, reach: 0, height: 0, damage: 9, push: 150, hitstop: 5, stun: 16, kind: 'bolt' },
  },
  bruno: {
    light: { startup: 8, active: 4, recovery: 13, reach: 92, height: 122, damage: 6, push: 110, hitstop: 4, stun: 13 },
    heavy: { startup: 16, active: 6, recovery: 26, reach: 124, height: 136, damage: 13, push: 230, hitstop: 8, stun: 21 },
    special: { startup: 10, active: 12, recovery: 22, reach: 70, height: 124, damage: 12, push: 260, hitstop: 7, stun: 20, kind: 'rush', dashSpeed: 780 },
  },
};

export const FIGHTERS = {
  vex: {
    id: 'vex',
    name: 'VEX',
    title: 'the Static Dancer',
    walkSpeed: 345,
    bodyWidth: 56,
    bodyHeight: 168,
    colors: { main: '#19c2d8', dark: '#0b5f73', accent: '#b8f4ff', skin: '#f2c9a0', hair: '#123a4a' },
    moves: MOVES.vex,
  },
  bruno: {
    id: 'bruno',
    name: 'BRUNO',
    title: 'the Rooftop Bull',
    walkSpeed: 282,
    bodyWidth: 76,
    bodyHeight: 178,
    colors: { main: '#f0762b', dark: '#8a3a10', accent: '#ffd9a8', skin: '#c98a5e', hair: '#2b1a12' },
    moves: MOVES.bruno,
  },
};

export const BOLT = { speed: 640, radius: 16, life: 1.4 };
export const CHIP_DAMAGE = 1;
export const BLOCK_STUN = 9;
