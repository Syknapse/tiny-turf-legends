/* The pitch, the pieces and how they move. Pure simulation: no drawing, no saved data.
   The live match, the aim line, the AI and the replays all use this same step(). */

const FW = 340,
  FH = 540,
  GD = 40,
  PR = 17,
  BR = 9,
  POSTR = 3;
export { FW, FH, GD, PR, BR };
export let GW = 112,
  CORNER = 26;
export let ML = FW / 2 - GW / 2,
  MR = FW / 2 + GW / 2;
export const BOXW = 80,
  BOXD = 62;
let E_WALL = 0.55,
  E_BODY = 0.72,
  MAXV = 900,
  E_BALLW = 0.62,
  FRIC = 1,
  BMASS = 0.75;
export { MAXV, FRIC, E_WALL, E_BALLW };
export const PULL = 125,
  DT = 1 / 240;
let POSTS = [
  [ML, 0],
  [MR, 0],
  [ML, FH],
  [MR, FH],
];
// physics rules: applied at the start of every match (and for saved replays, from that career's rules)
export function applyPhys(r) {
  r = r || {};
  const g = (k, d) => (r[k] === undefined ? d : r[k]);
  MAXV = g('maxv', 900);
  FRIC = g('fric', 1);
  const wb = g('bwall', 1);
  E_WALL = Math.min(0.9, 0.55 * wb);
  E_BALLW = Math.min(0.92, 0.62 * wb);
  E_BODY = g('body', 0.72);
  BMASS = g('bmass', 0.75);
  CORNER = g('corners', 26);
  GW = g('gw', 112);
  ML = FW / 2 - GW / 2;
  MR = FW / 2 + GW / 2;
  POSTS = [
    [ML, 0],
    [MR, 0],
    [ML, FH],
    [MR, FH],
  ];
}
export const FORMS = [
  // starting spots for the bottom team (x,y as fractions); index 0 is the deepest. No shape allows a
  // direct goal from the kick-off (there is a test for it).
  [
    [0.5, 0.935],
    [0.25, 0.8],
    [0.75, 0.8],
    [0.5, 0.64],
  ],
  [
    [0.5, 0.935],
    [0.5, 0.79],
    [0.28, 0.665],
    [0.72, 0.665],
  ],
  [
    [0.5, 0.935],
    [0.2, 0.78],
    [0.5, 0.75],
    [0.8, 0.78],
  ],
  [
    [0.43, 0.925],
    [0.57, 0.925],
    [0.27, 0.72],
    [0.73, 0.72],
  ],
  [
    [0.5, 0.935],
    [0.3, 0.83],
    [0.6, 0.78],
    [0.4, 0.66],
  ],
  [
    [0.5, 0.935],
    [0.22, 0.845],
    [0.78, 0.845],
    [0.5, 0.72],
  ],
];
// saves for Keeping 0..3
export const REACH = [0, 1.5, 2.5, 3.5];
// keeping: extra reach (px) for ball contact inside own goal area
export const GUIDE = [
  [0, 0],
  [60, 0],
  [120, 0],
  [220, 0],
  [320, 170],
  [900, 2000],
];
export const powMult = (l) => 1 + 0.04 * (l || 0);
export function inBox(x, y, team) {
  return Math.abs(x - FW / 2) <= BOXW && (team === 0 ? y >= FH - BOXD : y <= BOXD);
}

