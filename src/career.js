/* The career: cup draws, results, player and club records, awards, nemesis. */
import { resultText, scoreAfter } from './scoring.js';
import { cupTotals } from './skill-stats.js';
import { skillEvents, skillHeadline } from './skill-story.js';
import { ROUNDS, TEAMS, TM } from './clubs.js';
import { aimOf, powerOf, keepOf } from './skills.js';
import { rnd, ri, shuffle, ordinal, plural } from './util.js';
import { S, save } from './store.js';
import { cr } from './settings.js';

// cup awards; the last two are for skill careers, where the boot goes to the most points
export const AWARDS = {
  boot: { name: '👟 Golden Boot', how: 'most goals', unit: 'goal' },
  glove: { name: '🧤 Golden Glove', how: 'most saves', unit: 'save' },
  wall: { name: '🛡️ Iron Wall', how: 'most blocks', unit: 'block' },
  trick: { name: '🪄 Magic Wand', how: 'most tricks', unit: 'trick' },
  gem: { name: '🌟 Goal of the Cup', how: 'most valuable', unit: 'point' },
};
export const awardInfo = (k) =>
  k === 'boot' && S.skill ? { ...AWARDS.boot, how: 'most points', unit: 'point' } : AWARDS[k];
export const nameOf = (id) => (id === 'us' ? S.club.name : TM(id).name);
export function teamState(id) {
  S.teams[id] = S.teams[id] || {
    p: 0,
    w: 0,
    l: 0,
    gf: 0,
    ga: 0,
    cups: 0,
    finals: 0,
    elim: 0,
    sc: {},
    seen: 0,
    last: 0,
    aw: { boot: {}, glove: {}, wall: {} },
  };
  return S.teams[id];
}
// a knockout tie between two other clubs: the higher rated club usually goes through, but not always
export function tie(a, b) {
  const x = S ? cr('upset') : 1.6,
    A = Math.pow(TM(a).str + 0.6, x),
    B = Math.pow(TM(b).str + 0.6, x);
  let sw = 3,
    sl;
  if (S && S.skill) {
    sw = S.skill.target + rnd([0, 0, 0, 1, 1, 2]); // the winning goal often brings more points than needed
    sl = ri(0, S.skill.target - 1);
  } else sl = Math.random() < 0.5 ? ri(0, 2) : ri(0, 1);
  return Math.random() < A / (A + B) ? { w: a, l: b, sw, sl } : { w: b, l: a, sw, sl };
}
export function blockWinner(slots, start, len) {
  if (len === 1) return { w: slots[start], via: null };
  const L = blockWinner(slots, start, len / 2),
    R = blockWinner(slots, start + len / 2, len / 2),
    t = tie(L.w, R.w);
  return { w: t.w, via: { beat: t.l, sw: t.sw, sl: t.sl, round: Math.log2(len) - 1 } };
}
export function startCup() {
  const n = S.cups.length + 1,
    prev = S.cups[S.cups.length - 1],
    all = TEAMS.map((t) => t.id);
  let field,
    fresh = [],
    left = [];
  if (S.field && S.field.length === 31 && prev) {
    field = S.field.slice();
    const out = shuffle(all.filter((id) => !field.includes(id))).sort(
      (a, b) => ((S.teams[a] || {}).last || 0) - ((S.teams[b] || {}).last || 0),
    );
    const rr2 = String(cr('rot')).split('-').map(Number),
      k = ri(rr2[0], rr2[1]),
      keep = new Set([prev.champion, prev.runner, prev.elimBy, S.nem && S.nem.id]);
    left = shuffle(field.filter((id) => !keep.has(id))).slice(0, k);
    fresh = out.slice(0, k);
    field = field.filter((id) => !left.includes(id)).concat(fresh);
  } else field = shuffle(all).slice(0, 31);
  S.field = field;
  const slots = shuffle(['us', ...field]),
    u = slots.indexOf('us'),
    opps = [],
    via = [];
  for (let r = 0; r < 5; r++) {
    const W = blockWinner(slots, ((u >> r) ^ 1) << r, 1 << r);
    opps.push(W.w);
    via.push(W.via);
  }
  const debut = fresh.filter((id) => !(S.teams[id] && S.teams[id].seen));
  S.cups.push({
    no: n,
    opps,
    via,
    res: [],
    status: 'live',
    round: 0,
    fresh,
    debut,
    left,
    sims: [],
    champion: null,
    runner: null,
    elimBy: null,
    started: Date.now(),
  });
  for (const id of field) {
    const ts = teamState(id);
    ts.seen++;
    ts.last = n;
  }
  save();
}
export function curCup() {
  return S && S.cups[S.cups.length - 1];
}
export function oppSkill(id, round, cupNo) {
  const t = TM(id);
  return Math.max(
    0.03,
    Math.min(0.9, 0.08 + (t.str - 1) * 0.13 + round * cr('grow') + (cupNo - 1) * cr('cupGrow') + cr('diff')),
  );
}
function matchHeadline(m) {
  const club = S.club.name,
    opp = TM(m.opp).name,
    won = m.us > m.them,
    rn = ROUNDS[m.round];
  const cnt = {};
  for (const g of m.goals) if (g.t === 0 && !g.og) cnt[g.p] = (cnt[g.p] || 0) + 1;
  let hero = null,
    hc = 0;
  for (const p in cnt)
    if (cnt[p] > hc) {
      hc = cnt[p];
      hero = S.club.players[p];
    }
  const hn = hero ? hero.name : null;
  if (won) {
    if (m.round === 4)
      return hc >= 3
        ? `${hn} hat-trick wins the Cup for ${club}!`
        : hc >= 2
          ? `${hn} brace crowns ${club} champions!`
          : `CHAMPIONS! ${club} beat ${opp} ${resultText(m.us, m.them)} in the Final`;
    if (hc >= 3) return `${hn} hat-trick sinks ${opp}`;
    if (m.them === 0) return `${club} cruise past ${opp} ${m.us}–0`;
    if (m.them === 2) return hn ? `${hn} decides thriller against ${opp}` : `${club} edge ${opp} in a thriller`;
    return hc >= 2
      ? `${hn} double sends ${club} through to the ${ROUNDS[m.round + 1]}`
      : `${club} beat ${opp} to reach the ${ROUNDS[m.round + 1]}`;
  } else {
    const tc = {};
    for (const g of m.goals) if (g.t === 1 && !g.og) tc[g.p] = (tc[g.p] || 0) + 1;
    let th = null,
      thc = 0;
    for (const p in tc)
      if (tc[p] > thc) {
        thc = tc[p];
        th = TM(m.opp).pl[p][0];
      }
    if (m.round === 4)
      return thc >= 2 ? `${th} double denies ${club} in the Final` : `So close: ${club} lose the Final to ${opp}`;
    if (m.us === 0) return `${opp} crush ${club} in the ${rn}`;
    if (thc >= 2) return `${th} double knocks ${club} out in the ${rn}`;
    return `Heartbreak: ${opp} end ${club}'s run in the ${rn}`;
  }
}
export function ev(text, type) {
  const e = { cup: curCup().no, mid: S.matches.length, text, type, t: Date.now() };
  S.events.push(e);
  return e;
}
export function recordMatch(res) {
  const cup = curCup(),
    opp = cup.opps[cup.round],
    P = S.club.players;
  const m = {
    id: S.matches.length + 1,
    cup: cup.no,
    round: cup.round,
    opp,
    us: res.score[0],
    them: res.score[1],
    goals: res.goals,
    st: res.st,
    date: Date.now(),
  };
  m.headline = S.skill ? skillHeadline(S, m, TM(opp)) : matchHeadline(m);
  S.matches.push(m);
  m.goals.forEach((g, gi) => {
    if (g.rep) {
      const e = ev(`${P[g.p].name} vs ${TM(opp).name} (${resultText(...scoreAfter(m.goals, gi + 1))})`, 'rep');
      e.m = m.id;
      e.g = gi;
    }
  });
  const notes = [],
    before = P.map((p) => ({ g: p.goals, t: p.touches, s: p.saves }));
  P.forEach((p, i) => {
    const st = res.st[i];
    p.apps++;
    p.shots += res.shots[i] || 0;
    p.touches += res.touches[i] || 0;
    p.saves += st.sv;
    p.blocks += st.bl;
    p.onT += st.onT;
  });
  for (const g of m.goals) {
    if (g.t === 0 && !g.og) {
      P[g.p].goals++;
      if (g.long) P[g.p].longG++;
    }
    if (g.t === 1 && g.og) P[g.p].ogs++;
  }
  if (S.skill) for (const [text, type] of skillEvents(S, m, TM(opp))) ev(text, type);
  const cnt = {};
  for (const g of m.goals) if (g.t === 0 && !g.og) cnt[g.p] = (cnt[g.p] || 0) + 1;
  P.forEach((p, i) => {
    const b = before[i];
    if (!S.skill && b.g === 0 && p.goals > 0)
      ev(`⚽ ${p.name} (#${p.num}) scores a first ever goal for ${S.club.name}`, 'ms');
    for (const x of S.skill ? [] : [10, 25, 50, 75, 100])
      if (b.g < x && p.goals >= x) ev(`🎯 ${p.name} reaches ${x} career goals`, 'gold');
    if ((cnt[i] || 0) >= 3) {
      p.hats++;
      if (!S.skill) ev(`🎩 Hat-trick! ${p.name} scores ${cnt[i]} against ${TM(opp).name}`, 'gold');
    }
    for (const x of [10, 25, 50])
      if (b.s < x && p.saves >= x) ev(`🧤 ${p.name} makes a ${ordinal(x)} career save`, 'ms');
    let a = aimOf(b.g),
      c = aimOf(p.goals);
    if (c > a) {
      notes.push(
        `🎯 ${p.name} reached Aim ${c}! ${c >= 5 ? 'Full vision: the aim line now shows every bounce.' : 'The aim line gets longer.'}`,
      );
      ev(`🎯 ${p.name} reaches Aim ${c}`, 'ms');
    }
    a = powerOf(b.t);
    c = powerOf(p.touches);
    if (c > a) {
      notes.push(`💪 ${p.name} reached Power ${c}! Shots are a touch stronger.`);
      ev(`💪 ${p.name} reaches Power ${c}`, 'gold');
    }
    a = keepOf(b.s);
    c = keepOf(p.saves);
    if (c > a) {
      notes.push(`🧤 ${p.name} reached Keeping ${c}! A little extra reach inside the goal area.`);
      ev(`🧤 ${p.name} reaches Keeping ${c}`, 'gold');
    }
  });
  const ts = teamState(opp);
  ts.p++;
  ts.gf += m.them;
  ts.ga += m.us;
  for (const g of m.goals) if (g.t === 1 && !g.og) ts.sc[g.p] = (ts.sc[g.p] || 0) + 1;
  cup.res.push({ round: cup.round, opp, us: m.us, them: m.them, mid: m.id });
  let ended = false;
  if (m.us > m.them) {
    ts.l++;
    if (cup.round === 4) {
      cup.status = 'won';
      ended = true;
    } else cup.round++;
  } else {
    ts.w++;
    ts.elim++;
    cup.status = 'out';
    cup.elimBy = opp;
    ended = true;
  }
  if (ended) notes.push(...finishCup(cup));
  save();
  return { m, notes, ended };
}
function finishCup(cup) {
  const notes = [],
    P = S.club.players;
  if (cup.status === 'won') {
    const r = cup.res[4];
    cup.champion = 'us';
    cup.final = { w: 'us', l: cup.opps[4], sw: r.us, sl: r.them };
  } else {
    let cur = cup.elimBy;
    for (let r = cup.round + 1; r < 5; r++) {
      const t = tie(cur, cup.opps[r]);
      cup.sims.push({ round: r, a: cur, b: cup.opps[r], sa: t.w === cur ? t.sw : t.sl, sb: t.w === cur ? t.sl : t.sw });
      if (r === 4) cup.final = { w: t.w, l: t.l, sw: t.sw, sl: t.sl };
      cur = t.w;
    }
    if (cup.round === 4) {
      const r = cup.res[4];
      cup.final = { w: cup.opps[4], l: 'us', sw: r.them, sl: r.us };
    }
    cup.champion = cup.final.w;
    teamState(cup.champion).cups++;
  }
  cup.runner = cup.final.l;
  for (const id of [cup.final.w, cup.final.l]) if (id !== 'us') teamState(id).finals++;
  // our numbers in this cup
  const sum = { g: [0, 0, 0, 0], sv: [0, 0, 0, 0], bl: [0, 0, 0, 0] };
  let gf = 0,
    ga = 0;
  for (const r of cup.res) {
    const m = S.matches[r.mid - 1];
    gf += m.us;
    ga += m.them;
    for (const g of m.goals) if (g.t === 0 && !g.og) sum.g[g.p]++;
    if (m.st)
      m.st.forEach((s, i) => {
        sum.sv[i] += s.sv;
        sum.bl[i] += s.bl;
      });
  }
  const best = (a) => {
    let p = -1,
      n = 0;
    a.forEach((v, i) => {
      if (v > n) {
        n = v;
        p = i;
      }
    });
    return p < 0 ? null : { p, n };
  };
  const sk = S.skill && cupTotals(S, cup);
  cup.top = best(sk ? sk.pts : sum.g);
  cup.topSv = best(sum.sv);
  cup.topBl = best(sum.bl);
  cup.gf = gf;
  cup.ga = ga;
  // cup-wide awards: our best against the best of the other 31 clubs (their numbers are simulated)
  const deep = [cup.final.w, cup.final.l, cup.opps[3], cup.opps[2], cup.opps[4]].filter((id) => id && id !== 'us');
  const fwd = () => {
      const r = Math.random();
      return r < 0.1 ? 0 : r < 0.3 ? 1 : r < 0.6 ? 2 : 3;
    },
    back = () => {
      const r = Math.random();
      return r < 0.55 ? 0 : r < 0.75 ? 1 : r < 0.9 ? 2 : 3;
    };
  const rival = {
    boot: {
      team: cup.champion !== 'us' ? cup.champion : rnd(deep),
      p: fwd(),
      n: cup.champion !== 'us' ? ri(4, 7) : ri(3, 5),
    },
    glove: { team: rnd(deep), p: back(), n: ri(4, 8) },
    wall: { team: rnd(deep), p: ri(0, 3), n: ri(3, 6) },
  };
  if (S.skill) {
    // longer matches bring bigger numbers, for the other clubs too
    const T = S.skill.target,
      scaled = (a, b) => Math.max(1, ri(Math.round(a * T), Math.round(b * T)));
    rival.boot.n = cup.champion !== 'us' ? scaled(1.8, 2.8) : scaled(1.4, 2.3);
    for (const k of ['glove', 'wall']) rival[k].n = Math.max(2, Math.round((rival[k].n * T) / 6));
    rival.trick = { team: rnd(deep), p: fwd(), n: scaled(0.6, 1.3) };
    rival.gem = { team: rnd(deep), p: fwd(), n: rnd([4, 4, 5, 5, 6, 7]) };
  }
  const ours = { boot: cup.top, glove: cup.topSv, wall: cup.topBl, ...(sk && { trick: best(sk.tricks), gem: sk.gem }) };
  cup.awards = {};
  for (const k of Object.keys(rival)) {
    const o = ours[k],
      rv = rival[k];
    if (o && o.n >= rv.n) {
      cup.awards[k] = { team: 'us', p: o.p, n: o.n };
      P[o.p].aw[k] = (P[o.p].aw[k] || 0) + 1;
      notes.push(`${AWARDS[k].name}: ${P[o.p].name} wins it for Cup ${cup.no}!`);
    } else {
      cup.awards[k] = rv;
      const t = teamState(rv.team);
      t.aw[k] = t.aw[k] || {};
      t.aw[k][rv.p] = (t.aw[k][rv.p] || 0) + 1;
    }
  }
  cup.ended = Date.now();
  updateNemesis();
  return notes;
}
/* nemesis: the club that has hurt you most, recently. Losses (= knockouts) count 3, wins over them -1, older cups fade.
   It only changes hands when another club clearly overtakes, so it stays meaningful. */
