const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const NAMES = { MECHANICAL: 'Mech', ALL: 'All', NONE: 'Neutral' }, rn = r => NAMES[r] || r[0] + r.slice(1).toLowerCase();
const ORDER = ['BEAST', 'DEMON', 'DRAGON', 'ELEMENTAL', 'MECHANICAL', 'MURLOC', 'NAGA', 'PIRATE', 'QUILBOAR', 'UNDEAD', 'ABERRATION', 'ALL', 'NONE'];
const RC = { BEAST: '#4f9a3f', DEMON: '#8a3fb0', DRAGON: '#9b2c3c', ELEMENTAL: '#5fb8e6', MECHANICAL: '#d9b93a', MURLOC: '#2c4f9e', NAGA: '#3f9a9a', PIRATE: '#4a4e56', QUILBOAR: '#8a5a35', UNDEAD: '#666a72', ABERRATION: '#b9bcc4', ALL: '#b8b8d0', NONE: '#8d8aa8' };
const KWI = { TAUNT: '🛡', DIVINE_SHIELD: '✨', POISONOUS: '☠', VENOMOUS: '☠', REBORN: '♻', WINDFURY: '💨', MEGA_WINDFURY: '💨', STEALTH: '👁' };
const TRIBE_TAG = [['MURLOC', 'MURLOC'], ['BEAST', 'BEAST'], ['MECH', 'MECHANICAL'], ['DEMON', 'DEMON'], ['DRAGON', 'DRAGON'], ['ELEMENTAL', 'ELEMENTAL'], ['PIRATE', 'PIRATE'], ['QUILBOAR', 'QUILBOAR'], ['NAGA', 'NAGA'], ['UNDEAD', 'UNDEAD'], ['ABERR', 'ABERRATION'], ['DEITY', 'ABERRATION']];
const HOST = 'https://art.hearthstonejson.com/v1/', art = id => `${HOST}256x/${id}.jpg`;
const renderUrls = id => { const f = x => `${HOST}render/latest/enUS/256x/${x}.png`; return /_G$/.test(id) ? [f(id), f(id.slice(0, -2))] : [f(id)]; };
const WAIT = '<p class="dim">Waiting for a Battlegrounds game…</p>';
const THEMES = [["tavern", "Tavern", "linear-gradient(90deg,#43301f,#8c6a47)"], ["arcane", "Arcane", "linear-gradient(90deg,#33194f,#b06cf0)"], ["slate", "Slate", "linear-gradient(90deg,#252d38,#566579)"], ["forest", "Forest", "linear-gradient(90deg,#243324,#5d7a48)"], ["ember", "Ember", "linear-gradient(90deg,#34201f,#c0583e)"], ["frost", "Frost", "linear-gradient(90deg,#1f3140,#4f8aa8)"], ["void", "Void", "linear-gradient(90deg,#000,#7fd0ff)"]];
const DEF = { presets: {}, pins: [], theme: 'tavern', keep: false, zone: { x: .162, y: .19, step: .0872, size: .085 }, zshow: false, th: 46, cap: false, hideAbsent: false, dead: false, lock: false, a: .92, mods: {} };
let ROWPIN = false, upd = {};
let cfg = { ...DEF, mods: {} }, pool = [], spells = [], tw = [], imgs = {}, imgsByName = {}, icons = [], S = null, zhov = null, zkey = '';
let hov = null, hovTimer = 0, seq = 0, pend = false, drag = null, inter = false, wvOn = false, rs = null;
const ui = { banned: new Set(), cats: new Set(), tiers: new Set(), open: {} };
const nice = t => String(t || '').replace(/_/g, ' ').replace(/\(?\bDNT\b\)?/gi, '').replace(/\s+/g, ' ').trim().replace(/(^|\s)([a-z])/g, (m, a, b) => a + b.toUpperCase());
const MODK = /Mac/i.test(navigator.platform) ? '⌘⇧' : 'Ctrl+Shift+';
const EMO = [[/beast|goldrinn/i, '🐺'], [/gem/i, '🩸'], [/spell/i, '💍'], [/refresh|reroll/i, '🔄'], [/baller/i, '⚽'], [/gooze|ooze/i, '🟢']];
try { Object.assign(cfg, JSON.parse(localStorage.getItem('bgo3'))); } catch {}
const save = () => { try { localStorage.setItem('bgo3', JSON.stringify(cfg)); } catch {} };
const previewUrls = (id, cn) => { const b = id.replace(/_G$/, ''), l = []; if (imgs[id]) l.push(imgs[id]); const bn = imgsByName[String(cn || '').toLowerCase()]; if (bn) l.push(bn); if (id !== b && imgs[b]) l.push(imgs[b]); return [...l, ...renderUrls(id)]; };
const alt = (id, cn) => { const a = /_G$/.test(id) ? (imgs[id] || art(id.slice(0, -2))) : imgs[id] || imgsByName[String(cn || '').toLowerCase()]; return a ? `data-alt="${a}"` : ''; };
const setIcons = l => { icons = l.map(i => ({ ...i, re: new RegExp(i.match, 'i') })); };
function iconFor(tag) { // configured icon, else a minion of the tribe named in the tag
  const i = icons.find(i => i.id && i.re.test(tag)); if (i) return i.id;
  const t = TRIBE_TAG.find(t => tag.toUpperCase().includes(t[0]));
  const m = t && pool.filter(m => m.races.includes(t[1])).sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name))[0];
  return m ? m.id : '';
}

// Thumbnail: oval portrait on a card-coloured backdrop, ATK/HP or cost badges. Hover shows the full card.
const th = (id, o = {}) => `<span class="th t${o.tier || 0} ${o.seen ? 'seen' : ''} ${o.gold ? 'g' : ''} ${o.hero ? 'hero' : ''}" style="--rc:${o.rc || '#8c6a47'}" data-card="${esc(id)}" data-name="${esc(o.name)}" data-cn="${esc(o.cname || o.name)}" data-tip="${esc(o.tip)}">` +
  `<span class="pt"><i class="bk" style="background-image:url(${art(id)})"></i><b class="fb">${esc(o.name)}</b><img loading="lazy" src="${art(id)}" ${alt(id, o.cname || o.name)} alt=""></span>` +
  `${o.kw ? `<u>${o.kw}</u>` : ''}${o.cost ? `<i class="c">${o.cost}</i>` : ''}${o.atk != null ? `<i class="a">${o.atk}</i><i class="h">${o.hp}</i>` : ''}</span>`;