export function makeWorld() {
  const b = [];
  for (let t = 0; t < 2; t++)
    for (let i = 0; i < 4; i++) b.push({ x: 0, y: 0, vx: 0, vy: 0, r: PR, m: 1, team: t, i, ball: false, reach: 0 });
  b.push({ x: 0, y: 0, vx: 0, vy: 0, r: BR, m: BMASS, team: -1, i: -1, ball: true });
  return { b, goal: 0, touches: [], turnNo: 0, real: true, hit: 0 };
}
export function resetPositions(w, fm) {
  fm = fm || { f: 0, mx: false };
  for (const o of w.b) {
    o.vx = o.vy = 0;
    if (o.ball) {
      o.x = FW / 2;
      o.y = FH / 2;
      continue;
    }
    const F = FORMS[fm.f][o.i],
      fx = fm.mx ? 1 - F[0] : F[0];
    o.x = fx * FW;
    o.y = (o.team === 0 ? F[1] : 1 - F[1]) * FH;
  }
  w.goal = 0;
  w.touches = [];
  w.shooter = null;
}
function rb(o, v) {
  return o.ball ? Math.max(v * E_BALLW, Math.min(v, 70)) : v * E_WALL;
}
export const CORNERS = [
  [0, 0, 1, 1],
  [FW, 0, -1, 1],
  [0, FH, 1, -1],
  [FW, FH, -1, -1],
];
export function cloneWorld(w) {
  return { b: w.b.map((o) => ({ ...o })), goal: 0, touches: w.touches.slice(), turnNo: w.turnNo, real: false, hit: 0 };
}
// Skill matches keep a log of each turn: what the ball touched, and the shooter's wall bounces.
// It only watches: the movement is the same with or without it.
export function startLog(w, k) {
  w.log = [];
  w.logK = k;
  w.gap = Math.hypot(w.b[k].x - w.b[8].x, w.b[k].y - w.b[8].y); // from the shooter to the ball
}
function note(w, k, hit, speed) {
  const ball = k === 8;
  if (!w.log || (!ball && (k !== w.logK || hit === 'post')) || speed < 30) return;
  const last = w.log[w.log.length - 1];
  if (last && last.ball === ball && last.hit === hit && hit >= 0) return;
  w.log.push({ ball, hit, x: w.b[k].x, y: w.b[k].y });
}
// the ball going between two players through a gap of up to two ball widths
const GAP = BR * 4;
function noteGaps(w, x, y) {
  const b = w.b[8],
    near = [];
  for (let k = 0; k < 8; k++) if (Math.hypot(w.b[k].x - b.x, w.b[k].y - b.y) < PR + GAP) near.push(k);
  for (const i of near)
    for (const j of near) {
      if (j <= i) continue;
      const p = w.b[i],
        dx = w.b[j].x - p.x,
        dy = w.b[j].y - p.y,
        len = Math.hypot(dx, dy);
      if (len - PR * 2 > GAP) continue;
      const side = (bx, by) => dx * (by - p.y) - dy * (bx - p.x) > 0,
        along = ((b.x - p.x) * dx + (b.y - p.y) * dy) / (len * len);
      if (along > 0 && along < 1 && side(x, y) !== side(b.x, b.y))
        w.log.push({ ball: true, hit: 'gap', pair: [i, j], x: b.x, y: b.y });
    }
}
export function moving(w) {
  for (const o of w.b) if (o.vx || o.vy) return true;
  return false;
}
export function step(w, dt) {
  const B = w.b,
    n = B.length,
    bx0 = B[8].x,
    by0 = B[8].y;
  for (let k = 0; k < n; k++) {
    const o = B[k];
    if (o.vx || o.vy) {
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      const sp = Math.hypot(o.vx, o.vy);
      const ns = o.ball ? sp * (1 - 1.1 * FRIC * dt) - 95 * FRIC * dt : sp * (1 - 1.5 * FRIC * dt) - 140 * FRIC * dt;
      if (ns <= 4) {
        o.vx = 0;
        o.vy = 0;
      } else {
        const f = ns / sp;
        o.vx *= f;
        o.vy *= f;
      }
    }
  }
  for (let k = 0; k < n; k++) {
    const o = B[k],
      r = o.r;
    if (o.x < r) {
      o.x = r;
      if (o.vx < 0) {
        w.hit = Math.max(w.hit, -o.vx);
        note(w, k, 'wall', -o.vx);
        o.vx = rb(o, -o.vx);
      }
    } else if (o.x > FW - r) {
      o.x = FW - r;
      if (o.vx > 0) {
        w.hit = Math.max(w.hit, o.vx);
        note(w, k, 'wall', o.vx);
        o.vx = -rb(o, o.vx);
      }
    }
    const mouth = o.ball && o.x > ML && o.x < MR;
    if (mouth) {
      if (o.y < -2) {
        w.goal = 1;
        return;
      }
      if (o.y > FH + 2) {
        w.goal = 2;
        return;
      }
    } else {
      if (o.y < r) {
        o.y = r;
        if (o.vy < 0) {
          w.hit = Math.max(w.hit, -o.vy);
          note(w, k, 'wall', -o.vy);
          o.vy = rb(o, -o.vy);
        }
      } else if (o.y > FH - r) {
        o.y = FH - r;
        if (o.vy > 0) {
          w.hit = Math.max(w.hit, o.vy);
          note(w, k, 'wall', o.vy);
          o.vy = -rb(o, o.vy);
        }
      }
    }
    if (CORNER && (o.x < CORNER + r || o.x > FW - CORNER - r) && (o.y < CORNER + r || o.y > FH - CORNER - r)) {
      for (const c of CORNERS) {
        const nx = c[2] * 0.70710678,
          ny = c[3] * 0.70710678;
        const d = (o.x - c[0]) * nx + (o.y - c[1]) * ny - CORNER * 0.70710678;
        if (d < r) {
          o.x += nx * (r - d);
          o.y += ny * (r - d);
          const vn = o.vx * nx + o.vy * ny;
          if (vn < 0) {
            w.hit = Math.max(w.hit, -vn);
            note(w, k, 'wall', -vn);
            const out = rb(o, -vn);
            o.vx += (out - vn) * nx;
            o.vy += (out - vn) * ny;
          }
        }
      }
    }
    if (o.y < r + POSTR + 1 || o.y > FH - r - POSTR - 1) {
      for (const p of POSTS) {
        const dx = o.x - p[0],
          dy = o.y - p[1],
          d = Math.hypot(dx, dy),
          md = r + POSTR;
        if (d < md && d > 0) {
          const nx = dx / d,
            ny = dy / d;
          o.x = p[0] + nx * md;
          o.y = p[1] + ny * md;
          const vn = o.vx * nx + o.vy * ny;
          if (vn < 0) {
            w.hit = Math.max(w.hit, -vn);
            note(w, k, 'post', -vn);
            const out = rb(o, -vn);
            o.vx += (out - vn) * nx;
            o.vy += (out - vn) * ny;
          }
        }
      }
    }
  }
  for (let i = 0; i < n; i++) {
    const a = B[i];
    for (let j = i + 1; j < n; j++) {
      const c = B[j];
      let rr = a.r + c.r;
      if (c.ball && a.reach && inBox(a.x, a.y, a.team)) rr += a.reach;
      const dx = c.x - a.x,
        dy = c.y - a.y;
      if (dx > rr || dx < -rr || dy > rr || dy < -rr) continue;
      const d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr) continue;
      let d = Math.sqrt(d2),
        nx,
        ny;
      if (d < 1e-6) {
        nx = 1;
        ny = 0;
        d = 0;
      } else {
        nx = dx / d;
        ny = dy / d;
      }
      const bvx = c.vx,
        bvy = c.vy,
        bx = c.x,
        by = c.y;
      const ov = rr - d,
        ia = 1 / a.m,
        ic = 1 / c.m,
        s = ia + ic;
      a.x -= (nx * ov * ia) / s;
      a.y -= (ny * ov * ia) / s;
      c.x += (nx * ov * ic) / s;
      c.y += (ny * ov * ic) / s;
      const vn = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
      if (vn < 0) {
        const J = (-(1 + E_BODY) * vn) / s;
        a.vx -= J * ia * nx;
        a.vy -= J * ia * ny;
        c.vx += J * ic * nx;
        c.vy += J * ic * ny;
        w.hit = Math.max(w.hit, -vn);
      }
      if (c.ball) {
        note(w, 8, i, Infinity);
        const t = w.touches[w.touches.length - 1];
        if (!t || t.k !== i || t.turn !== w.turnNo)
          w.touches.push({ k: i, team: a.team, i: a.i, turn: w.turnNo, px: a.x, py: a.y, bx, by, bvx, bvy });
      }
    }
  }
  if (w.log && w.log.length) noteGaps(w, bx0, by0);
}
// aim guide: the shooter's path; once the shooter strikes the ball, the rest of the line follows the ball instead
export function predict(w, k, vx, vy, maxP, maxB) {
  const s = cloneWorld(w);
  s.b[k].vx = vx;
  s.b[k].vy = vy;
  const P = s.b[k],
    Bl = s.b[8],
    n0 = s.touches.length;
  const pp = [[P.x, P.y]],
    bp = [];
  let lp = 0,
    lb = 0,
    lx = P.x,
    ly = P.y,
    bx = Bl.x,
    by = Bl.y,
    bOn = false,
    hit = false,
    budget = maxB;
  for (let st = 0; st < 1600; st++) {
    step(s, DT);
    if (!hit && lp < maxP) {
      for (let q = n0; q < s.touches.length; q++)
        if (s.touches[q].k === k) {
          hit = true;
          break;
        }
      if (hit) {
        lp += Math.hypot(P.x - lx, P.y - ly);
        pp.push([P.x, P.y]);
        budget = Math.max(maxB, 0) + Math.max(0, maxP - lp);
        if (!bOn) {
          bOn = true;
          bx = s.touches[s.touches.length - 1].bx;
          by = s.touches[s.touches.length - 1].by;
          bp.push([bx, by]);
        }
      }
    }
    if (st % 3 === 0 || s.goal) {
      if (!hit && lp < maxP) {
        lp += Math.hypot(P.x - lx, P.y - ly);
        lx = P.x;
        ly = P.y;
        pp.push([P.x, P.y]);
      }
      if (budget > 0 && (Bl.vx || Bl.vy || s.goal)) {
        if (!bOn) {
          bOn = true;
          bp.push([bx, by]);
        }
        if (lb < budget) {
          lb += Math.hypot(Bl.x - bx, Bl.y - by);
          bx = Bl.x;
          by = Bl.y;
          bp.push([Bl.x, Bl.y]);
        }
      } else if (!bOn) {
        bx = Bl.x;
        by = Bl.y;
      }
    }
    if (s.goal || !moving(s) || ((hit || lp >= maxP) && (budget <= 0 || lb >= budget))) break;
  }
  return { pp, bp, goal: s.goal };
}