function rivalScore(id) {
  const n = S.cups.length;
  let s = 0;
  for (const m of S.matches) if (m.opp === id) s += (m.us < m.them ? 3 : -1) * Math.pow(0.93, n - m.cup);
  return s;
}
function updateNemesis() {
  const sc = Object.keys(S.teams)
      .map((id) => ({ id, s: rivalScore(id) }))
      .sort((a, b) => b.s - a.s),
    top = sc[0];
  const cur = S.nem && sc.find((x) => x.id === S.nem.id);
  if (cur && cur.s < 2) {
    ev(`😌 ${TM(cur.id).name} are no longer your nemesis`, 'ms');
    S.nem = null;
  }
  if (top && top.s >= cr('nemT') && (!S.nem || (top.id !== S.nem.id && top.s > (cur ? cur.s : 0) * 1.3))) {
    const k = S.teams[top.id].elim;
    S.nem = { id: top.id, since: S.cups.length };
    ev(`😈 ${TM(top.id).name} become your nemesis: they have knocked you out ${plural(k, 'time')}`, 'gold');
  }
  S.rivals = sc
    .filter((x) => x.s >= cr('nemT') * 0.54 && (!S.nem || x.id !== S.nem.id))
    .slice(0, 2)
    .map((x) => x.id);
}
export const isNem = (id) => S.nem && S.nem.id === id,
  isRival = (id) => (S.rivals || []).includes(id);
