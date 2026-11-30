// All drawing: the dusk rooftop stage, the two fighters as posed vector
// figures, hit sparks and bolts, the HUD, and the title / result screens.

import { FLOOR_Y, MAX_HEALTH, MAX_METER, SPECIAL_COST, VIEW } from './config.js';
import { PHASE } from './match.js';
import { STATE } from './fighter.js';
import { makeRng } from './rng.js';

const FONT = '"Arial Black", Arial, sans-serif';

function makeSkyline(seed, baseY, minH, maxH, color) {
  const rng = makeRng(seed);
  const buildings = [];
  let x = -40;
  while (x < VIEW.width + 40) {
    const w = 46 + rng() * 90;
    const h = minH + rng() * (maxH - minH);
    const windows = [];
    const cols = Math.floor(w / 14);
    const rows = Math.floor(h / 18);
    for (let c = 0; c < cols; c += 1) {
      for (let r = 0; r < rows; r += 1) {
        if (rng() < 0.32) windows.push([6 + c * 14, 8 + r * 18]);
      }
    }
    buildings.push({ x, w, h, windows, antenna: rng() < 0.3 });
    x += w + 4 + rng() * 16;
  }
  return { buildings, baseY, color };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.far = makeSkyline(101, FLOOR_Y, 150, 330, '#3a2b55');
    this.near = makeSkyline(202, FLOOR_Y, 90, 230, '#241a3d');
    this.time = 0;
  }

  draw(match, screen, mode, menuIndex) {
    const ctx = this.ctx;
    this.time += 1 / 60;
    ctx.save();
    if (match && match.shake > 0.2) {
      const s = match.shake;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s * 0.6);
    }
    this.drawStage();
    if (match) {
      this.drawFighter(match.p2);
      this.drawFighter(match.p1);
      this.drawBolts(match);
      this.drawSparks(match);
    }
    ctx.restore();

    if (screen === 'title') this.drawTitle(menuIndex);
    else if (match) {
      this.drawHud(match, mode);
      this.drawAnnouncements(match);
      if (match.phase === PHASE.matchEnd) this.drawMatchEnd(match, mode);
    }
  }

  drawStage() {
    const ctx = this.ctx;
    const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    sky.addColorStop(0, '#1d1440');
    sky.addColorStop(0.45, '#5b2a63');
    sky.addColorStop(0.78, '#c24e5e');
    sky.addColorStop(1, '#e8875a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW.width, FLOOR_Y);

    // Low sun.
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(640, FLOOR_Y - 120, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,217,138,0.25)';
    ctx.beginPath();
    ctx.arc(640, FLOOR_Y - 120, 110, 0, Math.PI * 2);
    ctx.fill();

    this.drawSkyline(this.far, '#ffd98a');
    this.drawSkyline(this.near, '#ffe9b0');

    // Rooftop floor.
    const floor = ctx.createLinearGradient(0, FLOOR_Y, 0, VIEW.height);
    floor.addColorStop(0, '#4a3a5e');
    floor.addColorStop(0.12, '#372b4a');
    floor.addColorStop(1, '#171126');
    ctx.fillStyle = floor;
    ctx.fillRect(0, FLOOR_Y, VIEW.width, VIEW.height - FLOOR_Y);
    ctx.fillStyle = '#ff9d5c';
    ctx.fillRect(0, FLOOR_Y, VIEW.width, 3);
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 2;
    for (let x = 60; x < VIEW.width; x += 120) {
      ctx.beginPath();
      ctx.moveTo(x, FLOOR_Y + 4);
      ctx.lineTo(x - 30, VIEW.height);
      ctx.stroke();
    }
    // Neon sign on the near skyline.
    ctx.save();
    ctx.font = `700 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.shadowColor = '#ff4fd8';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#ffd7f4';
    ctx.fillText('NEON CLASH', 205, FLOOR_Y - 262);
    ctx.restore();
  }

  drawSkyline(layer, windowColor) {
    const ctx = this.ctx;
    ctx.fillStyle = layer.color;
    for (const b of layer.buildings) {
      ctx.fillRect(b.x, layer.baseY - b.h, b.w, b.h);
      if (b.antenna) ctx.fillRect(b.x + b.w / 2 - 1, layer.baseY - b.h - 18, 2, 18);
    }
    ctx.fillStyle = windowColor;
    for (const b of layer.buildings) {
      for (const [wx, wy] of b.windows) {
        ctx.globalAlpha = 0.5;
        ctx.fillRect(b.x + wx, layer.baseY - b.h + wy, 5, 7);
      }
    }
    ctx.globalAlpha = 1;
  }

  limb(x1, y1, x2, y2, x3, y3, width, color) {
    const ctx = this.ctx;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.stroke();
  }

  drawFighter(f) {
    const ctx = this.ctx;
    const c = f.def.colors;
    const flash = f.flash > 0;
    const main = flash ? '#f7f3ea' : c.main;
    const dark = flash ? '#b9b3a4' : c.dark;
    const skin = flash ? '#ffffff' : c.skin;
    const s = f.height / 170;
    const dir = f.facing;
    const ko = f.state === STATE.ko;

    // Shadow.
    const airH = Math.max(0, FLOOR_Y - f.y);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(f.x, FLOOR_Y + 10, f.width * (0.9 - Math.min(0.4, airH / 900)), 9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(dir * s, s);
    if (ko) {
      // Lying flat: rotate the whole figure onto the floor.
      ctx.translate(0, -8);
      ctx.rotate(-Math.PI / 2 + 0.12);
      ctx.translate(0, 6);
    }

    const bob = f.state === STATE.idle ? Math.sin(this.time * 4 + (f.def.id === 'vex' ? 0 : 2)) * 2.5 : 0;
    const lean = this.poseLean(f);
    const hipY = -88 + bob + (f.state === STATE.block || f.state === STATE.blockstun ? 8 : 0);
    const shoulderX = lean;
    const shoulderY = -140 + bob + (f.state === STATE.block || f.state === STATE.blockstun ? 10 : 0);
    const headX = shoulderX + 6;
    const headY = shoulderY - 18;

    const legs = this.poseLegs(f);
    const arms = this.poseArms(f, shoulderX, shoulderY);

    // Back leg + back arm first.
    this.limb(0, hipY, legs.backKnee[0], legs.backKnee[1], legs.backFoot[0], legs.backFoot[1], 13, dark);
    this.limb(shoulderX, shoulderY, arms.backElbow[0], arms.backElbow[1], arms.backHand[0], arms.backHand[1], 11, f.def.id === 'bruno' ? skin : dark);

    // Torso.
    const torsoW = f.def.id === 'bruno' ? 40 : 28;
    ctx.fillStyle = main;
    ctx.strokeStyle = 'rgba(10,6,20,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-torsoW / 2, hipY + 6);
    ctx.lineTo(torsoW / 2, hipY + 6);
    ctx.lineTo(shoulderX + torsoW / 2 + 3, shoulderY + 4);
    ctx.lineTo(shoulderX - torsoW / 2 - 3, shoulderY + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Belt stripe.
    ctx.fillStyle = c.accent;
    ctx.fillRect(-torsoW / 2, hipY - 2, torsoW, 6);

    // Head.
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(headX, headY, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (f.def.id === 'vex') {
      // Hood + scarf tail.
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.arc(headX - 2, headY - 2, 16, Math.PI * 0.7, Math.PI * 1.95);
      ctx.lineTo(headX - 12, headY + 14);
      ctx.lineTo(headX - 20, headY + 30 + Math.sin(this.time * 6) * 3);
      ctx.lineTo(headX - 8, headY + 16);
      ctx.closePath();
      ctx.fill();
    } else {
      // Mohawk.
      ctx.fillStyle = c.hair;
      ctx.beginPath();
      ctx.moveTo(headX - 4, headY - 12);
      ctx.lineTo(headX + 2, headY - 26);
      ctx.lineTo(headX + 8, headY - 12);
      ctx.lineTo(headX + 12, headY - 22);
      ctx.lineTo(headX + 13, headY - 8);
      ctx.closePath();
      ctx.fill();
    }
    // Eye.
    ctx.fillStyle = '#14101f';
    ctx.fillRect(headX + 6, headY - 2, 4, 3);

    // Front leg + front arm on top.
    this.limb(0, hipY, legs.frontKnee[0], legs.frontKnee[1], legs.frontFoot[0], legs.frontFoot[1], 14, dark);
    this.limb(shoulderX, shoulderY, arms.frontElbow[0], arms.frontElbow[1], arms.frontHand[0], arms.frontHand[1], 12, f.def.id === 'bruno' ? skin : dark);
    // Fists.
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(arms.frontHand[0], arms.frontHand[1], 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(arms.backHand[0], arms.backHand[1], 7, 0, Math.PI * 2);
    ctx.fill();

    // Motion streak on an extended strike.
    if (f.state === STATE.attack && f.move && (f.moveName === 'light' || f.moveName === 'heavy')) {
      const ext = this.attackExtension(f);
      if (ext > 0.55) {
        ctx.strokeStyle = c.accent;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 5;
        ctx.beginPath();
        if (f.moveName === 'light') {
          ctx.moveTo(arms.frontHand[0] - 34, arms.frontHand[1] + 6);
          ctx.lineTo(arms.frontHand[0] + 8, arms.frontHand[1]);
        } else {
          ctx.moveTo(legs.frontFoot[0] - 40, legs.frontFoot[1] + 8);
          ctx.lineTo(legs.frontFoot[0] + 10, legs.frontFoot[1]);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    ctx.restore();

    // Block shield shimmer.
    if (f.blocking && !ko) {
      ctx.save();
      ctx.strokeStyle = 'rgba(160,230,255,0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(f.x + dir * (f.width / 2 + 8), f.y - f.height * 0.55, 34, -1.1, 1.1, dir < 0);
      ctx.stroke();
      ctx.restore();
    }
  }

  poseLean(f) {
    if (f.state === STATE.attack && f.move) {
      const ext = this.attackExtension(f);
      if (f.moveName === 'heavy') return 10 * ext;
      if (f.moveName === 'special' && f.move.kind === 'rush') return 16;
      return 5 * ext;
    }
    if (f.state === STATE.hurt) return -9;
    if (f.state === STATE.block || f.state === STATE.blockstun) return -3;
    return 2;
  }

  attackExtension(f) {
    if (!f.move) return 0;
    const frame = f.stateTime * 60;
    const { startup, active, recovery } = f.move;
    if (frame < startup) return (frame / startup) * 0.35;
    if (frame < startup + active) return 0.35 + ((frame - startup) / active) * 0.65;
    const t = (frame - startup - active) / recovery;
    return Math.max(0, 1 - t);
  }

  poseLegs(f) {
    const hipY = -88;
    if (f.state === STATE.attack && f.moveName === 'heavy') {
      const ext = this.attackExtension(f);
      const footX = 18 + ext * (f.move.reach * 0.72);
      const footY = -70 - ext * 26;
      return {
        frontKnee: [footX * 0.55, -52],
        frontFoot: [footX, footY],
        backKnee: [-12, -46],
        backFoot: [-16, 0],
      };
    }
    if (f.airborne) {
      return {
        frontKnee: [20, -56],
        frontFoot: [30, -30],
        backKnee: [-14, -50],
        backFoot: [-24, -22],
      };
    }
    if (f.state === STATE.walk) {
      const swing = Math.sin(f.walkCycle) * 16;
      return {
        frontKnee: [12 + swing * 0.4, -46],
        frontFoot: [16 + swing, 0],
        backKnee: [-12 - swing * 0.4, -46],
        backFoot: [-16 - swing, 0],
      };
    }
    if (f.state === STATE.hurt) {
      return {
        frontKnee: [16, -44],
        frontFoot: [24, 0],
        backKnee: [-18, -40],
        backFoot: [-30, 0],
      };
    }
    return {
      frontKnee: [13, -46],
      frontFoot: [17, 0],
      backKnee: [-13, -46],
      backFoot: [-17, 0],
    };
  }

  poseArms(f, shoulderX, shoulderY) {
    const guardFront = [shoulderX + 26, shoulderY + 26];
    const guardBack = [shoulderX + 12, shoulderY + 34];
    if (f.state === STATE.attack && f.move) {
      const ext = this.attackExtension(f);
      if (f.moveName === 'light') {
        const handX = shoulderX + 20 + ext * (f.move.reach * 0.66);
        return {
          frontElbow: [(shoulderX + handX) / 2, shoulderY + 8],
          frontHand: [handX, shoulderY + 6],
          backElbow: [shoulderX - 4, shoulderY + 24],
          backHand: guardBack,
        };
      }
      if (f.moveName === 'heavy') {
        return {
          frontElbow: [shoulderX - 14, shoulderY + 18],
          frontHand: [shoulderX - 24, shoulderY + 4],
          backElbow: [shoulderX - 8, shoulderY + 30],
          backHand: [shoulderX - 18, shoulderY + 40],
        };
      }
      if (f.moveName === 'special' && f.move.kind === 'bolt') {
        return {
          frontElbow: [shoulderX + 22, shoulderY + 14],
          frontHand: [shoulderX + 44, shoulderY + 10],
          backElbow: [shoulderX + 18, shoulderY + 26],
          backHand: [shoulderX + 40, shoulderY + 22],
        };
      }
      if (f.moveName === 'special') {
        return {
          frontElbow: [shoulderX + 24, shoulderY + 10],
          frontHand: [shoulderX + 30, shoulderY + 26],
          backElbow: [shoulderX - 10, shoulderY + 22],
          backHand: [shoulderX - 16, shoulderY + 38],
        };
      }
    }
    if (f.state === STATE.block || f.state === STATE.blockstun) {
      return {
        frontElbow: [shoulderX + 20, shoulderY + 30],
        frontHand: [shoulderX + 22, shoulderY + 2],
        backElbow: [shoulderX + 14, shoulderY + 34],
        backHand: [shoulderX + 16, shoulderY + 8],
      };
    }
    if (f.state === STATE.hurt) {
      return {
        frontElbow: [shoulderX - 8, shoulderY + 6],
        frontHand: [shoulderX - 22, shoulderY - 8],
        backElbow: [shoulderX - 14, shoulderY + 20],
        backHand: [shoulderX - 26, shoulderY + 30],
      };
    }
    if (f.state === STATE.win) {
      return {
        frontElbow: [shoulderX + 10, shoulderY - 18],
        frontHand: [shoulderX + 14, shoulderY - 44],
        backElbow: [shoulderX - 6, shoulderY + 24],
        backHand: guardBack,
      };
    }
    return {
      frontElbow: [shoulderX + 14, shoulderY + 22],
      frontHand: guardFront,
      backElbow: [shoulderX + 2, shoulderY + 28],
      backHand: guardBack,
    };
  }

  drawBolts(match) {
    const ctx = this.ctx;
    for (const b of match.bolts) {
      ctx.save();
      ctx.shadowColor = '#59d8ff';
      ctx.shadowBlur = 18;
      ctx.fillStyle = '#bdf2ff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2fb9e8';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,225,255,0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(b.x - Math.sign(b.vx) * 46, b.y);
      ctx.lineTo(b.x - Math.sign(b.vx) * 14, b.y);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawSparks(match) {
    const ctx = this.ctx;
    for (const s of match.sparks) {
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
    }
    ctx.globalAlpha = 1;
  }

  healthBar(x, y, w, fighter, mirrored) {
    const ctx = this.ctx;
    const frac = Math.max(0, fighter.health / MAX_HEALTH);
    const ghost = Math.max(0, fighter.displayHealth / MAX_HEALTH);
    const slant = 14;
    ctx.save();
    ctx.beginPath();
    if (!mirrored) {
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w - slant, y + 22);
      ctx.lineTo(x, y + 22);
    } else {
      ctx.moveTo(x + slant, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + 22);
      ctx.lineTo(x, y + 22);
    }
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = '#241a33';
    ctx.fillRect(x, y, w, 22);
    ctx.fillStyle = '#f5eeda';
    if (!mirrored) ctx.fillRect(x, y, w * ghost, 22);
    else ctx.fillRect(x + w * (1 - ghost), y, w * ghost, 22);
    const grad = ctx.createLinearGradient(x, y, x, y + 22);
    if (frac > 0.35) {
      grad.addColorStop(0, '#b6ff5e');
      grad.addColorStop(1, '#3fae2a');
    } else {
      grad.addColorStop(0, '#ffb35e');
      grad.addColorStop(1, '#e83a2a');
    }
    ctx.fillStyle = grad;
    if (!mirrored) ctx.fillRect(x, y, w * frac, 22);
    else ctx.fillRect(x + w * (1 - frac), y, w * frac, 22);
    ctx.restore();
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (!mirrored) {
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w - slant, y + 22);
      ctx.lineTo(x, y + 22);
    } else {
      ctx.moveTo(x + slant, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + 22);
      ctx.lineTo(x, y + 22);
    }
    ctx.closePath();
    ctx.stroke();
  }

  meterBar(x, y, w, fighter, mirrored) {
    const ctx = this.ctx;
    const frac = Math.min(1, fighter.meter / MAX_METER);
    const ready = fighter.meter >= SPECIAL_COST;
    ctx.fillStyle = '#1b1429';
    ctx.fillRect(x, y, w, 12);
    ctx.fillStyle = ready ? '#59d8ff' : '#3a6ea8';
    if (!mirrored) ctx.fillRect(x, y, w * frac, 12);
    else ctx.fillRect(x + w * (1 - frac), y, w * frac, 12);
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.strokeRect(x, y, w, 12);
    // Segment ticks.
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    for (let i = 1; i < 4; i += 1) ctx.fillRect(x + (w / 4) * i - 1, y, 2, 12);
    if (ready) {
      ctx.fillStyle = '#bdf2ff';
      ctx.font = `700 13px ${FONT}`;
      ctx.textAlign = mirrored ? 'right' : 'left';
      ctx.fillText('SPECIAL READY', mirrored ? x + w : x, y - 6);
    }
  }

  drawHud(match, mode) {
    const ctx = this.ctx;
    const [p1, p2] = [match.p1, match.p2];
    this.healthBar(36, 30, 470, p1, false);
    this.healthBar(VIEW.width - 36 - 470, 30, 470, p2, true);

    ctx.font = `700 20px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(`${p1.def.name}`, 40, 78);
    ctx.textAlign = 'right';
    ctx.fillText(`${p2.def.name}${mode === 'cpu' ? ' (CPU)' : ''}`, VIEW.width - 40, 78);
    ctx.font = `400 13px Arial, sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.textAlign = 'left';
    ctx.fillText(p1.def.title, 40, 96);
    ctx.textAlign = 'right';
    ctx.fillText(p2.def.title, VIEW.width - 40, 96);

    // Round pips.
    for (let i = 0; i < 2; i += 1) {
      ctx.beginPath();
      ctx.arc(50 + i * 26, 116, 8, 0, Math.PI * 2);
      ctx.fillStyle = match.wins[0] > i ? '#ffd94d' : 'rgba(255,255,255,0.25)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(VIEW.width - 50 - i * 26, 116, 8, 0, Math.PI * 2);
      ctx.fillStyle = match.wins[1] > i ? '#ffd94d' : 'rgba(255,255,255,0.25)';
      ctx.fill();
    }

    // Timer.
    ctx.save();
    ctx.translate(VIEW.width / 2, 58);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#171126';
    ctx.fillRect(-34, -34, 68, 68);
    ctx.strokeStyle = '#ff9d5c';
    ctx.lineWidth = 3;
    ctx.strokeRect(-34, -34, 68, 68);
    ctx.restore();
    ctx.fillStyle = match.clock <= 10 && match.phase === PHASE.fight ? '#ff5e4d' : '#ffffff';
    ctx.font = `700 34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.max(0, Math.ceil(match.clock))), VIEW.width / 2, 70);

    this.meterBar(36, VIEW.height - 34, 320, p1, false);
    this.meterBar(VIEW.width - 36 - 320, VIEW.height - 34, 320, p2, true);

    // Combo counters.
    ctx.font = `700 26px ${FONT}`;
    if (match.combo[0] >= 2) {
      ctx.fillStyle = '#ffd94d';
      ctx.textAlign = 'left';
      ctx.fillText(`${match.combo[0]} HITS!`, 60, 210);
    }
    if (match.combo[1] >= 2) {
      ctx.fillStyle = '#ffd94d';
      ctx.textAlign = 'right';
      ctx.fillText(`${match.combo[1]} HITS!`, VIEW.width - 60, 210);
    }
  }

  bigText(text, y, size, color, scaleIn) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(VIEW.width / 2, y);
    ctx.scale(scaleIn, scaleIn);
    ctx.font = `700 ${size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = size / 9;
    ctx.strokeStyle = 'rgba(10,6,20,0.9)';
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  drawAnnouncements(match) {
    if (match.phase === PHASE.intro) {
      const t = Math.min(1, match.phaseTime / 0.35);
      this.bigText(`ROUND ${match.round}`, 300, 64, '#ffffff', 0.6 + 0.4 * t);
      if (match.phaseTime > 1.0) this.bigText('FIGHT!', 380, 72, '#ffd94d', 1);
    } else if (match.phase === PHASE.roundEnd) {
      const t = Math.min(1, match.phaseTime / 0.3);
      if (match.byKo) this.bigText('K.O.!', 320, 110, '#ff5e4d', 0.5 + 0.5 * t);
      else this.bigText('TIME UP', 320, 80, '#ffffff', 0.6 + 0.4 * t);
      if (match.roundWinner >= 0 && match.phaseTime > 0.8) {
        const winner = match.roundWinner === 0 ? match.p1 : match.p2;
        this.bigText(`${winner.def.name} TAKES THE ROUND`, 400, 34, '#bdf2ff', 1);
      }
    }
  }

  drawTitle(menuIndex) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(10,6,24,0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = '#ff4fd8';
    ctx.shadowBlur = 26;
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 104px ${FONT}`;
    ctx.fillText('NEON CLASH', VIEW.width / 2, 196);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffd94d';
    ctx.font = `700 34px ${FONT}`;
    ctx.fillText('R O O F T O P   D U E L', VIEW.width / 2, 248);
    ctx.restore();

    const options = ['1P  vs  CPU', '2P  LOCAL'];
    ctx.textAlign = 'center';
    options.forEach((label, i) => {
      const y = 340 + i * 58;
      const selected = i === menuIndex;
      ctx.font = `700 32px ${FONT}`;
      ctx.fillStyle = selected ? '#59d8ff' : 'rgba(255,255,255,0.65)';
      ctx.fillText(`${selected ? '▶ ' : '  '}${label}`, VIEW.width / 2, y);
    });

    ctx.font = '400 19px Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText('P1  VEX — A/D move · W jump · S block · F light · G heavy · H special', VIEW.width / 2, 492);
    ctx.fillText('P2  BRUNO — ←/→ move · ↑ jump · ↓ block · , light · . heavy · / special', VIEW.width / 2, 522);
    ctx.fillStyle = '#ffd94d';
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText('First to 2 rounds wins.  Press Enter to fight.', VIEW.width / 2, 576);
  }

  drawMatchEnd(match, mode) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(10,6,24,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const winner = match.matchWinner === 0 ? match.p1 : match.p2;
    this.bigText(`${winner.def.name} WINS!`, 300, 84, '#ffd94d', 1);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText(`${winner.def.title} takes the rooftop`, VIEW.width / 2, 356);
    ctx.font = '400 20px Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('Enter — rematch        Esc — title screen', VIEW.width / 2, 420);
    if (mode === 'cpu' && match.matchWinner === 1) {
      ctx.fillText('The CPU keeps the roof. Run it back.', VIEW.width / 2, 456);
    }
  }
}
