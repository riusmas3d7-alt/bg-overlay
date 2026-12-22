'use strict';
// Parses Hearthstone's Power.log into a Battlegrounds game state.
const BR = /\[entityName=(.*?) id=(\d+) zone=(\w+) zonePos=(\d+) cardId=(\w*) player=(\d+)\]/;
const LINE = /^[DWIE] [\d:.]+ (GameState|PowerTaskList)\.(DebugPrintPower|DebugPrintGame)\(\) - ( *)(.*)$/;
const KW = ['TAUNT', 'DIVINE_SHIELD', 'POISONOUS', 'VENOMOUS', 'REBORN', 'WINDFURY', 'MEGA_WINDFURY', 'STEALTH'];
const IGNORE = /(DUMMY|SKIN|PLAYER_ID|LEADERBOARD|HERO_POWER|NEXT_OPPONENT|FROZEN|ANOMALY|MAX_PLAYER|CAN_BE_DRAFTED|COMPANION|TECH_LEVEL|_ID$)/;
const clean = t => (t || '').replace(/<[^>]+>|\[x\]/g, '').replace(/[$#]/g, '');
const LABELS = { BACON_BLOODGEMBUFFATKVALUE: 'Blood Gem ATK bonus', BACON_BLOODGEMBUFFHEALTHVALUE: 'Blood Gem Health bonus', BACON_ELEMENTAL_BUFFATKVALUE: 'Elemental tavern ATK bonus', BACON_ELEMENTAL_BUFFHEALTHVALUE: 'Elemental tavern Health bonus' };
const TRACK = /^(BACON_|TAVERN_SPELL)|REFRESH|BLOODGEM|BALLER|GOOZE|OOZE|AUTOMATON/;
const NOISE = /^(TURN|RESOURCES|RESOURCES_USED|TIMEOUT|NUM_|CURRENT_PLAYER|STEP|MULLIGAN|PLAYSTATE|LAST_|ZONE|CONTROLLER|DAMAGE|ENTITY|PREDAMAGE|NEXT_OPPONENT|PLAYER_LEADERBOARD|SPAWN|TAG_SCRIPT|FATIGUE|HEROPOWER|COMBO|OVERRIDE|NUM_TURNS|PLAYER_TECH|CANT_)/;
const pretty = k => LABELS[k] || k.replace(/^BACON_/, '').toLowerCase().split('_').map(w => w[0].toUpperCase() + w.slice(1)).join(' ');

function buildCards(json) {
  const byDbf = new Map(json.map(c => [c.dbfId, c])), byId = new Map(json.map(c => [c.id, c]));
  const norm = c => ({ id: c.id, name: c.name || c.id, tier: c.techLevel || 0,
    races: c.races && c.races.length ? c.races : (c.race ? [c.race] : []),
    atk: c.attack || 0, health: c.health || 0, text: clean(c.text) });
  const flag = json.some(c => c.isBattlegroundsPoolMinion), cache = new Map();
  const base = id => {
    if (cache.has(id)) return cache.get(id);
    let c = byId.get(id);
    if (c && c.battlegroundsNormalDbfId) c = byDbf.get(c.battlegroundsNormalDbfId) || c; // golden -> normal
    const r = c ? norm(c) : null; cache.set(id, r); return r;
  };
  const pool = json.filter(c => c.type === 'MINION' && c.techLevel && !c.battlegroundsNormalDbfId &&
    (flag ? c.isBattlegroundsPoolMinion : c.battlegroundsPremiumDbfId)).map(norm);
  const hasSp = json.some(c => c.isBattlegroundsPoolSpell);
  const spells = json.filter(c => c.type === 'BATTLEGROUND_SPELL' && c.techLevel && !c.battlegroundsNormalDbfId && !/_G$/.test(c.id) && (!hasSp || c.isBattlegroundsPoolSpell))
    .map(c => ({ ...norm(c), cost: c.cost || 0 }));
  const names = new Map();
  json.forEach(c => { const k = (c.name || '').toLowerCase(); if (k) (names.get(k) || names.set(k, []).get(k)).push(c); });
  const score = c => (c.set === 'BATTLEGROUNDS' ? 4 : 0) + (c.techLevel ? 2 : 0) + (c.type === 'BATTLEGROUND_SPELL' ? 2 : 0);
  const find = n => (names.get(String(n).toLowerCase()) || [])
    .filter(c => c.type !== 'ENCHANTMENT' && !c.battlegroundsNormalDbfId && !/_G$/.test(c.id))
    .sort((a, b) => score(b) - score(a))[0] || null;
  // Resolve boost-icons.json entries ({match, names|id}) to real card ids.
  const resolveIcons = cfg => cfg.map(e => {
    const c = e.id ? { id: e.id, name: e.id } : (e.names || []).map(find).find(Boolean);
    return c ? { match: e.match, id: c.id, name: c.name } : { match: e.match, missing: e.names || [e.id] };
  });
  return { base, pool, spells, find, resolveIcons };
}

class Tracker {
  constructor(cards) { this.cards = cards; this.src = null; this.pending = { names: {}, type: '' }; this.lines = 0; this.reset(); }
  reset() {
    const n = this.pending.names;
    Object.assign(this, { ents: new Map(), cur: null, gameId: 1, playerEnt: {}, names: { ...n },
      isBG: /BATTLEGROUNDS/.test(this.pending.type), step: '', turn: 0, phase: 'idle', sawCombat: false,
      combatNo: 0, snap: true, nextOpp: 0, boards: new Map(), base: {}, enchBase: null, combatFlag: false, over: false, fight: null, tagLog: [], seen: new Set(), tribes: new Set(), tribeSrc: {} });
    const loc = Object.keys(n).find(k => /#/.test(n[k]));
    this.lp = loc ? +loc : 1; // local player id
  }
  ent(id) { let e = this.ents.get(id); if (!e) { e = { id, cardId: '', tags: {} }; this.ents.set(id, e); } return e; }
  refEnt(ref) {
    ref = ref.trim();
    const m = BR.exec(ref);
    if (m) { const e = this.ent(+m[2]); if (m[5] && !e.cardId) e.cardId = m[5]; return e; }
    if (ref === 'GameEntity') return this.ent(this.gameId);
    if (/^\d+$/.test(ref)) return this.ent(+ref);
    const pid = Object.keys(this.names).find(k => this.names[k] === ref);
    return pid && this.playerEnt[pid] ? this.ent(this.playerEnt[pid]) : null;
  }
  game(t) {
    let x;
    if (/^BuildNumber=/.test(t)) this.pending = { names: {}, type: '' };
    else if ((x = /^GameType=(\w+)/.exec(t))) this.pending.type = x[1];
    else if ((x = /^PlayerID=(\d+), PlayerName=(.*?)\s*$/.exec(t))) this.pending.names[+x[1]] = x[2];
  }
  feed(raw) {
    const m = LINE.exec(raw.replace(/\r$/, '')); if (!m) return;
    const cls = m[1], fn = m[2], t = m[4].trim(); let x;
    if (fn === 'DebugPrintGame') { if (cls === 'GameState') this.game(t); return; }
    if (!this.src) this.src = cls;
    if (cls !== this.src) return;
    this.lines++;
    if (t === 'CREATE_GAME') { this.reset(); return; }
    if ((x = /^tag=(\w+) value=(\w+)/.exec(t))) { if (this.cur) this.set(this.cur, x[1], x[2]); return; }
    if ((x = /^GameEntity EntityID=(\d+)/.exec(t))) { this.gameId = +x[1]; this.cur = this.ent(this.gameId); this.cur.isGame = true; return; }
    if ((x = /^Player EntityID=(\d+) PlayerID=(\d+)/.exec(t))) {
      const e = this.ent(+x[1]); e.isPlayer = true; e.pid = +x[2]; this.playerEnt[e.pid] = e.id; this.cur = e; return;
    }
    if ((x = /^FULL_ENTITY - Creating ID=(\d+) CardID=(\w*)/.exec(t))) {
      const e = this.ent(+x[1]); e.cardId = x[2]; e.born = this.phase; e.bornNo = this.combatNo; this.cur = e; return;
    }
    if ((x = /^(?:SHOW_ENTITY|CHANGE_ENTITY|FULL_ENTITY) - Updating (?:Entity=)?(.+) CardID=(\w*)/.exec(t))) {
      const e = this.refEnt(x[1]); if (e) { if (x[2]) e.cardId = x[2]; this.touch(e); } this.cur = e; return;
    }
    if ((x = /^TAG_CHANGE Entity=(.+?) tag=(\w+) value=(\w+)/.exec(t))) {
      const e = this.refEnt(x[1]); if (e) this.set(e, x[2], x[3]); this.cur = null; return;
    }
    if (/^(BLOCK_START|BLOCK_END|META_DATA)/.test(t)) this.cur = null;
  }
  set(e, tag, val) {
    e.tags[tag] = val;
    if (TRACK.test(tag) && (e.pid === this.lp || +e.tags.CONTROLLER === this.lp) && !(tag in this.base)) this.base[tag] = this.phase === 'idle' ? +val || 0 : 0;
    if ((e.isPlayer ? e.pid === this.lp : e.tags.CARDTYPE === 'HERO' && +e.tags.CONTROLLER === this.lp) && !NOISE.test(tag)) { this.tagLog.push([this.turn, e.isPlayer ? 'player' : 'hero', tag, val]); if (this.tagLog.length > 150) this.tagLog.shift(); }
    if ((e.isGame && ((tag === 'STATE' && val === 'COMPLETE') || (tag === 'STEP' && val === 'FINAL_GAMEOVER'))) || (e.isPlayer && e.pid === this.lp && tag === 'PLAYSTATE' && /^(WON|LOST|TIED|CONCEDED|QUIT|DISCONNECTED)$/.test(val))) this.over = true;
    if (e.isGame) {
      if (tag === 'BACON_IN_COMBAT_PHASE') { this.combatFlag = true; this.setPhase(val === '1' ? 'combat' : 'recruit'); } // authoritative flag set by the game
      else if (tag === 'STEP') { this.step = val; if (!this.combatFlag) this.stepPhase(); }
      else if (tag === 'TURN') { this.turn = +val; if (!this.combatFlag && !this.sawCombat && this.turn > 0) this.setPhase(this.turn % 2 === 0 ? 'combat' : 'recruit'); }
      else if (tag === 'PROPOSED_ATTACKER' && val !== '0') this.onAttack();
      return;
    }
    if (tag === 'ATTACKING' && val === '1') this.onAttack();
    if (tag === 'NEXT_OPPONENT_PLAYER_ID' && this.phase !== 'combat' && (e.pid === this.lp || +e.tags.CONTROLLER === this.lp)) this.nextOpp = +val;
    if (tag === 'ZONE' || tag === 'CONTROLLER' || tag === 'CARDTYPE') this.touch(e);
  }
  stepPhase() {
    if (this.step === 'MAIN_COMBAT') { this.sawCombat = true; this.setPhase('combat'); }
    else if (this.step === 'MAIN_START' || this.step === 'MAIN_ACTION') this.setPhase('recruit');
  }
  lg(x) { (this.phaseLog = this.phaseLog || []).push(this.turn + ' ' + x); if (this.phaseLog.length > 60) this.phaseLog.shift(); }
  setPhase(p) {
    if (p === this.phase) return;
    this.lg('phase ' + this.phase + '>' + p + ' (step ' + this.step + ')');
    if (this.phase === 'combat' && !this.snap) this.snapBoard();
    this.phase = p;
    if (p === 'combat') { this.lastMine = this.myBoard(); this.combatNo++; this.snap = false; }
  }
  touch(e) { // minion visible in tavern / on boards during recruit -> remember it and its tribe
    const ct = e.tags.CARDTYPE || '';
    if (this.phase === 'combat' || !(ct === 'MINION' || /SPELL/.test(ct)) || e.tags.ZONE !== 'PLAY' || !e.cardId) return;
    const b = this.cards.base(e.cardId); if (!b) return;
    this.seen.add(b.id);
    // the lobby tribes are learned from the tavern only (minions the local player does not control): minions on our own board can come from effects outside the lobby
    if (ct === 'MINION' && b.races.length === 1 && b.races[0] !== 'ALL' && +e.tags.CONTROLLER !== this.lp) {
      if (!this.tribes.has(b.races[0])) { this.tribes.add(b.races[0]); this.tribeSrc[b.races[0]] = b.name + ' (' + this.phase + ')'; }
    }
  }
  resetTribes() { // the player asks to detect the lobby tribes again: forget them, then relearn from what the tavern shows right now
    this.tribes.clear(); this.tribeSrc = {};
    for (const e of this.ents.values()) this.touch(e);
  }
  onAttack() { this.lg('attack in ' + this.phase + (this.snap ? ' (already snapped)' : '')); if (this.phase === 'combat' && !this.snap) this.snapBoard(); }
  view(e) {
    const b = this.cards.base(e.cardId), t = e.tags;
    return { id: e.cardId, name: b ? b.name : e.cardId, text: b ? b.text : '', tier: +t.TECH_LEVEL || (b ? b.tier : 0), races: b ? b.races : [],
      atk: +t.ATK || 0, health: +t.HEALTH || 0, pos: +t.ZONE_POSITION || 0,
      golden: t.PREMIUM === '1' || /_G$/.test(e.cardId), kw: KW.filter(k => t[k] === '1') };
  }
  snapBoard() { // opponent board = non-local minions created during this combat
    this.snap = true;
    let c = [...this.ents.values()].filter(e => e.tags.CARDTYPE === 'MINION' && e.tags.ZONE === 'PLAY' && +e.tags.CONTROLLER !== this.lp && e.cardId);
    const fresh = c.filter(e => e.born === 'combat' && e.bornNo === this.combatNo);
    if (fresh.length) c = fresh;
    const minions = c.map(e => this.view(e)).sort((a, b) => a.pos - b.pos);
    if (minions.length) this.boards.set(this.nextOpp, { turn: this.turn, minions });
    let me = [...this.ents.values()].filter(e => e.tags.CARDTYPE === 'MINION' && e.tags.ZONE === 'PLAY' && +e.tags.CONTROLLER === this.lp && e.cardId);
    const fm = me.filter(e => e.born === 'combat' && e.bornNo === this.combatNo); if (fm.length) me = fm;
    const liveMine = me.map(e => this.view(e)).sort((a, b) => a.pos - b.pos);
    this.fight = { pid: this.nextOpp, no: this.combatNo, mine: this.lastMine && this.lastMine.length ? this.lastMine : liveMine, theirs: minions, d: [this.lastMine ? this.lastMine.length : -1, liveMine.length, minions.length] };
  }
  myBoard() { return [...this.ents.values()].filter(e => e.tags.CARDTYPE === 'MINION' && e.tags.ZONE === 'PLAY' && +e.tags.CONTROLLER === this.lp && e.born !== 'combat' && e.cardId).map(e => this.view(e)).sort((a, b) => a.pos - b.pos); }
  shop() { // minions / spells offered in the tavern: in play, not ours, not created by a combat
    if (this.phase === 'combat') return [];
    const out = new Set();
    for (const e of this.ents.values()) {
      const ct = e.tags.CARDTYPE || ''; if (!(ct === 'MINION' || /SPELL/.test(ct)) || e.tags.ZONE !== 'PLAY' || +e.tags.CONTROLLER === this.lp || e.born === 'combat' || !e.cardId) continue;
      const b = this.cards.base(e.cardId); if (b) out.add(b.id);
    }
    return [...out];
  }
  shopSlots() { // same cards as shop() but in the tavern's left-to-right order (ZONE_POSITION)
    if (this.phase === 'combat') return [];
    const out = [];
    for (const e of this.ents.values()) {
      const ct = e.tags.CARDTYPE || ''; if (!(ct === 'MINION' || /SPELL/.test(ct)) || e.tags.ZONE !== 'PLAY' || +e.tags.CONTROLLER === this.lp || e.born === 'combat' || !e.cardId) continue;
      const b = this.cards.base(e.cardId); if (b) out.push({ id: b.id, pos: +e.tags.ZONE_POSITION || 0 });
    }
    return out.sort((a, b) => a.pos - b.pos);
  }
  heroes() {
    const m = new Map();
    for (const e of this.ents.values()) if (e.tags.CARDTYPE === 'HERO' && +e.tags.PLAYER_LEADERBOARD_PLACE > 0) m.set(+e.tags.PLAYER_ID || e.id, e);
    return [...m.values()];
  }
  localHero() { return this.heroes().find(e => +e.tags.CONTROLLER === this.lp || +e.tags.PLAYER_ID === this.lp) || null; }
  snapshot() {
    const lp = this.lp, lh = this.localHero(), pe = this.ents.get(this.playerEnt[lp]);
    const heroes = this.heroes().map(e => {
      const c = this.cards.base(e.cardId), pid = +e.tags.PLAYER_ID || 0, b = this.boards.get(pid) || null;
      return { pid, pname: this.names[pid] || '', cardId: e.cardId, name: c ? c.name : e.cardId, place: +e.tags.PLAYER_LEADERBOARD_PLACE,
        hp: (+e.tags.HEALTH || 0) - (+e.tags.DAMAGE || 0), armor: +e.tags.ARMOR || 0, tier: +e.tags.PLAYER_TECH_LEVEL || 0,
        local: e === lh, board: b, power: b ? b.minions.reduce((s, m) => s + m.atk + m.health, 0) : 0 };
    }).sort((a, b) => a.place - b.place);
    if (!this.enchBase && this.isBG && this.phase === 'recruit' && this.turn >= 1) { // enchantments present from the start are not real boosts
      this.enchBase = {};
      for (const e of this.ents.values()) if (e.tags.CARDTYPE === 'ENCHANTMENT' && e.tags.ZONE === 'PLAY' && /REFRESH|REROLL/i.test((this.cards.base(e.cardId) || {}).name || e.cardId)) this.enchBase[e.cardId] = (this.enchBase[e.cardId] || 0) + 1;
    }
    const boosts = [];
    for (const src of [pe, lh]) if (src) for (const [k, v] of Object.entries(src.tags))
      if (TRACK.test(k) && +v !== (this.base[k] || 0) && !IGNORE.test(k) && !boosts.some(x => x.tag === k)) boosts.push({ tag: k, label: pretty(k), value: +v });
    const att = new Set([pe && pe.id, lh && lh.id].filter(Boolean).map(String)), grp = new Map();
    for (const e of this.ents.values()) if (e.tags.CARDTYPE === 'ENCHANTMENT' && e.tags.ZONE === 'PLAY' && att.has(e.tags.ATTACHED)) {
      const b = this.cards.base(e.cardId), g = grp.get(e.cardId) || { id: e.cardId, name: b ? b.name : e.cardId, text: b ? b.text : '', count: 0 };
      g.count++; grp.set(e.cardId, g); g.nums = g.nums || {};
      for (const [k, v] of Object.entries(e.tags)) if (/^TAG_SCRIPT_DATA_NUM_[12]$|^BACON_.*(COUNT|ATK|ATTACK|HEALTH|VALUE)/.test(k) && !isNaN(+v)) g.nums[k] = (g.nums[k] || 0) + +v;
      if (grp.size <= 40 && g.count === 1) (this.enchAll = this.enchAll || {})[e.cardId] = e.tags;
      if (/REFRESH|REROLL/i.test(g.name)) (this.enchSample = this.enchSample || []).length < 6 && this.enchSample.push({ id: e.cardId, tags: e.tags });
    }
    return { isBG: this.isBG, over: this.over, phase: this.phase, turn: this.turn, tavernTier: lh ? +lh.tags.PLAYER_TECH_LEVEL || 0 : 0,
      nextOpp: this.nextOpp, combatNo: this.combatNo, timeout: pe ? +pe.tags.TIMEOUT || 0 : 0, nums: Object.fromEntries(Object.entries(pe ? pe.tags : {}).filter(([k]) => /^\d+$/.test(k)).map(([k, v]) => [k, +v || 0])), heroes, boosts, enchants: [...grp.values()].map(g => ({ ...g, count: g.count - ((this.enchBase || {})[g.id] || 0) })).filter(g => g.count > 0 || /REFRESH/i.test(g.id)), seen: [...this.seen], tribes: [...this.tribes], shop: this.shop(), fightRaw: this.fight, myBoard: this.phase === 'combat' ? null : this.myBoard(),
      diag: { lines: this.lines, entities: this.ents.size, isBG: this.isBG, localPid: lp, step: this.step, turn: this.turn,
        phase: this.phase, tribeSrc: this.tribeSrc, nextOpp: this.nextOpp, boardsStored: this.boards.size,
        enchAll: this.enchAll, enchBase: this.enchBase, enchSample: this.enchSample, shopCount: this.shop().length, shopSlots: this.shopSlots(),
        phaseLog: this.phaseLog, fightDiag: this.fight ? { no: this.fight.no, counts: this.fight.d } : null, gameTags: (this.ents.get(this.gameId) || {}).tags || null,
        heroSubsets: (() => { const o = {}; for (const e of this.ents.values()) if (e.tags.CARDTYPE === 'HERO') for (const k in e.tags) if (/^BACON_SUBSET_/.test(k)) o[k] = (o[k] || 0) + 1; return o; })(),
        offeredHeroes: [...this.ents.values()].filter(e => e.tags.CARDTYPE === 'HERO' && e.tags.BACON_HERO_CAN_BE_DRAFTED).slice(-12).map(e => ({ id: e.cardId, zone: e.tags.ZONE, subsets: Object.keys(e.tags).filter(k => /^BACON_SUBSET_/.test(k)) })),
        tagLog: this.tagLog, names: this.names, playerTags: pe ? pe.tags : null, heroTags: lh ? lh.tags : null } };
  }
}
module.exports = { Tracker, buildCards };
