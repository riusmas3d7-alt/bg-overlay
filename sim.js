'use strict';
// Monte-Carlo combat simulator. Effects are read from the card text of the minions actually on the two boards
// (deathrattle, start of combat, rally, avenge, "whenever X dies", auras). Anything it cannot parse is reported in `unk`
// so the UI can say the result is approximate. Hero powers and trinkets are NOT modelled.
const RACES = { beast: 'BEAST', murloc: 'MURLOC', demon: 'DEMON', dragon: 'DRAGON', mech: 'MECHANICAL', quilboar: 'QUILBOAR', naga: 'NAGA', elemental: 'ELEMENTAL', pirate: 'PIRATE', undead: 'UNDEAD', minion: null };
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
const KWMAP = { taunt: 'tn', 'divine shield': 'ds', reborn: 'rb', venomous: 'po', poisonous: 'po', windfury: 'wf' };
const NOOP = /^(battlecry|end of turn|at the end of your turn|at the start of your turn|start of turn|sell|whenever you (buy|sell|play|cast|refresh|spend|upgrade|get)|after you (buy|sell|play|cast|get)|discover|magnetic|tavern|your tavern|minions in the tavern|costs?|this turn|when you (buy|sell|play)|once per turn|passive|spellcraft|choose one)/i;
const KWONLY = /^((taunt|divine shield|reborn|windfury|mega-windfury|venomous|poisonous|stealth)(,|\s+and\s+|\s*)?)+$/i;

