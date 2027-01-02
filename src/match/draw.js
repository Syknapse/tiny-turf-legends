/* Draws the match. */
import { bonusText, scoreText } from '../scoring.js';
import {
  FW,
  FH,
  GD,
  PR,
  BR,
  GW,
  CORNER,
  ML,
  MR,
  BOXW,
  BOXD,
  MAXV,
  PULL,
  GUIDE,
  powMult,
  CORNERS,
  predict,
} from '../physics.js';
import { txtOn } from '../util.js';
import { cs } from '../settings.js';
import { ctx, DPR, LAY, view, shotFromDrag } from './camera.js';
import { M, PULLPX, MIN_FRAC } from './state.js';

const BG = '#13283d';
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function circ(x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}
function drawGoal(dir, color) {
  ctx.fillStyle = '#fff';
  ctx.fillRect(ML - 6, dir < 0 ? -GD - 6 : FH, GW + 12, GD + 6);
  ctx.fillStyle = color;
  ctx.fillRect(ML - 2, dir < 0 ? -GD - 2 : FH, GW + 4, GD + 2);
  // a light team needs a dark net
  ctx.strokeStyle = txtOn(color) === '#fff' ? 'rgba(255,255,255,.55)' : 'rgba(28,39,51,.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const y1 = dir < 0 ? -GD : FH,
    y2 = dir < 0 ? 0 : FH + GD;
  for (let x = ML + 6; x < MR; x += 7) {
    ctx.moveTo(x, y1);
    ctx.lineTo(x, y2);
  }
  for (let y = y1 + 5; y < y2; y += 6) {
    ctx.moveTo(ML, y);
    ctx.lineTo(MR, y);
  }
  ctx.stroke();
}
function drawPiece(o, color, label, ring) {
  const x = o.x,
    y = o.y,
    r = o.r;
  ctx.fillStyle = 'rgba(0,0,0,.3)';
  circ(x, y + 3, r);
  ctx.fill();
  ctx.fillStyle = '#fff';
  circ(x, y, r);
  ctx.fill();
  ctx.fillStyle = color;
  circ(x, y, r - 2.4);
  ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.5, 1, x, y, r);
  g.addColorStop(0, 'rgba(255,255,255,.45)');
  g.addColorStop(0.6, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  circ(x, y, r - 2.4);
  ctx.fill();
  ctx.fillStyle = txtOn(color);
  ctx.font = `900 ${String(label).length > 1 ? 13 : 15}px system-ui,sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y + 1);
  if (ring) {
    ctx.save();
    ctx.strokeStyle = `rgba(255,255,255,${0.45 + 0.4 * Math.sin(M.t * 5)})`;
    ctx.lineWidth = 3;
    circ(x, y, r + 5);
    ctx.stroke();
    ctx.restore();
  }
}
function drawPath(pts, color, w) {
  if (pts.length < 2) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.setLineDash([7, 6]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts) ctx.lineTo(p[0], p[1]);
  ctx.stroke();
  ctx.restore();
}
// skill matches: "GOAL!  +3 (4)", the bonus in small and the total in a badge; no bonus, no small number
function drawPoints(b, W, y, grow, color, ink) {
  const total = scoreText(b.pts),
    bonus = bonusText(b.pts),
    badge = 56,
    bw = bonus ? 44 : 0,
    gap = 10;
  const size = fitFont(b.text, 900, 42, W - 76 - badge - bw - gap * 2);
  ctx.font = `900 ${size}px system-ui,sans-serif`;
  const tw = ctx.measureText(b.text).width;
  ctx.save();
  ctx.translate(W / 2, y);
  ctx.scale(grow, grow);
  let x = -(tw + bw + badge + gap * (bonus ? 2 : 1)) / 2;
  ctx.textAlign = 'left';
  ctx.fillText(b.text, x, 0);
  x += tw + gap;
  if (bonus) {
    ctx.textAlign = 'center';
    ctx.font = '900 24px system-ui,sans-serif';
    ctx.fillText(bonus, x + bw / 2, 0);
    x += bw + gap;
  }
  ctx.fillStyle = ink;
  circ(x + badge / 2, 0, badge / 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.font = '900 36px system-ui,sans-serif';
  ctx.fillText(total, x + badge / 2, 2);
  ctx.restore();
}
function fitFont(text, weight, max, width) {
  let f = max;
  ctx.font = `${weight} ${f}px system-ui,sans-serif`;
  while (f > 14 && ctx.measureText(text).width > width) {
    f -= 2;
    ctx.font = `${weight} ${f}px system-ui,sans-serif`;
  }
  return f;
}
export function draw() {
  if (!M) return;
  const w = M.rp ? M.rp.w : M.w,
    W = innerWidth,
    H = innerHeight;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (M.rp) {
    const a = M.t * 0.6,
      g = ctx.createLinearGradient(
        W / 2 + Math.cos(a) * W,
        H / 2 + Math.sin(a) * H,
        W / 2 - Math.cos(a) * W,
        H / 2 - Math.sin(a) * H,
      );
    g.addColorStop(0, '#4a1d6e');
    g.addColorStop(0.5, '#1a2a6c');
    g.addColorStop(1, '#6e1d4a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(245,197,66,.9)';
    ctx.lineWidth = 3;
    const c = 22,
      m = 10;
    for (const [x, y, dx, dy] of [
      [m, m, 1, 1],
      [W - m, m, -1, 1],
      [m, H - m, 1, -1],
      [W - m, H - m, -1, -1],
    ]) {
      ctx.beginPath();
      ctx.moveTo(x, y + dy * c);
      ctx.lineTo(x, y);
      ctx.lineTo(x + dx * c, y);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);
  }
  const { s, ox, oy } = view();
  ctx.setTransform(DPR * s, 0, 0, DPR * s, DPR * ox, DPR * oy);
  ctx.fillStyle = M.rp ? `rgba(245,197,66,${0.75 + 0.25 * Math.sin(M.t * 4)})` : '#fff';
  rr(M.rp ? -11 : -9, M.rp ? -11 : -9, FW + (M.rp ? 22 : 18), FH + (M.rp ? 22 : 18), M.rp ? 8 : 4);
  ctx.fill();
  if (M.rp) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(-5, -5, FW + 10, FH + 10);
  }
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 ? '#4cae4c' : '#45a445';
    ctx.fillRect(0, (i * FH) / 12, FW, FH / 12 + 0.5);
  }
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, FH / 2);
  ctx.lineTo(FW, FH / 2);
  ctx.stroke();
  circ(FW / 2, FH / 2, 40);
  ctx.stroke();
  ctx.strokeRect(FW / 2 - BOXW, 0, BOXW * 2, BOXD);
  ctx.strokeRect(FW / 2 - BOXW, FH - BOXD, BOXW * 2, BOXD);
  ctx.beginPath();
  ctx.arc(FW / 2, BOXD, 24, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(FW / 2, FH - BOXD, 24, 1.15 * Math.PI, 1.85 * Math.PI);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  for (const c of CORNERS) {
    ctx.beginPath();
    ctx.moveTo(c[0], c[1]);
    ctx.lineTo(c[0] + c[2] * CORNER, c[1]);
    ctx.lineTo(c[0], c[1] + c[3] * CORNER);
    ctx.closePath();
    ctx.fill();
  }
  drawGoal(-1, M.teams[1].color);
  drawGoal(1, M.teams[0].color);
  const d = M.drag;
  if (d) {
    const p = w.b[d.k],
      sh = shotFromDrag(d),
      ok = sh.frac >= MIN_FRAC;
    ctx.fillStyle = 'rgba(10,25,40,.2)';
    circ(p.x, p.y, PR + 12 + sh.power * 55);
    ctx.fill();
    const PULLF = PULLPX / s;
    if (sh.frac > 0) {
      const L = sh.frac * PULLF,
        bx = p.x - sh.dx * (PR + 4),
        by = p.y - sh.dy * (PR + 4);
      const col = !ok ? 'rgba(255,255,255,.55)' : sh.power < 0.5 ? '#ffe066' : sh.power < 0.85 ? '#ffa94d' : '#ff4d4d';
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(255,255,255,.35)';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx - sh.dx * PULLF, by - sh.dy * PULLF);
      ctx.stroke();
      ctx.strokeStyle = col;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx - sh.dx * L, by - sh.dy * L);
      ctx.stroke();
      ctx.restore();
    }
    const lv = M.levels[d.k] || 0;
    if (lv > 0 && ok) {
      if (d.dirty || !M.pred) {
        const g = GUIDE[lv];
        const v = sh.power * MAXV * powMult(M.plevels[d.k]);
        M.pred = predict(w, d.k, sh.dx * v, sh.dy * v, g[0], g[1]);
        d.dirty = false;
      }
      drawPath(M.pred.pp, 'rgba(255,255,255,.95)', 3);
      if (M.pred.bp.length) drawPath(M.pred.bp, 'rgba(255,235,80,.95)', 3);
    }
  }
  if (M.phase === 'bot' && M.botShot && cs('aiLine') && M.botT > 0.6 * M.think) {
    const b = M.botShot,
      p = w.b[b.k],
      sp = Math.hypot(b.vx, b.vy) / MAXV,
      dx = b.vx / (sp * MAXV || 1),
      dy = b.vy / (sp * MAXV || 1),
      k = Math.min(1, (M.botT - 0.6 * M.think) / (0.4 * M.think));
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,.5)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(p.x - dx * (PR + 4), p.y - dy * (PR + 4));
    ctx.lineTo(p.x - dx * (PR + 4 + sp * PULL * k), p.y - dy * (PR + 4 + sp * PULL * k));
    ctx.stroke();
    ctx.restore();
  }
  for (const o of w.b) {
    if (o.ball) continue;
    drawPiece(
      o,
      M.teams[o.team].color,
      M.teams[o.team].labels[o.i],
      M.phase === 'aim' && M.turn === 0 && o.team === 0 && !d,
    );
  }
  if (d) {
    const p = w.b[d.k];
    ctx.save();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    circ(p.x, p.y, PR + 4);
    ctx.stroke();
    ctx.restore();
  }
  const B = w.b[8];
  ctx.fillStyle = 'rgba(255,255,255,.18)';
  circ(B.x, B.y, BR + 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  circ(B.x + 1, B.y + 2.5, BR);
  ctx.fill();
  ctx.save();
  ctx.translate(B.x, B.y);
  ctx.rotate(B.ang || 0);
  ctx.fillStyle = '#fff';
  circ(0, 0, BR);
  ctx.fill();
  ctx.save();
  circ(0, 0, BR);
  ctx.clip();
  ctx.fillStyle = '#222';
  circ(0, 0, BR * 0.32);
  ctx.fill();
  for (let k = 0; k < 5; k++) {
    const a = k * 1.2566;
    circ(Math.cos(a) * BR * 0.85, Math.sin(a) * BR * 0.85, BR * 0.27);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.6;
  circ(0, 0, BR);
  ctx.stroke();
  ctx.restore();
  for (const f of M.fl) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.1);
    ctx.font = '900 13px system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(10,25,40,.8)';
    ctx.strokeText(f.text, f.x, f.y - f.t * 22);
    ctx.fillStyle = '#fff';
    ctx.fillText(f.text, f.x, f.y - f.t * 22);
    ctx.restore();
  }
  // HUD: split scoreboard in team colours
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const hw = Math.min(320, W - 110),
    hx = (W - hw) / 2,
    hy = 12,
    hh = 46,
    half = hw / 2;
  ctx.save();
  rr(hx, hy, hw, hh, 14);
  ctx.clip();
  ctx.fillStyle = M.teams[0].color;
  ctx.fillRect(hx, hy, half, hh);
  ctx.fillStyle = M.teams[1].color;
  ctx.fillRect(hx + half, hy, half, hh);
  ctx.fillStyle = 'rgba(0,0,0,.18)';
  ctx.fillRect(hx, hy + hh - 5, hw, 5);
  ctx.restore();
  ctx.fillStyle = '#0b1826';
  rr(W / 2 - 20, hy + 8, 40, 30, 9);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 12px system-ui,sans-serif';
  ctx.fillStyle = '#a9bccf';
  ctx.fillText('VS', W / 2, hy + 23);
  for (let t = 0; t < 2; t++) {
    const col = M.teams[t].color,
      tc = txtOn(col);
    ctx.fillStyle = tc;
    ctx.font = '800 12px system-ui,sans-serif';
    ctx.textAlign = t ? 'right' : 'left';
    ctx.fillText(M.teams[t].short, t ? hx + hw - 12 : hx + 12, hy + hh / 2);
    ctx.font = '900 26px system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(scoreText(M.score[t]), t ? W / 2 + 44 : W / 2 - 44, hy + hh / 2);
  }
  if (M.round && !M.rp) {
    ctx.font = '800 10px system-ui,sans-serif';
    ctx.fillStyle = '#a9bccf';
    ctx.textAlign = 'center';
    ctx.fillText(M.round, W / 2, hy + hh + 13);
  }
  const ty = LAY.oy + (FH + GD) * LAY.s + 16;
  let txt = '';
  if (M.rp) {
    const R = M.rp,
      RY = Math.min(H - 18, LAY.oy + (FH + GD) * LAY.s + 22);
    txt =
      R.ph === 'done' ? 'REPLAY FINISHED' : R.slow ? 'SLOW MOTION REPLAY' : `REPLAY · ${R.i + 1} / ${R.turns.length}`;
    ctx.save();
    ctx.font = '900 13px system-ui,sans-serif';
    const tw = ctx.measureText(txt).width + 44;
    ctx.fillStyle = 'rgba(11,24,38,.85)';
    rr(W / 2 - tw / 2, RY - 13, tw, 26, 13);
    ctx.fill();
    ctx.fillStyle = R.slow ? '#f5c542' : '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, W / 2 + 9, RY);
    if (Math.sin(M.t * 6) > -0.3) {
      ctx.fillStyle = '#ff3b3b';
      circ(W / 2 - tw / 2 + 16, RY, 5);
      ctx.fill();
    }
    ctx.restore();
    txt = '';
  } else if (M.phase === 'aim')
    txt =
      M.plays > 1
        ? `YOUR TURN · play ${M.plays - M.left + 1} of ${M.plays}`
        : cs('hints')
          ? 'YOUR TURN · pull back a player & release'
          : 'YOUR TURN';
  else if (M.phase === 'bot' && M.turn === 1)
    txt = `${M.teams[1].name} planning…${M.plays > 1 ? ` play ${M.plays - M.left + 1} of ${M.plays}` : ''}`;
  if (txt && ty < H - 4) {
    ctx.font = '800 12px system-ui,sans-serif';
    ctx.fillStyle = '#c9d6e3';
    ctx.textAlign = 'center';
    ctx.fillText(txt, W / 2, Math.min(ty, H - 12));
  }
  if (M.banner && M.banner.rep && M.banner.t > cs('banner') - 0.1) {
    const u = M.banner.t - cs('banner') + 0.1,
      k = Math.min(1, u / 0.3);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, u / 0.12, (cs('rpbanner') - u) / 0.25));
    const bw = (W - 40) * (0.85 + 0.15 * k),
      bx = (W - bw) / 2,
      g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    g.addColorStop(0, '#4a1d6e');
    g.addColorStop(0.5, '#1a2a6c');
    g.addColorStop(1, '#6e1d4a');
    ctx.fillStyle = g;
    rr(bx, H / 2 - 56, bw, 104, 20);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#f5c542';
    ctx.stroke();
    ctx.save();
    rr(bx, H / 2 - 56, bw, 104, 20);
    ctx.clip();
    const sx = bx - 80 + (((u * 1.4) % 1.4) / 1.4) * (bw + 160);
    const sg = ctx.createLinearGradient(sx - 50, 0, sx + 50, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.5, 'rgba(255,255,255,.28)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(sx - 50, H / 2 - 56, 100, 104);
    ctx.restore();
    const f = fitFont('INSTANT REPLAY', 900, 38, bw - 70);
    ctx.font = `900 ${Math.round(f * (1 + 0.04 * Math.sin(u * 9)))}px system-ui,sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f5c542';
    ctx.fillText('INSTANT REPLAY', W / 2 + 10, H / 2 - 8);
    const tw = ctx.measureText('INSTANT REPLAY').width;
    if (Math.sin(u * 8) > -0.3) {
      ctx.fillStyle = '#ff3b3b';
      circ(W / 2 + 10 - tw / 2 - 18, H / 2 - 8, 7);
      ctx.fill();
    }
    ctx.font = '800 14px system-ui,sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(M.banner.sub, W / 2, H / 2 + 28);
    ctx.restore();
  } else if (M.banner && M.banner.t > 0.55) {
    const b = M.banner,
      tt = b.t - 0.55,
      k = Math.min(1, tt / 0.25);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, tt / 0.15, b.rep ? 1 : (cs('banner') - 0.55 - tt) / 0.3));
    const bc = M.teams[b.team].color,
      tcol = txtOn(bc);
    ctx.fillStyle = bc;
    rr(20, H / 2 - 60, W - 40, b.feats && b.sub ? 138 : 112, 20);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = tcol;
    ctx.textAlign = 'center';
    if (b.pts) drawPoints(b, W, H / 2 - 16, 0.6 + 0.4 * k, bc, tcol);
    else {
      const f = fitFont(b.text, 900, 46, W - 70);
      ctx.font = `900 ${Math.round(f * (0.6 + 0.4 * k))}px system-ui,sans-serif`;
      ctx.fillText(b.text, W / 2, H / 2 - 16);
    }
    ctx.font = '800 16px system-ui,sans-serif';
    ctx.fillText(b.sub, W / 2, H / 2 + 28);
    if (b.feats) {
      ctx.font = `900 ${fitFont(b.feats, 900, 14, W - 64)}px system-ui,sans-serif`;
      ctx.fillText(b.feats, W / 2, H / 2 + (b.sub ? 54 : 28));
    }
    ctx.restore();
  }
}
