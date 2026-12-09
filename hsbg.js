'use strict';
// Normalizes the hsbg.cards public API (all cards in one list). Used for card images and Timewarp cards.
const HOST = 'https://hsbg.cards';
const abs = p => (!p ? '' : /^https?:/.test(p) ? p : HOST + p);
const clean = t => (t || '').replace(/<[^>]+>|\[x\]/g, '').replace(/[$#]/g, '');
const RACE = { MECH: 'MECHANICAL', AMALGAM: 'ALL' };
const race = t => { const k = String(typeof t === 'object' && t ? t.name || t.slug || '' : t).toUpperCase().replace(/[^A-Z]/g, ''); return RACE[k] || k; };
const str = v => (typeof v === 'string' ? v : Array.isArray(v) ? v.map(str).join(' ') : v && typeof v === 'object' ? JSON.stringify(v) : '').toLowerCase();

function buildHsbg(raw) {
  const list = Array.isArray(raw) ? raw : Object.values(raw).flat();
  const imgs = {}, imgsByName = {}, byName = new Map(), tw = [], twSeen = new Set(), pool = [], types = {}, pools = {};
  let sample = null, nTw = 0;
  for (const c of list) {
    const key = String(c.externalId ?? c.id ?? ''); if (!key) continue;
    const nm = String(c.name || '').toLowerCase();
    if (c.image) { imgs[key] = abs(c.image); if (nm && !imgsByName[nm]) imgsByName[nm] = abs(c.image); }
    if (c.imageGold) imgs[key + '_G'] = abs(c.imageGold);
    if (nm && !byName.has(nm)) byName.set(nm, key);
    const ct = str(c.cardType); types[ct] = (types[ct] || 0) + 1;
    if (c.pool != null && Object.keys(pools).length < 15) { const pk = str(c.pool); pools[pk] = (pools[pk] || 0) + 1; }
    const item = () => ({ id: key, name: c.name, tier: +c.tier || 0, cost: +c.manaCost || 0, text: clean(c.text), atk: +c.attack || 0, health: +c.health || 0,
      races: (c.minionTypes || (c.minionType ? [c.minionType] : [])).map(race).filter(r => r && r !== 'NEUTRAL') });
    const kind = c.isHero || c.isHeroSkin ? '' : /minion/.test(ct) ? 'minion' : /spell/.test(ct) ? 'spell' : '';
    if (!c.isTimewarped) { // fallback pool, only used if HearthstoneJSON is unavailable
      if (kind === 'minion' && +c.tier >= 1 && +c.tier <= 7 && !c.isDuosOnly && c.pool) pool.push(item());
      continue;
    }
    nTw++; if (!sample) sample = c;
    if (!kind || c.isDuosOnly) continue;
    const label = str([c.pool, c.categories]);
    const period = /major/.test(label) ? 'major' : /minor/.test(label) ? 'minor' : +c.tier >= 5 ? 'major' : 'minor';
    if (twSeen.has(key + period)) continue; twSeen.add(key + period);
    tw.push({ ...item(), kind, period });
  }
  const meta = { cards: list.length, cardTypes: types, poolValues: pools, timewarped: nTw, twUsed: tw.length, twSample: sample ? JSON.stringify(sample).slice(0, 700) : null };
  return { pool, spells: [], tw, imgs, imgsByName, byName, meta };
}
module.exports = { buildHsbg };