function who(s) { // -> {k:'all'|'rand'|'adj'|'self'|'left'|'right', race, other}
  s = s.toLowerCase().trim(); let other = /\bother\b/.test(s);
  if (/^(this|itself|it)\b/.test(s) || /^this minion/.test(s)) return { k: 'self' };
  if (/adjacent/.test(s)) return { k: 'adj' };
  if (/left-?most/.test(s)) return { k: 'left' };
  if (/right-?most/.test(s)) return { k: 'right' };
  let race = null;
  const mm = s.match(/\b(beast|murloc|demon|dragon|mech|quilboar|naga|elemental|pirate|undead)s?\b/); if (mm) race = RACES[mm[1]];
  const rand = /\brandom\b/.test(s) || /^an? /.test(s);
  if (!/friendly|your|other|minions?/.test(s)) return null;
  return { k: rand ? 'rand' : 'all', race, other };
}
function stat(s) { // "+2/+3", "+2 Attack", "+3 Health"
  let m = s.match(/\+(\d+)\/\+(\d+)/); if (m) return [+m[1], +m[2]];
  const a = s.match(/\+(\d+)\s*attack/i), h = s.match(/\+(\d+)\s*health/i); if (a || h) return [a ? +a[1] : 0, h ? +h[1] : 0];
  m = s.match(/\+(\d+)\s*stats?/i); if (m) return [+m[1], +m[1]];
  return null;
}
function parseAction(s, mult, ctx) { // -> action object or null
  s = s.trim().replace(/\.$/, ''); if (!s) return { k: 'none' };
  let m;
  if ((m = s.match(/^give\s+(.+?)\s+(\+\d.*)$/i)) || (m = s.match(/^(this minion|this|it)\s+gains?\s+(\+\d.*)$/i))) {
    const st = stat(m[2]), w = /^(this|it)\b/i.test(m[1]) ? { k: 'self' } : who(m[1]);
    if (st && w) return { k: 'buff', w, a: st[0] * mult, h: st[1] * mult };
  }
  if ((m = s.match(/^gain\s+(\+\d.*)$/i))) { const st = stat(m[1]); if (st) return { k: 'buff', w: { k: 'self' }, a: st[0] * mult, h: st[1] * mult }; }
  if ((m = s.match(/^give\s+(.*?)\s+(taunt|divine shield|reborn|venomous|poisonous|windfury)$/i))) { const w = who(m[1]); if (w) return { k: 'kw', w, kw: KWMAP[m[2].toLowerCase()] }; }
  if ((m = s.match(/^deal\s+(\d+)\s+damage\s+to\s+(.*)$/i))) {
    const t = m[2].toLowerCase(), d = +m[1] * (ctx.gold && !ctx.noMult ? mult : 1);
    if (/all enemy minions/.test(t)) return { k: 'dmg', d, all: true };
    const c = t.match(/^(a|one|two|three|\d+)\s+random\s+enemy\s+minions?/); if (c) return { k: 'dmg', d, n: NUM[c[1]] || +c[1] || 1 };
    if (/random enemy minion|a random enemy/.test(t)) return { k: 'dmg', d, n: 1 };
  }
  if ((m = s.match(/^summon\s+(a|an|one|two|three|four|five|six|seven|\d+)?\s*(?:(\d+)\/(\d+))\s*([^,]*?)(?:\s+with\s+(taunt|reborn|divine shield|venomous))?$/i))) {
    if (ctx.gold) { ctx.unk = true; return { k: 'none' }; }
    const n = m[1] ? (NUM[m[1].toLowerCase()] || +m[1]) : 1, kw = m[5] ? KWMAP[m[5].toLowerCase()] : null;
    return { k: 'sum', n, atk: +m[2], hp: +m[3], kw, name: m[4] || 'token' };
  }
  return null;
}
function parseText(text, gold) {
  const fx = [], res = { fx, unk: false }, mult = gold ? 2 : 1;
  const sents = String(text || '').replace(/\n/g, '. ').split(/(?<=[.!])\s+/).map(x => x.trim()).filter(Boolean);
  for (let s of sents) {
    if (!s || KWONLY.test(s.replace(/\.$/, '')) || NOOP.test(s)) continue;
    let m, t = null, n = 1, rest = null, flt = null;
    if ((m = s.match(/^deathrattle:\s*(.*)$/i))) { t = 'dr'; rest = m[1]; }
    else if ((m = s.match(/^start of combat:\s*(.*)$/i))) { t = 'soc'; rest = m[1]; }
    else if ((m = s.match(/^rally:\s*(.*)$/i))) { t = 'rally'; rest = m[1]; }
    else if ((m = s.match(/^avenge\s*\((\d+)\):\s*(.*)$/i))) { t = 'av'; n = +m[1]; rest = m[2]; }
    else if ((m = s.match(/^(?:whenever|after) this (?:minion )?attacks?,?\s*(.*)$/i))) { t = 'rally'; rest = m[1]; }
    else if ((m = s.match(/^whenever (?:a|an|another)?\s*(?:friendly\s+)?([a-z]*)\s*dies,?\s*(.*)$/i)) && !/enemy/i.test(s)) { t = 'fdie'; flt = RACES[m[1].toLowerCase()] || null; rest = m[2]; }
    else if ((m = s.match(/^(your other|your|other friendly|friendly|adjacent)\s+([a-z ]*?)\s+(?:have|has|get|gain)\s+(\+\d+.*)$/i)) && stat(m[3])) {
      const st = stat(m[3]), mm = m[2].toLowerCase().match(/(beast|murloc|demon|dragon|mech|quilboar|naga|elemental|pirate|undead)/);
      fx.push({ t: 'aura', adj: /adjacent/i.test(m[1]), other: /other/i.test(m[1]) || /adjacent/i.test(m[1]), race: mm ? RACES[mm[1]] : null, a: st[0] * mult, h: st[1] * mult }); continue;
    }
    else { res.unk = true; continue; }
    const ctx = { gold, unk: false }, acts = [];
    for (const part of rest.split(/\s*(?:,\s*then|\.\s*|;\s*|\s+and then\s+)\s*/i)) {
      if (!part.trim()) continue;
      const a = parseAction(part, mult, ctx); if (!a) { res.unk = true; break; } if (a.k !== 'none') acts.push(a);
    }
    if (ctx.unk) res.unk = true;
    if (acts.length) fx.push({ t, n, flt, acts });
  }
  return res;
}
const cache = new Map();
const parsed = m => { const k = (m.id || m.name) + '|' + (m.golden ? 1 : 0) + '|' + m.text; let p = cache.get(k); if (!p) { p = parseText(m.text, m.golden); cache.set(k, p); } return p; };

