'use strict';
// Rough Monte-Carlo combat simulator: stats, taunt, divine shield, poisonous/venomous, reborn, windfury. No card effects (deathrattles, auras...).
function mk(m) { const k = new Set(m.kw || []); return { atk: m.atk, hp: m.health, ds: k.has('DIVINE_SHIELD'), tn: k.has('TAUNT'), po: k.has('POISONOUS') || k.has('VENOMOUS'), rb: k.has('REBORN'), wf: k.has('MEGA_WINDFURY') ? 4 : k.has('WINDFURY') ? 2 : 1, st: k.has('STEALTH'), base: m, tier: m.tier || 1 }; }
function hit(t, dmg, poison) { if (dmg <= 0) return; if (t.ds) { t.ds = false; return; } t.hp -= dmg; if (poison) t.hp = Math.min(t.hp, 0); }
function clean(side) { // remove dead, apply reborn
  for (let i = 0; i < side.length; i++) if (side[i].hp <= 0) {
    const d = side[i]; if (d.rb) { side[i] = { ...d, hp: 1, rb: false, ds: false }; } else { side.splice(i, 1); i--; }
  }
}
function once(A, B) {
  let a = A.map(mk), b = B.map(mk), turn = a.length === b.length ? Math.random() < .5 : a.length > b.length, ia = 0, ib = 0;
  for (let step = 0; step < 400; step++) {
    if (!a.length || !b.length) break;
    const att = turn ? a : b, def = turn ? b : a; let idx = turn ? ia : ib; if (idx >= att.length) idx = 0;
    const m = att[idx];
    if (m && m.atk > 0 || (m && m.wf > 1)) {
      for (let w = 0; w < m.wf && m.hp > 0 && def.length; w++) {
        const tg = def.filter(x => x.tn); const pool = tg.length ? tg : def.filter(x => !x.st).length ? def.filter(x => !x.st) : def;
        const t = pool[Math.floor(Math.random() * pool.length)];
        hit(t, m.atk, m.po); hit(m, t.atk, t.po); clean(def); clean(att);
        if (!def.length || m.hp <= 0) break;
      }
    }
    if (turn) ia = idx + 1; else ib = idx + 1;
    turn = !turn;
  }
  const dmg = l => l.reduce((x, m) => x + (m.tier || 1), 0);
  return !a.length && !b.length ? { r: 0, d: 0 } : !b.length ? { r: 1, d: dmg(a) } : !a.length ? { r: -1, d: dmg(b) } : { r: 0, d: 0 };
}
function simulate(mine, theirs, hp = {}, n = 1500) {
  if (!mine.length || !theirs.length) return null;
  let w = 0, l = 0, t = 0; const dealt = {}, taken = {};
  for (let i = 0; i < n; i++) {
    const { r, d } = once(mine, theirs);
    if (r > 0) { w++; const k = d + (hp.mine || 0); dealt[k] = (dealt[k] || 0) + 1; } else if (r < 0) { l++; const k = d + (hp.theirs || 0); taken[k] = (taken[k] || 0) + 1; } else t++;
  }
  const norm = o => Object.entries(o).map(([k, c]) => [+k, c / n]).sort((x, y) => y[1] - x[1]).slice(0, 4).sort((x, y) => x[0] - y[0]);
  return { win: w / n, tie: t / n, loss: l / n, n, dealt: norm(dealt), taken: norm(taken) };
}
module.exports = { simulate };