const TB = { BEAST: 'B', DEMON: 'D', DRAGON: 'Dr', ELEMENTAL: 'E', MECHANICAL: 'M', MURLOC: 'Mu', NAGA: 'N', PIRATE: 'P', QUILBOAR: 'Q', UNDEAD: 'U', ABERRATION: 'A', ALL: '★' };
const dots = rs => (rs || []).map(r => `<i class="td" style="--rc:${RC[r] || ''}" title="${rn(r)}">${TB[r] || r[0]}</i>`).join('');
// Vertical list row: horizontal name on the left, card art strip on the right, hover = full card.
const pinId = id => String(id).replace(/_G$/, '');
const inShop = id => !!(S && S.shop && S.shop.includes(pinId(id)));
const row = (id, o = {}) => (o.cname = o.cname || o.name, o.name = String(o.name || '').replace(/^Timewarped\s+/i, ''), `<div class="mr ${o.seen ? 'seen' : ''} ${o.gold ? 'g' : ''} ${ROWPIN && cfg.pins.includes(pinId(id)) ? 'pinned' : ''} " style="--rc:${o.rc || '#8c6a47'};--bg:url(${art(id)})" data-card="${esc(id)}" data-name="${esc(o.name)}" data-cn="${esc(o.cname || o.name)}" data-tip="${esc(o.tip)}">` +
  `${o.cost ? `<i class="c">${o.cost}</i>` : ''}<span class="nm">${esc(o.name)}</span>${o.st ? `<b class="sv">${o.st}</b>` : ''}${o.kw ? `<u>${o.kw}</u>` : ''}${ROWPIN ? `<button class="pin" data-pin="${esc(pinId(id))}" title="Pin: highlight when it shows up in the tavern">📌</button>` : ''}<i class="ar"></i></div>`);
const tierLogo = t => `<img class="tl" src="tiers/tier-${t}.png" alt="Tier ${t}" title="Tavern tier ${t}" draggable="false">`;
const tierBlock = (t, items) => `<div class="tier">${tierLogo(t)}</div><div class="list">${items}</div>`;
const byName = (a, b) => a.name.localeCompare(b.name);
function byTier(items, fn, maxT, cmp = byName) {
  let h = '';
  for (let t = 1; t <= maxT; t++) { if (ui.tiers.size && !ui.tiers.has(t)) continue; const l = items.filter(m => m.tier === t).sort(cmp); if (l.length) h += tierBlock(t, l.map(fn).join('')); }
  return h;
}
const autoVis = r => r === 'ALL' || r === 'NONE' || !S || S.tribes.length !== 5 || S.tribes.includes(r);