let UID = 0;
function mk(m) { const k = new Set(m.kw || []), p = parsed(m); return { uid: ++UID, name: m.name, races: m.races || [], atk: m.atk, hp: m.health, ds: k.has('DIVINE_SHIELD'), tn: k.has('TAUNT'), po: k.has('POISONOUS') || k.has('VENOMOUS'), rb: k.has('REBORN'), wf: k.has('MEGA_WINDFURY') ? 4 : k.has('WINDFURY') ? 2 : 1, tier: m.tier || 1, fx: p.fx, av: 0, aA: 0, aH: 0, ord: 0 }; }
const isRace = (m, r) => !r || m.races.includes(r) || m.races.includes('ALL');
const A = m => Math.max(0, m.atk + m.aA);
function hit(t, dmg, poison) { if (dmg <= 0) return; if (t.ds) { t.ds = false; return; } t.hp -= dmg; if (poison) t.hp = Math.min(t.hp, 0); }

function auras(side) { // recompute aura bonuses on a side; hp follows aura health
  for (const m of side) { m.nA = 0; m.nH = 0; }
  side.forEach((src, i) => { for (const e of src.fx) if (e.t === 'aura') side.forEach((t, j) => {
    if (e.other && t === src) return; if (e.adj && Math.abs(i - j) !== 1) return; if (!isRace(t, e.race)) return; t.nA += e.a; t.nH += e.h; }); });
  for (const m of side) { m.hp += m.nH - m.aH; m.aA = m.nA; m.aH = m.nH; }
}
function targets(w, self, side) {
  const idx = side.indexOf(self); let l = side.filter(m => m.hp > 0);
  switch (w.k) {
    case 'self': return self.hp > 0 || true ? [self] : [];
    case 'adj': return [side[idx - 1], side[idx + 1]].filter(m => m && m.hp > 0);
    case 'left': return l[0] ? [l[0]] : [];
    case 'right': return l.length ? [l[l.length - 1]] : [];
    case 'all': return l.filter(m => (!w.other || m !== self) && isRace(m, w.race));
    case 'rand': { l = l.filter(m => (!w.other || m !== self) && isRace(m, w.race)); return l.length ? [l[Math.floor(Math.random() * l.length)]] : []; }
  } return [];
}
function run(acts, self, my, foe, at) { // at: index where summons go on `my`
  for (const a of acts) {
    if (a.k === 'buff') for (const t of targets(a.w, self, my)) { t.atk += a.a; t.hp += a.h; }
    else if (a.k === 'kw') for (const t of targets(a.w, self, my)) t[a.kw] = a.kw === 'wf' ? 2 : true;
    else if (a.k === 'dmg') { const l = foe.filter(m => m.hp > 0); if (a.all) l.forEach(t => hit(t, a.d, false)); else for (let i = 0; i < a.n && l.length; i++) { const j = Math.floor(Math.random() * l.length); hit(l[j], a.d, false); if (l[j].hp <= 0) l.splice(j, 1); } }
    else if (a.k === 'sum') for (let i = 0; i < a.n && my.length < 7; i++) { const t = { uid: ++UID, name: a.name, races: [], atk: a.atk, hp: a.hp, ds: a.kw === 'ds', tn: a.kw === 'tn', po: a.kw === 'po', rb: a.kw === 'rb', wf: 1, tier: 1, fx: [], av: 0, aA: 0, aH: 0, nA: 0, nH: 0, ord: (self.ord || 0) + .5 }; my.splice(Math.min(at + i, my.length), 0, t); }
  }
}
function deaths(first, second) { // resolve all deaths on both sides; first = side that acted
  for (let guard = 0; guard < 60; guard++) {
    const dead = [];
    for (const [my, foe] of [[first, second], [second, first]]) for (const m of my) if (m.hp <= 0) dead.push([m, my, foe]);
    if (!dead.length) return;
    for (const [m, my, foe] of dead) {
      const at = my.indexOf(m); if (at < 0) continue; my.splice(at, 1);
      let pos = at;
      for (const e of m.fx) if (e.t === 'dr') run(e.acts, m, my, foe, pos);
      for (const s of my) for (const e of s.fx) {
        if (e.t === 'fdie' && isRace(m, e.flt) && s !== m) run(e.acts, s, my, foe, my.indexOf(s) + 1);
        if (e.t === 'av') { s.av++; if (s.av >= e.n) { s.av = 0; run(e.acts, s, my, foe, my.indexOf(s) + 1); } }
      }
      if (m.rb && my.length < 7) my.splice(Math.min(at, my.length), 0, { ...m, hp: 1, rb: false, ds: false, aA: 0, aH: 0, nA: 0, nH: 0, uid: ++UID });
    }
    auras(first); auras(second);
  }
}
function once(A0, B0) {
  const a = A0.map(mk), b = B0.map(mk); auras(a); auras(b);
  let turn = a.length === b.length ? Math.random() < .5 : a.length > b.length; // side that attacks first
  // start of combat: bigger board first (random on tie)
  const socOrder = a.length === b.length ? (Math.random() < .5 ? [[a, b], [b, a]] : [[b, a], [a, b]]) : a.length > b.length ? [[a, b], [b, a]] : [[b, a], [a, b]];
  for (const [my, foe] of socOrder) for (const m of [...my]) if (my.includes(m)) for (const e of m.fx) if (e.t === 'soc') { run(e.acts, m, my, foe, my.indexOf(m) + 1); deaths(my, foe); }
  let ia = 0, ib = 0;
  for (let step = 0; step < 500; step++) {
    if (!a.length || !b.length) break;
    const att = turn ? a : b, def = turn ? b : a; let idx = turn ? ia : ib; if (idx >= att.length) idx = 0;
    att.forEach((m, i) => m.ord = i); def.forEach((m, i) => m.ord = i);
    const m = att[idx];
    if (m && (A(m) > 0 || m.wf > 1)) {
      for (let w = 0; w < m.wf && m.hp > 0 && def.length; w++) {
        for (const e of m.fx) if (e.t === 'rally') { run(e.acts, m, att, def, att.indexOf(m) + 1); deaths(att, def); }
        if (m.hp <= 0 || !def.length) break;
        const tg = def.filter(x => x.tn); const pool = tg.length ? tg : def;
        const t = pool[Math.floor(Math.random() * pool.length)];
        const ta = A(t), ma = A(m); hit(t, ma, m.po); hit(m, ta, t.po); deaths(att, def);
        if (!def.length || m.hp <= 0) break;
      }
    }
    const nx = m && att.includes(m) ? att.indexOf(m) + 1 : att.filter(x => m && x.ord < m.ord).length;
    if (turn) ia = nx; else ib = nx;
    turn = !turn;
  }
  const dmg = l => l.reduce((x, m) => x + (m.tier || 1), 0);
  return !a.length && !b.length ? { r: 0, d: 0 } : !b.length ? { r: 1, d: dmg(a) } : !a.length ? { r: -1, d: dmg(b) } : { r: 0, d: 0 };
}
function unknown(list) { const u = new Set(); for (const m of list) if (parsed(m).unk) u.add(m.name); return [...u]; }
function simulate(mine, theirs, hp = {}, n = 1500) {
  if (!mine.length || !theirs.length) return null;
  let w = 0, l = 0, t = 0; const dealt = {}, taken = {};
  for (let i = 0; i < n; i++) {
    const { r, d } = once(mine, theirs);
    if (r > 0) { w++; const k = d + (hp.mine || 0); dealt[k] = (dealt[k] || 0) + 1; } else if (r < 0) { l++; const k = d + (hp.theirs || 0); taken[k] = (taken[k] || 0) + 1; } else t++;
  }
  const norm = o => Object.entries(o).map(([k, c]) => [+k, c / n]).sort((x, y) => y[1] - x[1]).slice(0, 4).sort((x, y) => x[0] - y[0]);
  return { win: w / n, tie: t / n, loss: l / n, n, dealt: norm(dealt), taken: norm(taken), unk: unknown(mine).concat(unknown(theirs)) };
}
module.exports = { simulate, parseText };
