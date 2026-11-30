// Match flow: rounds, the clock, hit resolution between the two fighters,
// Vex's bolt projectile, hit sparks, hitstop and screen shake. Pure logic —
// render.js draws whatever state this produces.

import { BOLT, CHIP_DAMAGE, FIGHTERS, MAX_METER, ROUND_SECONDS, ROUNDS_TO_WIN } from './config.js';
import { Fighter, STATE } from './fighter.js';

export const PHASE = {
  intro: 'intro',
  fight: 'fight',
  roundEnd: 'roundEnd',
  matchEnd: 'matchEnd',
};

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export class Match {
  constructor(rng) {
    this.rng = rng;
    this.p1 = new Fighter(FIGHTERS.vex, 430, 1);
    this.p2 = new Fighter(FIGHTERS.bruno, 850, -1);
    this.wins = [0, 0];
    this.round = 1;
    this.bolts = [];
    this.sparks = [];
    this.events = [];
    this.hitstop = 0;
    this.shake = 0;
    this.combo = [0, 0];
    this.comboTimer = [0, 0];
    this.startRound();
  }

  startRound() {
    this.p1.reset(430, 1);
    this.p2.reset(850, -1);
    this.bolts = [];
    this.sparks = [];
    this.clock = ROUND_SECONDS;
    this.phase = PHASE.intro;
    this.phaseTime = 0;
    this.roundWinner = -1;
    this.combo = [0, 0];
  }

  get matchWinner() {
    if (this.wins[0] >= ROUNDS_TO_WIN) return 0;
    if (this.wins[1] >= ROUNDS_TO_WIN) return 1;
    return -1;
  }

  spawnSparks(x, y, count, color, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = this.rng() * Math.PI * 2;
      const v = speed * (0.35 + this.rng() * 0.85);
      this.sparks.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 60,
        life: 0.22 + this.rng() * 0.25,
        maxLife: 0.45,
        color,
        size: 3 + this.rng() * 6,
      });
    }
  }

  resolveStrike(attacker, defender, attackerIndex) {
    const box = attacker.strikeBox();
    if (!box) return;
    if (!boxesOverlap(box, defender.bodyBox())) return;
    attacker.moveHitDone = true;
    const move = attacker.move;
    const result = defender.takeHit(move, attacker.x);
    const hitX = defender.x - defender.facing * defender.width * 0.4;
    const hitY = defender.y - defender.height * 0.62;
    if (result === 'blocked') {
      this.spawnSparks(hitX, hitY, 7, '#ffe9a8', 260);
      this.hitstop = Math.max(this.hitstop, 3 / 60);
      this.events.push({ type: 'block' });
      attacker.meter = Math.min(MAX_METER, attacker.meter + 3);
      defender.meter = Math.min(MAX_METER, defender.meter + 4);
    } else {
      this.spawnSparks(hitX, hitY, move.damage >= 10 ? 18 : 11, attacker.def.colors.accent, 420);
      this.hitstop = Math.max(this.hitstop, move.hitstop / 60);
      this.shake = Math.max(this.shake, move.damage >= 10 ? 9 : 4);
      this.events.push({ type: move.damage >= 10 ? 'heavyHit' : 'hit' });
      attacker.meter = Math.min(MAX_METER, attacker.meter + 7);
      defender.meter = Math.min(MAX_METER, defender.meter + 5);
      this.combo[attackerIndex] += 1;
      this.comboTimer[attackerIndex] = 1.1;
    }
    if (defender.health <= 0 && this.phase === PHASE.fight) {
      this.endRound(attackerIndex, true);
    }
  }

  endRound(winnerIndex, byKo) {
    this.phase = PHASE.roundEnd;
    this.phaseTime = 0;
    this.roundWinner = winnerIndex;
    this.byKo = byKo;
    if (winnerIndex >= 0) this.wins[winnerIndex] += 1;
    const loser = winnerIndex === 0 ? this.p2 : this.p1;
    const winner = winnerIndex === 0 ? this.p1 : this.p2;
    if (byKo) {
      loser.state = STATE.ko;
      loser.vx = (loser.x >= winner.x ? 1 : -1) * 240;
      loser.vy = -320;
      this.shake = 14;
      this.events.push({ type: 'ko' });
    } else {
      this.events.push({ type: 'timeup' });
    }
    if (winnerIndex >= 0) winner.state = STATE.win;
  }

  step(dt, input1, input2) {
    this.events = [];
    this.phaseTime += dt;

    // Sparks always drift, even during hitstop, so impacts read as frozen
    // fighters under flying debris.
    for (const s of this.sparks) {
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 900 * dt;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);
    this.shake = Math.max(0, this.shake - dt * 46);

    if (this.hitstop > 0) {
      this.hitstop -= dt;
      return;
    }

    if (this.phase === PHASE.intro) {
      if (this.phaseTime >= 1.5) {
        this.phase = PHASE.fight;
        this.phaseTime = 0;
        this.events.push({ type: 'fight' });
      }
      return;
    }

    if (this.phase === PHASE.roundEnd) {
      this.p1.applyPhysics(dt);
      this.p2.applyPhysics(dt);
      if (this.phaseTime >= 2.4) {
        if (this.matchWinner >= 0) {
          this.phase = PHASE.matchEnd;
          this.phaseTime = 0;
        } else {
          this.round += 1;
          this.startRound();
        }
      }
      return;
    }

    if (this.phase === PHASE.matchEnd) return;

    this.clock -= dt;
    this.p1.step(dt, input1, this.p2);
    this.p2.step(dt, input2, this.p1);

    // Keep the fighters from occupying the same spot.
    const minGap = (this.p1.width + this.p2.width) / 2 + 4;
    const gap = this.p2.x - this.p1.x;
    if (Math.abs(gap) < minGap && !this.p1.airborne && !this.p2.airborne) {
      const push = (minGap - Math.abs(gap)) / 2;
      const dir = gap >= 0 ? 1 : -1;
      this.p1.x -= dir * push;
      this.p2.x += dir * push;
    }

    this.resolveStrike(this.p1, this.p2, 0);
    if (this.phase === PHASE.fight) this.resolveStrike(this.p2, this.p1, 1);

    // Vex's Static Bolt.
    if (this.p1.wantsBolt) {
      this.p1.wantsBolt = false;
      this.bolts.push({ x: this.p1.x + this.p1.facing * 44, y: this.p1.y - 118, vx: this.p1.facing * BOLT.speed, life: BOLT.life, owner: 0 });
      this.events.push({ type: 'bolt' });
    }
    if (this.p2.wantsBolt) {
      this.p2.wantsBolt = false;
      this.bolts.push({ x: this.p2.x + this.p2.facing * 44, y: this.p2.y - 118, vx: this.p2.facing * BOLT.speed, life: BOLT.life, owner: 1 });
      this.events.push({ type: 'bolt' });
    }
    for (const bolt of this.bolts) {
      bolt.life -= dt;
      bolt.x += bolt.vx * dt;
      const target = bolt.owner === 0 ? this.p2 : this.p1;
      const owner = bolt.owner === 0 ? this.p1 : this.p2;
      const box = { x: bolt.x - BOLT.radius, y: bolt.y - BOLT.radius, w: BOLT.radius * 2, h: BOLT.radius * 2 };
      if (this.phase === PHASE.fight && boxesOverlap(box, target.bodyBox())) {
        bolt.life = 0;
        const move = owner.def.moves.special;
        const result = target.takeHit(move, bolt.x - bolt.vx * 0.01);
        this.spawnSparks(bolt.x, bolt.y, 14, '#9be8ff', 380);
        this.hitstop = Math.max(this.hitstop, move.hitstop / 60);
        this.events.push({ type: result === 'blocked' ? 'block' : 'hit' });
        if (target.health <= 0 && this.phase === PHASE.fight) this.endRound(bolt.owner, true);
      }
      if (bolt.x < 20 || bolt.x > 1260) bolt.life = 0;
    }
    this.bolts = this.bolts.filter((b) => b.life > 0);

    for (let i = 0; i < 2; i += 1) {
      if (this.comboTimer[i] > 0) {
        this.comboTimer[i] -= dt;
        if (this.comboTimer[i] <= 0) this.combo[i] = 0;
      }
    }

    if (this.phase === PHASE.fight && this.clock <= 0) {
      this.clock = 0;
      if (this.p1.health === this.p2.health) this.endRound(-1, false);
      else this.endRound(this.p1.health > this.p2.health ? 0 : 1, false);
    }
  }
}