function poolBody() {
  if (!pool.length) return '<p class="dim">Card data not loaded yet (see Diagnostics).</p>';
  const seen = new Set(S ? S.seen : []), maxT = 7, by = {};
  pool.forEach(m => (m.races.length ? m.races : ['NONE']).forEach(r => (by[r] = by[r] || []).push(m)));
  const races = [...ORDER.filter(r => by[r]), ...Object.keys(by).filter(r => !ORDER.includes(r))], tr = S ? S.tribes : [];
  const known = !!S && tr.length === 5, absent = r => cfg.hideAbsent && known && r !== 'ALL' && r !== 'NONE' && !tr.includes(r);
  const cats = [['MINIONS', 'Minions'], ['SPELLS', 'Spells'], ...races.filter(r => !absent(r)).map(r => [r, rn(r)]), ['TWMIN', 'Minor Timewarp'], ['TWMAJ', 'Major Timewarp']];
  const chip = (attr, v, l, on, x = '', rc = '') => `<span class="chip ${x} ${on ? 'on' : ''}" style="--rc:${rc}" ${attr}="${v}">${l}</span>`;
  const active = ui.cats.size || ui.tiers.size;
  let h = `<div class="chips">${cats.map(c => chip('data-m', c[0], c[1], ui.cats.has(c[0]), (tr.includes(c[0]) ? 'seen' : '') + (ui.banned.has(c[0]) ? ' ban' : ''), RC[c[0]] || '')).join('')}</div>` +
    `<div class="chips">${[1, 2, 3, 4, 5, 6, 7].map(t => chip('data-t2', t, tierLogo(t), ui.tiers.has(t), 'tc')).join('')}${active ? '<span class="chip" data-clear>✕ Clear</span>' : ''}</div>` +
    `<label class="dim"><input type="checkbox" data-abs ${cfg.hideAbsent ? 'checked' : ''}> hide tribes absent from this game${cfg.hideAbsent && !known ? ' (until the 5 tribes are seen: right-click a tribe to hide it)' : ''}</label>`;
  const vis = races.filter(r => !absent(r) && !(cfg.hideAbsent && !known && ui.banned.has(r))), allM = ui.cats.has('MINIONS');
  const list = ui.cats.size ? [...(allM ? vis : []), ...races.filter(r => ui.cats.has(r) && !(allM && vis.includes(r))), ...['SPELLS', 'TWMIN', 'TWMAJ'].filter(c => ui.cats.has(c))] : [...vis, 'SPELLS'];
  const spellRow = s => row(s.id, { rc: '#c8a24a', seen: seen.has(s.id), name: s.name, tip: s.text, cost: s.cost });
  const tierOk = c => !ui.tiers.size || !c.tier || ui.tiers.has(c.tier);
  const raceSel = races.filter(r => ui.cats.has(r)), twPick = ui.cats.has('TWMIN') || ui.cats.has('TWMAJ'), twByTribe = twPick && raceSel.length > 0; // Timewarp + tribe(s): only Timewarp minions of that tribe
  const sel = twByTribe ? [] : list.filter(c => races.includes(c)), merge = !allM && ui.cats.size && sel.length >= 2;
  if (merge) { // several tribes picked: one combined list (union), each minion once, sorted by tier
    const u = new Map(); sel.forEach(r => (by[r] || []).forEach(m => u.set(m.id, m)));
    const body = byTier([...u.values()], m => row(m.id, { rc: RC[m.races.find(x => sel.includes(x)) || m.races[0] || 'NONE'], seen: seen.has(m.id), name: m.name, tip: m.text, races: m.races }), maxT);
    h += `<h3 style="--rc:#b8b8d0">${sel.map(rn).join(' + ')}</h3>` + (body || '<p class="dim">Nothing found.</p>');
  }
  for (const c of list) {
    if ((merge && sel.includes(c)) || (twByTribe && races.includes(c))) continue;
    if (c === 'SPELLS') h += '<h3 style="--rc:#c8a24a">Spells</h3>' + (spells.length ? byTier(spells, spellRow, 7, (a, b) => a.cost - b.cost || byName(a, b)) : '<p class="dim">No spell data.</p>');
    else if (c === 'TWMIN' || c === 'TWMAJ') {
      const per = c === 'TWMIN' ? 'minor' : 'major', l = tw.filter(x => x.period === per && tierOk(x) && (!twByTribe || (x.kind === 'minion' && (x.races || []).some(r => r === 'ALL' || raceSel.includes(r))))).sort((a, b) => a.cost - b.cost || byName(a, b));
      const part = (k, t, fn) => { const x = l.filter(y => y.kind === k); return x.length ? `<div class="sub">${t}</div><div class="list">${x.map(fn).join('')}</div>` : ''; };
      h += `<h3 style="--rc:${c === 'TWMIN' ? '#6ad0e8' : '#f0a050'}">${c === 'TWMIN' ? 'Minor Timewarp (turn 6)' : 'Major Timewarp (turn 9)'}${twByTribe ? ' · ' + raceSel.map(rn).join(' + ') : ''}</h3>` +
        (part('minion', 'Minions', m => row(m.id, { rc: RC[(m.races || []).find(r => raceSel.includes(r)) || m.races[0] || 'NONE'], seen: seen.has(m.id), name: m.name, tip: m.text, cost: m.cost, races: m.races })) + (twByTribe ? '' : part('spell', 'Spells', spellRow)) || '<p class="dim">Nothing found.</p>');
    } else { const body = byTier(by[c] || [], m => row(m.id, { rc: RC[m.races[0] || 'NONE'], seen: seen.has(m.id), name: m.name, tip: m.text, races: m.races }), maxT); if (body || !ui.tiers.size) h += `<h3 style="--rc:${RC[c] || ''}">${rn(c)}</h3>` + body; }
  }
  return h + '<p class="dim">Filters stack: pick several tribes, tiers, Spells or Timewarp. Teal outline: seen this game.</p>';
}
function ratingLine(h) {
  const m = h.mmr; if (!m) return '';
  if (m.pending) return '<span class="dim">rating…</span>';
  if (m.rating) return `<span class="rt">★ ${m.rating}</span> <span class="dim">#${m.rank} EU</span>`;
  return `<span class="dim">${m.none ? 'not in leaderboard' : 'rating n/a'}</span>`;
}
function oppDetail(h) {
  const nm = h.pname ? h.pname.replace(/#\d+$/, '') : '';
  return `<div class="top">${th(h.cardId, { hero: 1, name: h.name })}<div class="who"><b>#${h.place} ${esc(nm || h.name)}</b>` +
    `<div class="dim">${nm ? esc(h.name) + ' · ' : ''}${ratingLine(h)}</div><div class="st"><span class="hp">♥ ${h.hp}</span>${h.armor ? `<span>🛡 ${h.armor}</span>` : ''}<span class="tv">Tavern ${h.tier || '?'}</span></div></div></div>` +
    (h.board ? `<div class="dim">Last fight · round ${Math.ceil(h.board.turn / 2)} · power ${h.power}</div><div class="list">${h.board.minions.map(m => row(m.id, { rc: RC[m.races[0] || 'NONE'], gold: m.golden, name: m.name, st: `${m.atk}/${m.health}`, kw: m.kw.map(k => KWI[k]).join(''), tip: m.races.map(rn).join(' / ') })).join('')}</div>` : '<div class="dim">No fight recorded yet.</div>');
}
const calBody = () => `<label><input type="checkbox" data-zshow ${cfg.zshow ? 'checked' : ''}> show zone outlines</label>` +
  [['x', 'X', .05, .4], ['y', 'First Y', .05, .4], ['step', 'Spacing', .05, .13], ['size', 'Size', .04, .14]].map(([k, l, mn, mx]) => `<label class="zl">${l}<input type="range" data-z="${k}" min="${mn}" max="${mx}" step=".001" value="${cfg.zone[k]}"></label>`).join('') +
  '<p class="dim">Line the boxes up with the game\'s leaderboard portraits (left side), then turn the outlines off. The pseudo (and rating above 10,000) is shown just left of each portrait; full details are in Opponents.</p>';
function renderCal() { const m = $('#m-cal'); if (m && !m.hidden) m.querySelector('.mc').innerHTML = calBody(); }
function oppBody() {
  if (!S || !S.heroes.length) return WAIT;
  const l = S.heroes.filter(h => !h.local && !(cfg.dead && h.hp <= 0));
  return `<button class="chip ${cfg.dead ? 'on' : ''}" data-dead>Hide eliminated</button>` + l.map(h => {
    const next = h.pid === S.nextOpp, open = ui.open[h.pid] ?? next;
    return `<div class="opp ${next ? 'next' : ''} ${h.hp <= 0 ? 'dead' : ''}"><div class="top" data-ex="${h.pid}">${th(h.cardId, { hero: 1, name: h.name })}<div class="who"><b>#${h.place} ${esc(h.pname ? h.pname.replace(/#\d+$/, '') : h.name)}</b><div class="dim">${h.pname ? esc(h.name) + ' · ' : ''}${ratingLine(h)}</div>` +
      `<div class="st"><span class="hp">♥ ${h.hp}</span>${h.armor ? `<span>🛡 ${h.armor}</span>` : ''}<span class="tv">Tavern ${h.tier || '?'}</span>${next ? '<span class="nx">⚔ next</span>' : ''}</div></div><span class="dim">${open ? '▾' : '▸'}</span></div>` +
      (open ? (h.board ? `<div class="dim">Round ${Math.ceil(h.board.turn / 2)} · board power ${h.power}</div><div class="list">${h.board.minions.map(m => row(m.id, { rc: RC[m.races[0] || 'NONE'], gold: m.golden, name: m.name, st: `${m.atk}/${m.health}`, kw: m.kw.map(k => KWI[k]).join(''), tip: m.races.map(rn).join(' / ') })).join('')}</div>` : '<div class="dim">No fight recorded yet.</div>') : '') + '</div>';
  }).join('') || '<p class="dim">No opponents to show.</p>';
}
const WANT = /free refresh|baller|gooze|ooze|blood gem|tavern spell|beast|goldrinn|BG25_011|undead.*(attack|atk)/i;
function ctrBody() { // only the tracked boosts (boost-icons.json "show"), and only once changed during the game
  if (!S) return WAIT;
  const sh = icons.filter(i => i.show), g = new Map();
  for (const b of S.boosts) {
    const ic = sh.find(i => i.re.test(b.tag)); if (!ic) continue;
    const m = /(ATTACK|ATK|HEALTH|HP)(VALUE)?/i.exec(b.tag), k = m ? b.tag.replace(m[0], '#') : b.tag;
    const o = g.get(k) || { tag: b.tag, id: ic.id, cname: ic.cname, label: nice(ic.label || b.label) };
    if (!m) o.v = b.value; else if (/^(ATT|ATK)/i.test(m[1])) o.a = b.value; else o.h = b.value;
    g.set(k, o);
  }
  const rows = [...g.values()].filter(o => !(/OLD_GOD|BLOODGEM|BLOOD_GEM/i.test(o.tag) && (o.a || 0) <= 1 && (o.h || 0) <= 1 && o.v == null)).map(o => {
    const val = o.v != null ? '+' + o.v : `+${o.a || 0}/+${o.h || 0}`;
    return `<div class="ct" ${o.id ? `data-card="${esc(o.id)}" data-cn="${esc(o.cname || '')}"` : ''} data-name="${esc(o.label)}" data-tip="Raw tag: ${esc(o.tag)}">${o.id ? th(o.id, { name: o.label, cname: o.cname }) : `<span class="ic">${(EMO.find(e => e[0].test(o.label)) || [0, '✦'])[1]}</span>`}<span>${esc(o.label)}</span><b>${val}</b></div>`;
  });
  const em = new Map();
  for (const e of S.enchants.filter(e => WANT.test(e.id + ' ' + e.name + ' ' + e.text) && !/ooze|blood ?gem/i.test(e.name + ' ' + e.text))) {
    const ic = icons.find(x => x.re.test(e.id + ' ' + e.name + ' ' + e.text)), nm = nice((ic && ic.label) || e.name), o = em.get(nm) || { ic, nm, n: 0, a: 0, b: 0, hasN: false, tip: e.text }, k = e.nums || {};
    if (/refresh/i.test(e.id + e.name)) { o.n += k.BACON_FREE_REFRESH_COUNT || 0; o.hasN = true; }
    else if (k.TAG_SCRIPT_DATA_NUM_1) { o.a += k.TAG_SCRIPT_DATA_NUM_1; o.b += k.TAG_SCRIPT_DATA_NUM_2 || 0; o.hasN = 2; }
    else o.n += e.count;
    em.set(nm, o);
  }
  const ef = [...em.values()].filter(o => o.hasN === 2 || o.n > 0).map(({ ic, nm, n, a, b, hasN, tip }) => `<div class="ct" ${ic && ic.id ? `data-card="${esc(ic.id)}" data-cn="${esc(ic.cname || '')}"` : ''} data-name="${esc(nm)}" data-tip="${esc(tip)}">${ic && ic.id ? th(ic.id, { name: nm, cname: ic.cname }) : `<span class="ic">${(EMO.find(x => x[0].test(nm)) || [0, '✦'])[1]}</span>`}<span>${esc(nm)}</span><b>${hasN === 2 ? '+' + a + (b ? '/+' + b : '') : '×' + n}</b></div>`);
  const tg = sh.filter(i => i.tag && S.nums && (S.nums[i.tag] || 0) >= 1).map(i => `<div class="ct" ${i.id ? `data-card="${esc(i.id)}" data-cn="${esc(i.cname || '')}"` : ''} data-name="${esc(i.label)}">${i.id ? th(i.id, { name: i.label, cname: i.cname }) : '<span class="ic">💀</span>'}<span>${esc(i.label)}</span><b>+${S.nums[i.tag]}</b></div>`);
  return rows.concat(ef, tg).join('');
}
const diagBody = () => `<button class="chip" data-copy>Copy diagnostics</button><pre>${esc(JSON.stringify(S && S.diag, null, 2))}</pre>`;
function hovBody() {
  if (!S || !S.heroes.length) return WAIT;
  const hh = zhov != null && S.heroes[zhov] && !S.heroes[zhov].local ? S.heroes[zhov] : null, h = hh || S.heroes.find(x => x.pid === S.nextOpp);
  return h ? `<div class="dim">${hh ? 'Hovered in the leaderboard' : 'Next opponent'}</div>` + oppDetail(h) : '<p class="dim">No opponent yet.</p>';
}
const poolPinned = () => { ROWPIN = true; try { return poolBody(); } finally { ROWPIN = false; } };
function pinBody() {
  if (!cfg.pins.length) return '<p class="dim">No pinned card. Click 📌 on a card in Pool.</p>';
  const all = [...pool, ...spells, ...tw];
  return '<div class="list">' + cfg.pins.map(id => {
    const c = all.find(x => pinId(x.id) === id) || { id, name: id, races: [] }, hit = inShop(id);
    return `<div class="pinrow ${hit ? 'hit' : ''}">${row(c.id, { rc: RC[(c.races || [])[0] || 'NONE'], name: c.name, races: c.races })}<span class="ps">${hit ? 'IN TAVERN' : '—'}</span><button class="x" data-unpin="${esc(id)}" title="Unpin">✕</button></div>`;
  }).join('') + '</div>';
}
const pct = x => Math.round(x * 100);
function fightBody() {
  const f = S && S.fight; if (S && S.phase === 'combat' && (!f || !f.res)) return '<div class="dim">Combat: waiting for the first attack…</div>';
  if (!f || !f.res) return '';
  const r = f.res, fmt = l => l.length ? l.map(([d, p]) => `<span><b>${d}</b> <i>${pct(p)}%</i></span>`).join('') : '<span class="dim">—</span>';
  return `<div class="fbar"><i class="fw" style="width:${pct(r.win)}%">${r.win >= .08 ? 'Win ' + pct(r.win) + '%' : ''}</i><i class="ft" style="width:${pct(r.tie)}%">${r.tie >= .12 ? 'Draw ' + pct(r.tie) + '%' : ''}</i><i class="fl" style="width:${pct(r.loss)}%">${r.loss >= .08 ? 'Loss ' + pct(r.loss) + '%' : ''}</i></div>` +
    `<div class="fleg"><span class="w">Win <b>${pct(r.win)}%</b></span><span class="t">Draw <b>${pct(r.tie)}%</b></span><span class="l">Loss <b>${pct(r.loss)}%</b></span></div>` +
    `<div class="${r.unk && r.unk.length ? 'fwarn' : 'fok'}" title="Hero powers and trinkets are never included.">${r.unk && r.unk.length ? '⚠ Approximate · effect not modelled: ' + esc(r.unk.slice(0, 4).join(', ')) + (r.unk.length > 4 ? '…' : '') : '✓ Card effects modelled (no hero power / trinket)'}</div>` +
    (cfg.hideDmg ? '' : `<div class="fdm"><div><u>You deal</u>${fmt(r.dealt)}</div><div><u>You take</u>${fmt(r.taken)}</div></div>`);
}
const HIST = [ // keep only the 3 latest builds, newest first
  [43, 'History can be shown outside a game; Timewarp + tribe shows only that tribe\'s Timewarp minions'],
  [42, 'Windows support (log path, shortcuts, auto-hide, update); Windows package for friends'],
  [41, 'Layout presets (💾 in the main bar): save, apply, overwrite or delete window layout, opacity and themes'],
  ];
const histBody = () => '<div class="hist">' + HIST.map(([b, t]) => `<div class="hi"><b>Update v${b}</b><p>${esc(t)}</p></div>`).join('') + '</div>';
const R = { hist: histBody, pool: poolPinned, pin: pinBody, fight: fightBody, ctr: ctrBody, opp: oppBody, diag: diagBody };

// ---- Modules: draggable, resizable, collapsible; positions are saved.
const W = () => innerWidth, H = () => innerHeight;
const MODS = [
  ['dock', '', () => ({ x: W() / 2 - 230, y: 6 })],
  ['pool', 'Pool', () => ({ x: W() - 390, y: 60, w: 370, h: Math.min(H() - 120, 660) })],
  ['ctr', 'Counters', () => ({ x: W() - 650, y: 60, w: 250, h: 160 })],
  ['fight', 'Fight', () => ({ x: W() - 650, y: Math.max(60, H() - 190), w: 250, h: 150 })],
  ['pin', 'Pinned', () => ({ x: W() - 390 - 210, y: 60, w: 200, h: 200, vis: false })],
  ['opp', 'Opponents', () => ({ x: 10, y: 110, w: 290, h: Math.min(H() - 170, 560), vis: false })],
  ['cal', 'Zones', () => ({ x: W() / 2 - 150, y: 130, w: 300, h: 250, vis: false })],
  ['comps', 'Comps', () => ({ x: W() / 2 - 300, y: 90, w: 600, h: 600, vis: false })],
  ['hist', 'History', () => ({ x: W() / 2 - 180, y: 140, w: 360, h: 260, vis: false })],
  ['diag', 'Diagnostics', () => ({ x: W() / 2 - 200, y: 120, w: 400, h: 380, vis: false })]];
const FRAMEONLY = new Set(['ctr']);
const setOp = (m, id, v) => { if (FRAMEONLY.has(id)) { m.classList.add('fa'); m.style.opacity = 1; m.style.setProperty('--fo', v); } else m.style.opacity = v; };
const geom = id => ({ vis: true, ...MODS.find(m => m[0] === id)[2](), ...(cfg.mods[id] || {}) });
const setG = (id, p) => { cfg.mods[id] = { ...(cfg.mods[id] || {}), ...p }; save(); };
function build() {
  const st = $('#stage');
  for (const [id, title] of MODS) {
    const m = document.createElement('div'); m.className = 'mod ' + id; m.id = 'm-' + id;
    m.innerHTML = id === 'dock' ? '<div class="mh dockbar"></div>' :
      `<div class="mh"><span>${title}</span><span class="mb">${id === 'fight' ? '<button data-fdm title="Show / hide the damage dealt / taken odds">📊</button>' : ''}${id === 'comps' ? '<button data-w="back">◀</button><button data-w="reload">⟳</button><button data-w="open">↗</button>' : ''}${id === 'cal' ? '' : `<input type="range" class="mo" data-mo="${id}" min="25" max="100" title="Opacity of this module">`}<button data-mt="${id}" title="Theme of this module">🎨</button><button data-nh="${id}" title="Hide / show the title bar">⌃</button><button data-col="${id}">▾</button><button data-vis="${id}">✕</button></span></div><div class="mc"></div><i class="rz"></i>`;
    st.append(m);
  }
  const dk = document.createElement('div'); dk.id = 'dk'; dk.className = 'mod'; dk.dataset.dk = '1'; dk.hidden = true; dk.title = 'Show the main bar (' + MODK + 'D)'; dk.textContent = '☰'; st.append(dk);
}
const isIdle = () => !(S && S.isBG && !S.over);
let lastIdle = null;
function layout() {
  const dk = $('#dk'), dg = geom('dock'); dk.hidden = !cfg.dockHide; dk.style.left = dg.x + 'px'; dk.style.top = dg.y + 'px'; dk.dataset.theme = cfg.theme || 'tavern';
  for (const [id] of MODS) {
    const m = $('#m-' + id), g = geom(id);
    m.style.left = Math.max(0, Math.min(g.x, W() - 80)) + 'px'; m.style.top = Math.max(0, Math.min(g.y, H() - 34)) + 'px';
    if (id !== 'dock') { m.style.width = g.w + 'px'; m.style.height = g.col ? 'auto' : g.h + 'px'; }
    m.classList.toggle('col', !!g.col); m.hidden = id === 'dock' ? !!cfg.dockHide || !g.vis : !g.vis || (isIdle() && id !== 'pool' && id !== 'hist'); m.classList.toggle('nh', !!g.nh && id !== 'dock'); m.dataset.theme = g.theme || cfg.theme || 'tavern'; setOp(m, id, g.a ?? cfg.a);
    const mo = m.querySelector('.mo'); if (mo) mo.value = Math.round((g.a ?? cfg.a) * 100);
    if (id === 'comps' && g.vis && !wvOn) { wvOn = true; m.querySelector('.mc').innerHTML = '<webview id="wv" src="https://hsreplay.net/battlegrounds/comps/" partition="persist:hsr" useragent="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36" allowpopups></webview>'; }
  }
}
function dockHtml() {
  $('#m-dock .mh').innerHTML = '<b>BG</b>' + MODS.slice(1).map(m => `<button data-vis="${m[0]}" class="${geom(m[0]).vis ? 'on' : ''}">${m[1]}</button>`).join('') +
    `<button data-theme-btn title="Visual theme">🎨</button><button data-pre-btn title="Layout presets: save / load window layout, opacity, themes">💾</button><button data-upd class="upd ${upd.avail ? 'avail' : ''}" title="${esc(upd.error || 'Check for / install updates from GitHub')}">${upd.busy ? esc(upd.busy) : upd.avail ? '⬆ Update v' + upd.remote : upd.error ? '⚠ v' + (upd.local || '?') : 'v' + (upd.local || '?')}</button><button data-auto title="Auto-hide the overlay when Hearthstone is not the active app">${cfg.autoHide ? '🙈' : '👁'}</button><button data-dockhide title="Hide this bar (${MODK}D or the ☰ handle to bring it back)">⌃</button><button data-keep title="Give focus back to Hearthstone after a click (can switch apps)">${cfg.keep ? '🎯' : '⭕'}</button><button data-lock title="Lock / unlock layout">${cfg.lock ? '🔒' : '🔓'}</button><button data-reset title="Reset layout">↺</button>` +
    `<input type="range" id="op" min="30" max="100" value="${cfg.a * 100}" title="Panel opacity"><input type="range" id="sz" min="30" max="72" value="${cfg.th}" title="Image size"><button data-quit title="Quit">⏻</button><span id="st"></span>`;
}
function persist() {
  for (const [id] of MODS) {
    const m = $('#m-' + id); if (m.hidden) continue;
    const p = { x: m.offsetLeft, y: m.offsetTop }; if (id === 'hov') delete p.y; if (id !== 'dock' && !m.classList.contains('col')) { p.w = m.offsetWidth; p.h = m.offsetHeight; }
    cfg.mods[id] = { ...(cfg.mods[id] || {}), ...p };
  }
  save();
}
function render() {
  const r = document.documentElement.style; r.setProperty('--th', cfg.th + 'px'); r.setProperty('--a', cfg.a); document.documentElement.dataset.gt = cfg.theme || 'tavern';
  if (lastIdle !== isIdle()) { lastIdle = isIdle(); layout(); }
  for (const id in R) {
    const m = $('#m-' + id); if (m.hidden || m.classList.contains('col')) continue;
    const c = m.querySelector('.mc'), y = c.scrollTop; c.innerHTML = R[id](); c.scrollTop = y;
  }
  for (const [id] of MODS) { const m = $('#m-' + id); setOp(m, id, geom(id).a ?? cfg.a); m.dataset.theme = geom(id).theme || cfg.theme || 'tavern'; }
  drawZones(); drawLabels();
  const st = $('#st'); if (st) st.textContent = S && S.isBG && !S.over ? `T${Math.ceil(S.turn / 2)}` : 'no BG game';
}
const refresh = () => { if ($('#pv').hidden) render(); else pend = true; };

// ---- Click-through: the window ignores the mouse except over modules.
document.addEventListener('mousemove', e => {
  if (rs) { rs.m.style.width = Math.max(160, rs.w + e.clientX - rs.sx) + 'px'; rs.m.style.height = Math.max(70, rs.h + e.clientY - rs.sy) + 'px'; return; }
  if (drag) { const m = drag.m; m.style.left = Math.max(0, Math.min(e.clientX - drag.dx, W() - 80)) + 'px'; m.style.top = Math.max(0, Math.min(e.clientY - drag.dy, H() - 34)) + 'px'; return; }
  const on = !!e.target.closest('.mod'); if (on !== inter) { inter = on; api.interactive(on); }
}, true);
document.addEventListener('mousedown', e => {
  const rz = e.target.closest('.rz'); if (rz && !cfg.lock) { const m = rz.closest('.mod'); rs = { m, sx: e.clientX, sy: e.clientY, w: m.offsetWidth, h: m.offsetHeight }; e.preventDefault(); return; }
  const h = e.target.closest('.mh'); if (!h || cfg.lock || e.target.closest('button,input')) return;
  const m = h.closest('.mod'); drag = { m, dx: e.clientX - m.offsetLeft, dy: e.clientY - m.offsetTop }; e.preventDefault();
});
document.addEventListener('mousedown', e => { if (e.target.closest('.mod')) api.clicked(); if (!e.target.closest('input,textarea,webview')) e.preventDefault(); }, true);
document.addEventListener('mouseup', () => { drag = null; rs = null; persist(); });

// ---- Hover preview: shown once the image is loaded (hsbg.cards first), no frame.
const pv = $('#pv'), txt = (n, t) => `<div class="tx"><b>${esc(n)}</b><p>${esc(t)}</p></div>`;
function place(t) {
  const r = t.getBoundingClientRect(), w = pv.offsetWidth, h = pv.offsetHeight;
  let y = r.bottom + 6; if (y + h > H() - 4) y = r.top - h - 6; if (y < 4) y = Math.max(4, H() - h - 4);
  pv.style.left = Math.min(Math.max(4, r.left + r.width / 2 - w / 2), W() - w - 4) + 'px'; pv.style.top = y + 'px';
}
function showPv(t) {
  const id = t.dataset.card, name = t.dataset.name || '', tip = t.dataset.tip || '', my = ++seq;
  const text = () => { if (my !== seq) return; pv.className = 'txt'; pv.innerHTML = txt(name, tip || 'No image available'); pv.hidden = false; place(t); };
  if (!id) return text();
  const urls = previewUrls(id, t.dataset.cn); let i = 0;
  const next = () => {
    if (my !== seq) return; if (i >= urls.length) return text();
    const u = urls[i++], im = new Image();
    im.onload = () => {
      if (my !== seq) return; pv.className = 'img'; pv.replaceChildren(im); pv.hidden = false; place(t);
      const big = u.replace('/256x/', '/512x/'); if (big !== u) { const hi = new Image(); hi.onload = () => { if (my === seq) im.src = hi.src; }; hi.src = big; }
    };
    im.onerror = next; im.src = u;
  };
  next();
}
function hidePv() { seq++; clearTimeout(hovTimer); hov = null; pv.hidden = true; if (pend) { pend = false; render(); } }
document.addEventListener('mouseover', e => {
  const t = e.target.closest('[data-card],[data-name]'); if (t === hov) return;
  clearTimeout(hovTimer); if (!t) return hidePv(); hov = t; hovTimer = setTimeout(() => showPv(t), 70);
});
document.addEventListener('scroll', hidePv, true);
document.addEventListener('error', e => { const i = e.target; if (i.tagName !== 'IMG') return; if (i.dataset.alt) { i.src = i.dataset.alt; delete i.dataset.alt; } else i.classList.add('bad'); }, true);

// ---- Zones over the game's leaderboard: hovering a portrait shows that opponent (no clicks needed).
function drawZones() {
  const n = cfg.zshow ? Math.max(2, S && S.heroes.length || 8) : 0, z = cfg.zone, key = `${n}|${JSON.stringify(z)}|${W()}|${H()}|${cfg.zshow}`;
  if (key === zkey) return; zkey = key;
  document.querySelectorAll('.zone').forEach(x => x.remove());
  const sz = z.size * H();
  for (let i = 0; i < n; i++) {
    const d = document.createElement('div'); d.className = 'zone' + (cfg.zshow ? ' show' : ''); d.dataset.z = i; if (cfg.zshow) d.textContent = i + 1;
    Object.assign(d.style, { left: z.x * W() - sz * .6 + 'px', top: z.y * H() + i * z.step * H() - sz / 2 + 'px', width: sz * 1.2 + 'px', height: sz + 'px' });
    $('#stage').append(d);
  }
}
// Small permanent labels left of each opponent on the game's leaderboard: pseudo, + rating when above 10,000.
function drawLabels() {
  let box = $('#olab'); if (!box) { box = document.createElement('div'); box.id = 'olab'; $('#stage').append(box); }
  const hs = (S && S.isBG && !S.over && S.heroes) || [], z = cfg.zone, sz = z.size * H(), right = 0;
  const html = hs.map((h, i) => {
    if (h.local) return '';
    const nm = h.pname ? h.pname.replace(/#\d+$/, '') : '';
    if (!nm) return '';
    const r = h.mmr > 10000 ? ` <i>${Math.round(h.mmr)}</i>` : '';
    return `<div class="ol ${h.hp <= 0 ? 'dead' : ''}" style="left:${z.x * W()}px;top:${z.y * H() + i * z.step * H() - sz / 2 - 2}px">${esc(nm)}${r}</div>`;
  }).join('');
  if (box.dataset.k !== html) { box.dataset.k = html; box.innerHTML = html; }
  box.hidden = !!cfg.hideLabels;
}
function zoneShow() {
  const m = $('#m-hov'); if (!m || m.hidden || m.classList.contains('col')) return;
  m.querySelector('.mc').innerHTML = hovBody();
  if (zhov == null) return;
  // hovered row in the upper half -> panel goes to the bottom, and the other way round, so it never covers the hovered row or the game
  const zy = (cfg.zone.y + zhov * cfg.zone.step) * H(), hh = m.offsetHeight;
  m.style.top = Math.max(0, zy < H() / 2 ? H() - hh - 20 : 20) + 'px';
}
document.addEventListener('mouseover', e => { const z = e.target.closest('.zone'); if (z && +z.dataset.z !== zhov) { zhov = +z.dataset.z; zoneShow(); } });

// ---- Clicks
document.addEventListener('click', e => {
  const q = k => e.target.closest(`[${k}]`); let x, re = true;
  if ((x = q('data-vis'))) { setG(x.dataset.vis, { vis: !geom(x.dataset.vis).vis }); layout(); dockHtml(); renderCal(); }
  else if ((x = q('data-nh'))) { setG(x.dataset.nh, { nh: !geom(x.dataset.nh).nh }); layout(); }
  else if ((x = q('data-col'))) { setG(x.dataset.col, { col: !geom(x.dataset.col).col }); layout(); }
  else if ((x = q('data-pin'))) { const v = x.dataset.pin, i = cfg.pins.indexOf(v); i < 0 ? cfg.pins.push(v) : cfg.pins.splice(i, 1); save(); }
  else if ((x = q('data-unpin'))) { cfg.pins = cfg.pins.filter(v => v !== x.dataset.unpin); save(); }
  else if ((x = q('data-pre-btn'))) { const open = !!$('#pm'); themeMenu(null); if (open) $('#pm').remove(); else presetMenu(x); re = false; }
  else if ((x = q('data-pre-save'))) { const n = x.dataset.preSave || ('Preset ' + (Object.keys(cfg.presets || {}).length + 1)); cfg.presets = { ...(cfg.presets || {}), [n]: snapCfg() }; save(); presetMenu(null); re = false; }
  else if ((x = q('data-pre-del'))) { const c = { ...(cfg.presets || {}) }; delete c[x.dataset.preDel]; cfg.presets = c; save(); presetMenu(null); re = false; }
  else if ((x = q('data-pre-apply'))) { const pz = (cfg.presets || {})[x.dataset.preApply]; if (pz) { Object.assign(cfg, JSON.parse(JSON.stringify(pz))); save(); layout(); dockHtml(); render(); } $('#pm') && $('#pm').remove(); re = false; }
  else if ((x = q('data-theme-btn'))) { $('#pm') && $('#pm').remove(); themeMenu(x, ''); }
  else if ((x = q('data-mt'))) { themeMenu(x, x.dataset.mt); }
  else if ((x = q('data-set-theme'))) { const f = $('#tm').dataset.for; if (f) setG(f, { theme: x.dataset.setTheme || null }); else { cfg.theme = x.dataset.setTheme; save(); } themeMenu(null); layout(); }
  else if (q('data-upd')) { if (upd.avail) api.updRun(); else api.updCheck(); re = false; }
  else if (q('data-auto')) { cfg.autoHide = !cfg.autoHide; save(); api.autohide(cfg.autoHide); dockHtml(); }
  else if (q('data-fdm')) { cfg.hideDmg = !cfg.hideDmg; save(); }
  else if (q('data-dockhide')) { cfg.dockHide = true; save(); layout(); }
  else if (q('data-dk')) { cfg.dockHide = false; save(); layout(); }
  else if (q('data-keep')) { cfg.keep = !cfg.keep; save(); api.keep(cfg.keep); dockHtml(); }
  else if (q('data-lock')) { cfg.lock = !cfg.lock; save(); dockHtml(); }
  else if (q('data-reset')) { cfg.mods = {}; save(); layout(); dockHtml(); }
  else if (q('data-quit')) return api.quit();
  else if ((x = q('data-w'))) { const wv = $('#wv'); try { if (x.dataset.w === 'back') wv.goBack(); else if (x.dataset.w === 'reload') wv.reload(); else api.open(wv.getURL()); } catch {} re = false; }
  else if ((x = q('data-m'))) { const v = x.dataset.m; ui.cats.has(v) ? ui.cats.delete(v) : ui.cats.add(v); }
  else if ((x = q('data-t2'))) { const v = +x.dataset.t2; ui.tiers.has(v) ? ui.tiers.delete(v) : ui.tiers.add(v); }
  else if (q('data-clear')) { ui.cats.clear(); ui.tiers.clear(); }
  else if ((x = q('data-ex'))) { const p = x.dataset.ex, cur = ui.open[p] ?? (S && +p === S.nextOpp); ui.open[p] = !cur; }
  else if (q('data-dead')) { cfg.dead = !cfg.dead; save(); }
  else if (q('data-copy')) { navigator.clipboard.writeText(JSON.stringify(S && S.diag, null, 2)); re = false; }
  else re = false;
  if (re) render();
});
document.addEventListener('change', e => { const t = e.target; if (t.matches('[data-zshow]')) { cfg.zshow = t.checked; save(); drawZones(); return; } if (t.matches('[data-cap]')) cfg.cap = t.checked; else if (t.matches('[data-abs]')) cfg.hideAbsent = t.checked; else return; save(); render(); });
document.addEventListener('input', e => {
  if (e.target.id === 'op') cfg.a = e.target.value / 100; else if (e.target.id === 'sz') cfg.th = +e.target.value; else return;
  save(); render();
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.z) { cfg.zone[t.dataset.z] = +t.value; save(); drawZones(); }
  else if (t.dataset.mo) { setG(t.dataset.mo, { a: t.value / 100 }); setOp($('#m-' + t.dataset.mo), t.dataset.mo, t.value / 100); }
});
addEventListener('resize', () => layout());

api.onState(s => { if (S && s && s.turn < S.turn) ui.banned.clear(); S = s; refresh(); });
document.addEventListener('contextmenu', e => { const c = e.target.closest('[data-m]'); if (!c) return; e.preventDefault(); const v = c.dataset.m; if (/^(MINIONS|SPELLS|TWMIN|TWMAJ)$/.test(v)) return; ui.banned.has(v) ? ui.banned.delete(v) : ui.banned.add(v); render(); });
api.onUpdate(u => { upd = u; dockHtml(); });
api.onCmd(c => { if (c === 'dock') { cfg.dockHide = !cfg.dockHide; save(); layout(); } });
api.onPool(p => { pool = p.pool; spells = p.spells || []; tw = p.tw || []; imgs = p.imgs || {}; imgsByName = p.imgsByName || {}; refresh(); });
api.onIcons(i => { setIcons(i); refresh(); });
build(); layout(); dockHtml(); render(); renderCal(); api.keep(!!cfg.keep); api.autohide(!!cfg.autoHide);
api.init().then(d => { pool = d.pool; spells = d.spells || []; tw = d.tw || []; imgs = d.imgs || {}; imgsByName = d.imgsByName || {}; S = d.state; setIcons(d.icons || []); render(); });

// Row background takes the dominant colour of the card art's edge (e.g. Wrath Weaver -> blue), so the strip blends into the row.
const acCache = {};
function tintRows(root = document) {
  root.querySelectorAll('.mr:not([data-ac])').forEach(r => {
    r.dataset.ac = '1';
    const m = /url\((.*)\)/.exec(r.style.getPropertyValue('--bg')); if (!m) return;
    const u = m[1].replace(/^["']|["']$/g, '');
    const set = c => { if (c) r.style.setProperty('--ac', c); };
    if (acCache[u]) return set(acCache[u]);
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => { try {
      const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 16, 16);
      let R = 0, G = 0, B = 0, n = 0; const d = x.getImageData(0, 0, 16, 16).data;
      for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) if (i < 3 || i > 12 || j < 3 || j > 12) { const k = (j * 16 + i) * 4; if (d[k] + d[k + 1] + d[k + 2] > 690) continue; R += d[k]; G += d[k + 1]; B += d[k + 2]; n++; }
      if (!n) return; const col = `rgb(${Math.round(R / n * .55)},${Math.round(G / n * .55)},${Math.round(B / n * .55)})`; acCache[u] = col; set(col);
    } catch (e) {} };
    im.src = u;
  });
}
new MutationObserver(() => tintRows()).observe(document.body, { childList: true, subtree: true });

const PRESET_KEYS = ['theme', 'a', 'th', 'mods', 'zone', 'dockHide', 'hideDmg', 'hideAbsent'];
const snapCfg = () => JSON.parse(JSON.stringify(Object.fromEntries(PRESET_KEYS.filter(k => cfg[k] !== undefined).map(k => [k, cfg[k]]))));
function presetMenu(btn) { // btn = dock button to open under; null = refresh the open menu
  const old = $('#pm'); let left, top;
  if (btn) { const r = btn.getBoundingClientRect(); left = r.left; top = r.bottom + 6; } else if (old) { left = parseFloat(old.style.left); top = parseFloat(old.style.top); } else return;
  if (old) old.remove();
  const t = document.createElement('div'); t.id = 'pm'; t.className = 'mod'; t.dataset.theme = cfg.theme || 'tavern';
  const names = Object.keys(cfg.presets || {});
  t.innerHTML = names.map(n => `<div class="pr"><button data-pre-apply="${esc(n)}" title="Apply this layout">${esc(n)}</button><button data-pre-save="${esc(n)}" title="Overwrite with the current layout">💾</button><button data-pre-del="${esc(n)}" title="Delete">✕</button></div>`).join('') +
    `<button class="new" data-pre-save="">＋ Save current layout as a new preset</button>` + (names.length ? '' : '<p class="dim">No preset yet.</p>');
  t.style.left = Math.min(left, W() - 260) + 'px'; t.style.top = top + 'px'; t.style.opacity = 1;
  $('#stage').append(t);
}
function themeMenu(btn, target) {
  let t = $('#tm'); if (t) t.remove(); if (!btn) return;
  t = document.createElement('div'); t.id = 'tm'; t.className = 'mod'; t.dataset.for = target || ''; t.dataset.theme = cfg.theme || 'tavern';
  const cur = target ? geom(target).theme || '' : cfg.theme || 'tavern';
  t.innerHTML = (target ? `<button data-set-theme="" class="${cur ? '' : 'on'}"><i style="background:#888"></i>Default (global)</button>` : '') + THEMES.map(([id, n, g]) => `<button data-set-theme="${id}" class="${cur === id ? 'on' : ''}"><i style="background:${g}"></i>${n}</button>`).join('');
  const r = btn.getBoundingClientRect(); t.style.left = Math.min(r.left, W() - 170) + 'px'; t.style.top = r.bottom + 6 + 'px'; t.style.opacity = 1;
  $('#stage').append(t);
}
