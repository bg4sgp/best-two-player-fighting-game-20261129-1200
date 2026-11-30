// One fighter: position, physics, and the state machine that turns inputs
// into walks, jumps, blocks and attacks. Hit resolution lives in match.js;
// this file only decides what the fighter is doing and where its strike is.

import { BLOCK_STUN, FLOOR_Y, GRAVITY, JUMP_VELOCITY, MAX_HEALTH, MAX_METER, SPECIAL_COST, STAGE } from './config.js';

export const STATE = {
  idle: 'idle',
  walk: 'walk',
  jump: 'jump',
  block: 'block',
  attack: 'attack',
  hurt: 'hurt',
  blockstun: 'blockstun',
  ko: 'ko',
  win: 'win',
};

export class Fighter {
  constructor(def, startX, facing) {
    this.def = def;
    this.reset(startX, facing);
  }

  reset(startX, facing) {
    this.x = startX;
    this.y = FLOOR_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.health = MAX_HEALTH;
    this.displayHealth = MAX_HEALTH;
    this.meter = 0;
    this.state = STATE.idle;
    this.stateTime = 0;
    this.move = null;
    this.moveName = null;
    this.moveHitDone = false;
    this.stunLeft = 0;
    this.flash = 0;
    this.walkCycle = 0;
    this.wantsBolt = false;
  }

  get width() {
    return this.def.bodyWidth;
  }

  get height() {
    return this.def.bodyHeight;
  }

  get airborne() {
    return this.y < FLOOR_Y - 1;
  }

  get busy() {
    return this.state === STATE.attack || this.state === STATE.hurt || this.state === STATE.blockstun || this.state === STATE.ko;
  }

  get blocking() {
    return this.state === STATE.block || this.state === STATE.blockstun;
  }

  /** The strike box of the current attack, or null when no hit can land. */
  strikeBox() {
    if (this.state !== STATE.attack || !this.move || this.moveHitDone) return null;
    const frame = this.stateTime * 60;
    if (frame < this.move.startup || frame >= this.move.startup + this.move.active) return null;
    const front = this.x + this.facing * (this.width / 2);
    const x = this.facing > 0 ? front : front - this.move.reach;
    return { x, y: this.y - this.move.height, w: this.move.reach, h: this.move.height - 24 };
  }

  bodyBox() {
    return { x: this.x - this.width / 2, y: this.y - this.height, w: this.width, h: this.height };
  }

  startAttack(name) {
    const move = this.def.moves[name];
    if (!move) return false;
    if (name === 'special') {
      if (this.meter < SPECIAL_COST) return false;
      this.meter -= SPECIAL_COST;
      if (move.kind === 'bolt') this.wantsBolt = true;
    }
    this.state = STATE.attack;
    this.stateTime = 0;
    this.move = move;
    this.moveName = name;
    this.moveHitDone = false;
    return true;
  }

  takeHit(move, fromX) {
    const away = this.x >= fromX ? 1 : -1;
    if (this.blocking && !this.airborne) {
      this.health = Math.max(0, this.health - 1);
      this.state = STATE.blockstun;
      this.stunLeft = BLOCK_STUN / 60;
      this.vx = away * move.push * 0.55;
      this.flash = 0.12;
      return 'blocked';
    }
    this.health = Math.max(0, this.health - move.damage);
    this.state = STATE.hurt;
    this.stunLeft = move.stun / 60;
    this.vx = away * move.push;
    if (this.airborne) this.vy = Math.min(this.vy, -160);
    this.flash = 0.18;
    this.move = null;
    this.moveName = null;
    return 'hit';
  }

  step(dt, input, opponent) {
    this.stateTime += dt;
    this.flash = Math.max(0, this.flash - dt);
    // The white "chip" ghost bar drains toward real health.
    if (this.displayHealth > this.health) {
      this.displayHealth = Math.max(this.health, this.displayHealth - dt * 26);
    } else {
      this.displayHealth = this.health;
    }

    if (this.state === STATE.ko || this.state === STATE.win) {
      this.applyPhysics(dt);
      return;
    }

    if (this.stunLeft > 0) {
      this.stunLeft -= dt;
      if (this.stunLeft <= 0 && (this.state === STATE.hurt || this.state === STATE.blockstun)) {
        this.state = STATE.idle;
        this.stateTime = 0;
      }
      this.applyPhysics(dt);
      return;
    }

    if (this.state === STATE.attack) {
      const total = (this.move.startup + this.move.active + this.move.recovery) / 60;
      if (this.move.kind === 'rush') {
        const frame = this.stateTime * 60;
        if (frame >= this.move.startup && frame < this.move.startup + this.move.active) {
          this.vx = this.facing * this.move.dashSpeed;
        } else {
          this.vx *= 0.8;
        }
      } else {
        this.vx *= 0.7;
      }
      if (this.stateTime >= total) {
        this.state = STATE.idle;
        this.stateTime = 0;
        this.move = null;
        this.moveName = null;
      }
      this.applyPhysics(dt);
      return;
    }

    // Free to act: face the opponent while grounded.
    if (!this.airborne && opponent) {
      this.facing = opponent.x >= this.x ? 1 : -1;
    }

    if (input.special && this.startAttack('special')) {
      this.applyPhysics(dt);
      return;
    }
    if (input.heavy && this.startAttack('heavy')) {
      this.applyPhysics(dt);
      return;
    }
    if (input.light && this.startAttack('light')) {
      this.applyPhysics(dt);
      return;
    }

    const holdingBack = (this.facing > 0 && input.left) || (this.facing < 0 && input.right);
    if ((input.block || holdingBack) && !this.airborne) {
      this.state = STATE.block;
      this.vx = 0;
      this.applyPhysics(dt);
      return;
    }

    if (input.jump && !this.airborne) {
      this.vy = -JUMP_VELOCITY;
      this.state = STATE.jump;
    }

    let dir = 0;
    if (input.left) dir -= 1;
    if (input.right) dir += 1;
    if (this.airborne) {
      this.vx = dir * this.def.walkSpeed * 0.82;
      this.state = STATE.jump;
    } else if (dir !== 0) {
      this.vx = dir * this.def.walkSpeed;
      this.state = STATE.walk;
      this.walkCycle += dt * 9;
    } else {
      this.vx = 0;
      this.state = STATE.idle;
    }
    this.applyPhysics(dt);
  }

  applyPhysics(dt) {
    this.flash = Math.max(0, this.flash - dt);
    this.x += this.vx * dt;
    if (this.y < FLOOR_Y || this.vy < 0) {
      this.vy += GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y >= FLOOR_Y) {
        this.y = FLOOR_Y;
        this.vy = 0;
        if (this.state === STATE.jump) {
          this.state = STATE.idle;
          this.stateTime = 0;
        }
      }
    }
    const half = this.width / 2;
    this.x = Math.min(STAGE.right - half, Math.max(STAGE.left + half, this.x));
  }
}
