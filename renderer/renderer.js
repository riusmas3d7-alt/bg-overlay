const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const NAMES = { MECHANICAL: 'Mech', ALL: 'All', NONE: 'Neutral' }, NFR = { MECHANICAL: 'Méca', ALL: 'Toutes', NONE: 'Neutre', BEAST: 'Bête', DEMON: 'Démon', DRAGON: 'Dragon', ELEMENTAL: 'Élémentaire', MURLOC: 'Murloc', NAGA: 'Naga', PIRATE: 'Pirate', QUILBOAR: 'Huran', UNDEAD: 'Mort-vivant', ABERRATION: 'Aberration' };
const isFr = () => typeof cfg !== 'undefined' && cfg.lang === 'fr';
const rn = r => (isFr() && NFR[r]) || NAMES[r] || r[0] + r.slice(1).toLowerCase();
let COMPS = [];
let lastDel = null, FR = null, SHARED = {}; // SHARED: presets shipped with updates (shared-presets.json) // French card data {byId, byEn}: [name, text]
const frLook = (id, name) => { if (!isFr() || !FR) return null; const b = String(id || '').replace(/_G$/, ''), n = String(name || '').toLowerCase(); return FR.byId[id] || FR.byId[b] || FR.byEn[n] || FR.byEn[n.replace(/^timewarped\s+/, '')] || null; };
const LN = (id, name) => { const f = frLook(id, name); return f ? f[0] : name; };
const loc = (id, o) => { o.cname = o.cname || o.name; const f = frLook(id, o.cname); if (f) { o.name = f[0]; if (o.tip && !o.tt && f[1]) o.tip = f[1]; } return o; };
const ORDER = ['ABERRATION', 'BEAST', 'DEMON', 'DRAGON', 'ELEMENTAL', 'MECHANICAL', 'MURLOC', 'NAGA', 'PIRATE', 'QUILBOAR', 'UNDEAD', 'ALL', 'NONE'];
const RC = { BEAST: '#4f9a3f', DEMON: '#8a3fb0', DRAGON: '#9b2c3c', ELEMENTAL: '#5fb8e6', MECHANICAL: '#d9b93a', MURLOC: '#2c4f9e', NAGA: '#3f9a9a', PIRATE: '#3d3c37', QUILBOAR: '#8a5a35', UNDEAD: '#36383f', ABERRATION: '#a2a39c', ALL: '#b8b8d0', NONE: '#8d8aa8' };
const KWI = { TAUNT: '🛡', DIVINE_SHIELD: '✨', POISONOUS: '☠', VENOMOUS: '☠', REBORN: '♻', WINDFURY: '💨', MEGA_WINDFURY: '💨', STEALTH: '👁' };
const TRIBE_TAG = [['MURLOC', 'MURLOC'], ['BEAST', 'BEAST'], ['MECH', 'MECHANICAL'], ['DEMON', 'DEMON'], ['DRAGON', 'DRAGON'], ['ELEMENTAL', 'ELEMENTAL'], ['PIRATE', 'PIRATE'], ['QUILBOAR', 'QUILBOAR'], ['NAGA', 'NAGA'], ['UNDEAD', 'UNDEAD'], ['ABERR', 'ABERRATION'], ['DEITY', 'ABERRATION']];
const HOST = 'https://art.hearthstonejson.com/v1/', art = id => `${HOST}256x/${id}.jpg`;
const renderUrls = id => { const f = x => `${HOST}render/latest/${isFr() ? 'frFR' : 'enUS'}/256x/${x}.png`; return /_G$/.test(id) ? [f(id), f(id.slice(0, -2))] : [f(id)]; };
const WAIT = '<p class="dim">Waiting for a Battlegrounds game…</p>';
const THEMES = [["tavern", "Tavern", "linear-gradient(90deg,#43301f,#8c6a47)"], ["arcane", "Arcane", "linear-gradient(90deg,#33194f,#b06cf0)"], ["slate", "Slate", "linear-gradient(90deg,#252d38,#566579)"], ["forest", "Forest", "linear-gradient(90deg,#243324,#5d7a48)"], ["ember", "Ember", "linear-gradient(90deg,#34201f,#c0583e)"], ["frost", "Frost", "linear-gradient(90deg,#1f3140,#4f8aa8)"], ["void", "Void", "linear-gradient(90deg,#000,#7fd0ff)"], ["dusk", "Dusk", "linear-gradient(90deg,#22223b,#5e6091)"]];
const DEF = { presets: {}, notes: '', theme: 'tavern', keep: false, zone: { x: .162, y: .19, step: .0872, size: .085 }, th: 46, cap: false, dead: false, lock: false, a: .92, mods: {} };
let upd = {};
let cfg = { ...DEF, mods: {} }, pool = [], spells = [], tw = [], imgs = {}, imgsByName = {}, icons = [], S = null;
let hov = null, hovTimer = 0, seq = 0, pend = false, drag = null, inter = false, wvOn = false, rs = null;
const ui = { banned: new Set(), cats: new Set(), tiers: new Set(), open: {} };
const nice = t => String(t || '').replace(/_/g, ' ').replace(/\(?\bDNT\b\)?/gi, '').replace(/\s+/g, ' ').trim().replace(/(^|\s)([a-z])/g, (m, a, b) => a + b.toUpperCase());
const MODK = /Mac/i.test(navigator.platform) ? '⌘⇧' : 'Ctrl+Shift+';
const EMO = [[/beast|goldrinn/i, '🐺'], [/gem/i, '🩸'], [/spell/i, '💍'], [/refresh|reroll/i, '🔄'], [/baller/i, '⚽'], [/deity/i, '👁️'], [/gooze|ooze/i, '🟢'], [/automaton/i, '⚙️'], [/extra gold/i, '💰']];
try { Object.assign(cfg, JSON.parse(localStorage.getItem('bgo3'))); } catch {}
if (cfg.mods && cfg.mods.hist && !cfg.mods.updates) { cfg.mods.updates = cfg.mods.hist; delete cfg.mods.hist; } // old 'History' (changelog) is now 'Updates'
const save = () => { try { localStorage.setItem('bgo3', JSON.stringify(cfg)); } catch {} };
const previewUrls = (id, cn) => { if (isFr()) return [...renderUrls(id), ...previewUrlsEn(id, cn)]; return previewUrlsEn(id, cn); };
const previewUrlsEn = (id, cn) => { const b = id.replace(/_G$/, ''), l = []; if (imgs[id]) l.push(imgs[id]); const bn = imgsByName[String(cn || '').toLowerCase()]; if (bn) l.push(bn); if (id !== b && imgs[b]) l.push(imgs[b]); return [...l, ...renderUrls(id)]; };
const alt = (id, cn) => { const a = /_G$/.test(id) ? (imgs[id] || art(id.slice(0, -2))) : imgs[id] || imgsByName[String(cn || '').toLowerCase()]; return a ? `data-alt="${a}"` : ''; };
const setIcons = l => { icons = l.map(i => ({ ...i, re: new RegExp(i.match, 'i') })); };
function iconFor(tag) { // configured icon, else a minion of the tribe named in the tag
  const i = icons.find(i => i.id && i.re.test(tag)); if (i) return i.id;
  const t = TRIBE_TAG.find(t => tag.toUpperCase().includes(t[0]));
  const m = t && pool.filter(m => m.races.includes(t[1])).sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name))[0];
  return m ? m.id : '';
}

// Thumbnail: oval portrait on a card-coloured backdrop, ATK/HP or cost badges. Hover shows the full card.
const th = (id, o = {}) => (loc(id, o), `<span class="th t${o.tier || 0} ${o.seen ? 'seen' : ''} ${o.gold ? 'g' : ''} ${o.hero ? 'hero' : ''}" style="--rc:${o.rc || '#8c6a47'}" data-card="${esc(id)}" data-name="${esc(o.name)}" data-cn="${esc(o.cname || o.name)}" data-tip="${esc(o.tip)}">` +
  `<span class="pt"><i class="bk" style="background-image:url(${art(id)})"></i><b class="fb">${esc(o.name)}</b><img loading="lazy" src="${art(id)}" ${alt(id, o.cname || o.name)} alt=""></span>` +
  `${o.kw ? `<u>${o.kw}</u>` : ''}${o.cost ? `<i class="c">${o.cost}</i>` : ''}${o.atk != null ? `<i class="a">${o.atk}</i><i class="h">${o.hp}</i>` : ''}</span>`);
const TB = { BEAST: 'B', DEMON: 'D', DRAGON: 'Dr', ELEMENTAL: 'E', MECHANICAL: 'M', MURLOC: 'Mu', NAGA: 'N', PIRATE: 'P', QUILBOAR: 'Q', UNDEAD: 'U', ABERRATION: 'A', ALL: '★' };
const dots = rs => (rs || []).map(r => `<i class="td" style="--rc:${RC[r] || ''}" title="${rn(r)}">${TB[r] || r[0]}</i>`).join('');
// Vertical list row: horizontal name on the left, card art strip on the right, hover = full card.
const row = (id, o = {}) => (o.cname = o.cname || o.name, o.name = String(o.name || '').replace(/^Timewarped\s+/i, ''), loc(id, o), `<div class="mr ${o.seen ? 'seen' : ''} ${o.gold ? 'g' : ''} " style="--rc:${o.rc || '#8c6a47'};--bg:url(${art(id)})" data-card="${esc(id)}" data-name="${esc(o.name)}" data-cn="${esc(o.cname || o.name)}" data-tip="${esc(o.tip)}">` +
  `${o.cost ? `<i class="c">${o.cost}</i>` : ''}<span class="nm">${esc(o.name)}</span>${o.st ? `<b class="sv">${o.st}</b>` : ''}${o.kw ? `<u>${o.kw}</u>` : ''}<i class="ar"></i></div>`);
const tierLogo = t => `<img class="tl" src="tiers/tier-${t}.png" alt="Tier ${t}" title="Tavern tier ${t}" draggable="false">`;
const tierBlock = (t, items) => `<div class="tier">${tierLogo(t)}</div><div class="list">${items}</div>`;
const byName = (a, b) => LN(a.id, a.name).localeCompare(LN(b.id, b.name), isFr() ? 'fr' : 'en');
const myTier = () => cfg.myTier && S && S.isBG && !S.over ? S.tavernTier || 0 : 0; // 🍺 toggle: current tavern tier, 0 when off or outside a game
const tierSel = () => myTier() ? new Set([myTier()]) : ui.tiers;
function byTier(items, fn, maxT, cmp = byName) {
  let h = '';
  const tiers = tierSel();
  for (let t = 1; t <= maxT; t++) { if (tiers.size && !tiers.has(t)) continue; const l = items.filter(m => m.tier === t).sort(cmp); if (l.length) h += tierBlock(t, l.map(fn).join('')); }
  return h;
}
const autoVis = r => r === 'ALL' || r === 'NONE' || !S || S.tribes.length !== 5 || S.tribes.includes(r);

function poolBody() {
  if (!pool.length) return '<p class="dim">Card data not loaded yet (see Diagnostics).</p>';
  const seen = new Set(S ? S.seen : []), maxT = 7, by = {};
  pool.forEach(m => (m.races.length ? m.races : ['NONE']).forEach(r => (by[r] = by[r] || []).push(m)));
  const races = [...ORDER.filter(r => by[r]), ...Object.keys(by).filter(r => !ORDER.includes(r))], tr = S ? S.tribes : [];
  const inGame = !!(S && S.isBG && !S.over), known = inGame && tr.length === 5, absent = r => known && r !== 'ALL' && r !== 'NONE' && !tr.includes(r); // tribes absent from the lobby are always hidden during a game
  const cats = [['MINIONS', 'Minions'], ['SPELLS', 'Spells'], ...races.filter(r => r !== 'NAGA' && !absent(r)).map(r => [r, rn(r)]), ['TWMIN', 'Warp T6'], ['TWMAJ', 'Warp T9']];
  const ICO = new Set(['MINIONS', 'SPELLS', 'BEAST', 'DEMON', 'DRAGON', 'ELEMENTAL', 'MECHANICAL', 'MURLOC', 'PIRATE', 'QUILBOAR', 'UNDEAD', 'ABERRATION', 'ALL', 'NONE', 'TWMIN', 'TWMAJ']); // icons in renderer/ico (the other tribes still use emojis)
  const TI = { MINIONS: '🃏', SPELLS: '✨', BEAST: '🐺', DEMON: '😈', DRAGON: '🐉', ELEMENTAL: '🔥', MECHANICAL: '⚙️', MURLOC: '🐟', NAGA: '🐍', PIRATE: '🏴‍☠️', QUILBOAR: '🐗', UNDEAD: '💀', ABERRATION: '👁️', TWMIN: '🕐', TWMAJ: '⏳' };
  const chip = (attr, v, l, on, x = '', rc = '') => `<span class="chip ${x} ${rc ? 'rcc' : ''} ${on ? 'on' : ''}" style="--rc:${rc}" ${attr}="${v}">${l}</span>`;
  const tiers = tierSel(), active = ui.cats.size || ui.tiers.size || cfg.myTier;
  const PAIR = { ALL: 'NONE', TWMIN: 'TWMAJ' }; // chip pairs that never wrap onto two lines
  const GRP = k => k === 'MINIONS' || k === 'SPELLS' ? 0 : k === 'ALL' || k === 'NONE' ? 2 : k === 'TWMIN' || k === 'TWMAJ' ? 3 : 1; // thin bars between: Minions/Spells | tribes | All/Neutral | warps
  const catChips = cats.map((c, i) => (i && GRP(cats[i - 1][0]) !== GRP(c[0]) ? '<span class="sep"></span>' : '') + (cats[i + 1] && PAIR[c[0]] === cats[i + 1][0] ? '<span class="twg' + (c[0] === 'TWMIN' ? ' seg' : '') + '">' : '') +
    chip('data-m', c[0], (ICO.has(c[0]) ? `<img class="ci cim" src="ico/${c[0]}.png" alt="">` : TI[c[0]] ? `<span class="ci">${TI[c[0]]}</span>` : '') + c[1], ui.cats.has(c[0]), (tr.includes(c[0]) ? 'seen' : '') + (ui.banned.has(c[0]) ? ' ban' : ''), RC[c[0]] || '') +
    (i && PAIR[cats[i - 1][0]] === c[0] ? '</span>' : '')).join('');
  let h = `<div class="chips">${catChips}</div>` +
    `<div class="chips">${[1, 2, 3, 4, 5, 6, 7].map(t => chip('data-t2', t, tierLogo(t), tiers.has(t), 'tc')).join('')}<span class="chip mt ${cfg.myTier ? 'on' : ''}" data-mytier title="Show only the cards of my tavern tier">🍺</span>${inGame ? '<span class="chip" data-boardtribe title="Select the tribe that is the majority on my board">🎯</span>' : ''}${inGame ? `<span class="chip" data-retribes title="Detect the tribes of this lobby again (they are sometimes wrong). The count shows how many of the 5 tribes are found.">🔄 ${known ? '5/5' : tr.length + '/5'}</span>` : ''}${active ? '<span class="chip" data-clear>✕ Clear</span>' : ''}</div>` +
    '<div class="fsepbar"></div>';
  const vis = races.filter(r => !absent(r) && !(inGame && !known && ui.banned.has(r))), allM = ui.cats.has('MINIONS');
  const list = ui.cats.size ? [...(allM ? vis : []), ...races.filter(r => ui.cats.has(r) && !(allM && vis.includes(r))), ...['SPELLS', 'TWMIN', 'TWMAJ'].filter(c => ui.cats.has(c))] : [...vis, 'SPELLS'];
  const spellRow = s => row(s.id, { rc: '#c8a24a', seen: seen.has(s.id), name: s.name, tip: s.text, cost: s.cost });
  const tierOk = c => !tiers.size || !c.tier || tiers.has(c.tier);
  const tierOnly = !ui.cats.size && tiers.size > 0; // only tiers picked: one list of all minions, not split by tribe
  if (tierOnly) {
    const u = new Map(); vis.forEach(r => (by[r] || []).forEach(m => { if (!u.has(m.id)) u.set(m.id, m); }));
    const ti = m => { const i = ORDER.indexOf(m.races.find(x => vis.includes(x)) || m.races[0] || 'NONE'); return i < 0 ? 99 : i; }, byTribe = (a, b) => ti(a) - ti(b) || byName(a, b);
    h += '<h3 style="--rc:#b8b8d0">Minions</h3>' + (byTier([...u.values()], m => row(m.id, { rc: RC[m.races.find(x => vis.includes(x)) || m.races[0] || 'NONE'], seen: seen.has(m.id), name: m.name, tip: m.text, races: m.races }), maxT, byTribe) || '<p class="dim">Nothing found.</p>');
  }
  const raceSel = races.filter(r => ui.cats.has(r)), twPick = ui.cats.has('TWMIN') || ui.cats.has('TWMAJ'), twByTribe = twPick && raceSel.length > 0; // Timewarp + tribe(s): only Timewarp minions of that tribe
  const sel = twByTribe ? [] : list.filter(c => races.includes(c)), merge = !allM && ui.cats.size && sel.length >= 2;
  if (merge) { // several tribes picked: one combined list (union), each minion once, sorted by tier
    const u = new Map(); sel.forEach(r => (by[r] || []).forEach(m => u.set(m.id, m)));
    const body = byTier([...u.values()], m => row(m.id, { rc: RC[m.races.find(x => sel.includes(x)) || m.races[0] || 'NONE'], seen: seen.has(m.id), name: m.name, tip: m.text, races: m.races }), maxT);
    h += `<h3 style="--rc:#b8b8d0">${sel.map(rn).join(' + ')}</h3>` + (body || '<p class="dim">Nothing found.</p>');
  }
  for (const c of list) {
    if ((merge && sel.includes(c)) || (twByTribe && races.includes(c)) || (tierOnly && races.includes(c))) continue;
    if (c === 'SPELLS') h += '<h3 style="--rc:#c8a24a">Spells</h3>' + (spells.length ? byTier(spells, spellRow, 7, (a, b) => a.cost - b.cost || byName(a, b)) : '<p class="dim">No spell data.</p>');
    else if (c === 'TWMIN' || c === 'TWMAJ') {
      const per = c === 'TWMIN' ? 'minor' : 'major', l = tw.filter(x => x.period === per && tierOk(x) && (!twByTribe || (x.kind === 'minion' && (x.races || []).some(r => r === 'ALL' || raceSel.includes(r))))).sort((a, b) => a.cost - b.cost || byName(a, b));
      const part = (k, t, fn) => { const x = l.filter(y => y.kind === k); return x.length ? `<div class="sub">${t}</div><div class="list">${x.map(fn).join('')}</div>` : ''; };
      h += `<h3 style="--rc:${c === 'TWMIN' ? '#6ad0e8' : '#f0a050'}">${c === 'TWMIN' ? 'Minor Timewarp (turn 6)' : 'Major Timewarp (turn 9)'}${twByTribe ? ' · ' + raceSel.map(rn).join(' + ') : ''}</h3>` +
        (part('minion', 'Minions', m => row(m.id, { rc: RC[(m.races || []).find(r => raceSel.includes(r)) || m.races[0] || 'NONE'], seen: seen.has(m.id), name: m.name, tip: m.text, cost: m.cost, races: m.races })) + (twByTribe ? '' : part('spell', 'Spells', spellRow)) || '<p class="dim">Nothing found.</p>');
    } else { const body = byTier(by[c] || [], m => row(m.id, { rc: RC[m.races[0] || 'NONE'], seen: seen.has(m.id), name: m.name, tip: m.text, races: m.races }), maxT); if (body || !tiers.size) h += `<h3 style="--rc:${RC[c] || ''}">${rn(c)}</h3>` + body; }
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
  return `<div class="top">${th(h.cardId, { hero: 1, name: h.name })}<div class="who"><b>#${h.place} ${esc(nm || LN(h.cardId, h.name))}</b>` +
    `<div class="dim">${nm ? esc(LN(h.cardId, h.name)) + ' · ' : ''}${ratingLine(h)}</div><div class="st"><span class="hp">♥ ${h.hp}</span>${h.armor ? `<span>🛡 ${h.armor}</span>` : ''}<span class="tv">Tavern ${h.tier || '?'}</span></div></div></div>` +
    (h.board ? `<div class="dim">Last fight · round ${Math.ceil(h.board.turn / 2)} · power ${h.power}</div><div class="list">${h.board.minions.map(m => row(m.id, { rc: RC[m.races[0] || 'NONE'], gold: m.golden, name: m.name, st: `${m.atk}/${m.health}`, kw: m.kw.map(k => KWI[k]).join(''), tip: m.races.map(rn).join(' / '), tt: 1 })).join('')}</div>` : '<div class="dim">No fight recorded yet.</div>');
}
function oppBody() {
  if (!S || !S.heroes.length) return WAIT;
  const l = S.heroes.filter(h => !h.local && !(cfg.dead && h.hp <= 0));
  return `<button class="chip ${cfg.dead ? 'on' : ''}" data-dead>Hide eliminated</button>` + l.map(h => {
    const next = h.pid === S.nextOpp, open = ui.open[h.pid] ?? next;
    return `<div class="opp ${next ? 'next' : ''} ${h.hp <= 0 ? 'dead' : ''}"><div class="top" data-ex="${h.pid}">${th(h.cardId, { hero: 1, name: h.name })}<div class="who"><b>#${h.place} ${esc(h.pname ? h.pname.replace(/#\d+$/, '') : LN(h.cardId, h.name))}</b><div class="dim">${h.pname ? esc(LN(h.cardId, h.name)) + ' · ' : ''}${ratingLine(h)}</div>` +
      `<div class="st"><span class="hp">♥ ${h.hp}</span>${h.armor ? `<span>🛡 ${h.armor}</span>` : ''}<span class="tv">Tavern ${h.tier || '?'}</span>${next ? '<span class="nx">⚔ next</span>' : ''}</div></div><span class="dim">${open ? '▾' : '▸'}</span></div>` +
      (open ? (h.board ? `<div class="dim">Round ${Math.ceil(h.board.turn / 2)} · board power ${h.power}</div><div class="list">${h.board.minions.map(m => row(m.id, { rc: RC[m.races[0] || 'NONE'], gold: m.golden, name: m.name, st: `${m.atk}/${m.health}`, kw: m.kw.map(k => KWI[k]).join(''), tip: m.races.map(rn).join(' / '), tt: 1 })).join('')}</div>` : '<div class="dim">No fight recorded yet.</div>') : '') + '</div>';
  }).join('') || '<p class="dim">No opponents to show.</p>';
}
const WANT = /free refresh|baller|gooze|ooze|automaton|blood gem|tavern spell|beast|goldrinn|BG25_011|undead.*(attack|atk)/i;
let ctrRaw = '';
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
  const GEM = /BLOODGEM|BLOOD_GEM/i; // the Blood gem tag counts the bonus above the base +1/+1: the game shows tag + 1, and it only matters once it is above +1/+1
  const kept = [...g.values()].filter(o => !(/OLD_GOD/i.test(o.tag) && (o.a || 0) <= 1 && (o.h || 0) <= 1 && o.v == null) && !(GEM.test(o.tag) && (o.a || 0) <= 0 && (o.h || 0) <= 0 && o.v == null));
  let ta = 0, th_ = 0, tn = 0;
  for (const o of kept) if (o.v == null) { const gem = GEM.test(o.tag) ? 1 : 0; ta += (o.a || 0) + gem; th_ += (o.h || 0) + gem; tn++; }
  const total = false && tn > 1 && (ta > 0 || th_ > 0) ? `<div class="ct tot" data-name="Tavern total" data-tip="Sum of all the attack/health bonuses above (Blood gem, Elemental, ...)"><span class="ic">🍺</span><span>Tavern total</span><b>+${ta}/+${th_}</b></div>` : '';
  const rows = kept.map(o => {
    const gem = GEM.test(o.tag) && o.v == null ? 1 : 0, val = o.v != null ? (/automaton/i.test(o.label + o.tag) ? '+' + (o.v + 1) * 4 + '/+' + (o.v + 1) * 2 : '+' + o.v) : `+${(o.a || 0) + gem}/+${(o.h || 0) + gem}`;
    return `<div class="ct" ${o.id ? `data-card="${esc(o.id)}" data-cn="${esc(o.cname || '')}"` : ''} data-name="${esc(o.label)}" data-tip="Raw tag: ${esc(o.tag)}" title="${esc('Raw tag: ' + o.tag + ' a=' + o.a + ' h=' + o.h + ' v=' + o.v)}">${o.id ? th(o.id, { name: o.label, cname: o.cname }) : `<span class="ic${/spell/i.test(o.label) ? ' ring' : ''}">${(EMO.find(e => e[0].test(o.label)) || [0, '✦'])[1]}</span>`}<span>${esc(o.label)}</span><b>${val}</b></div>`;
  });
  const em = new Map();
  for (const e of S.enchants.filter(e => WANT.test(e.id + ' ' + e.name + ' ' + e.text) && !/arcane.?knowledge/i.test(e.id + ' ' + e.name) && !/deity|old god|blood ?gem/i.test(e.name + ' ' + e.text))) {
    const ic = icons.find(x => x.re.test(e.id + ' ' + e.name + ' ' + e.text)), nm = nice((ic && ic.label) || e.name), o = em.get(nm) || { ic, nm, n: 0, a: 0, b: 0, hasN: false, tip: e.text, raw: [] }, k = e.nums || {}; o.raw.push([e.id, e.count, k]);
    if (/refresh/i.test(e.id + e.name)) { o.n += k.BACON_FREE_REFRESH_COUNT || 0; o.hasN = true; }
    else if (k.TAG_SCRIPT_DATA_NUM_1) { o.a += k.TAG_SCRIPT_DATA_NUM_1; o.b += k.TAG_SCRIPT_DATA_NUM_2 || 0; o.hasN = 2; }
    else o.n += e.count;
    em.set(nm, o);
  }
  for (const o of em.values()) if (/automaton/i.test(o.nm) && o.hasN === 2 && !o.b) { const n = o.a; o.a = 4 * (n + 1); o.b = 2 * (n + 1); } // same as the tag path: +4(n+1)/+2(n+1)
  for (const o of em.values()) if (/ooze/i.test(o.nm) && o.hasN === 2 && !o.b) { o.b = o.a + 1; o.a = 2 * o.b; } // the game counts the upgrades n: an Ooze gives +2(n+1)/+(n+1), so +2/+1, +4/+2 ... +12/+6 for n = 5
  const ef = [...em.values()].filter(o => (o.hasN === 2 || o.n > 0) && !(/ooze/i.test(o.nm) && o.hasN === 2 && o.a <= 1 && o.b <= 1)).map(({ ic, nm, n, a, b, hasN, tip, raw }) => `<div class="ct" ${ic && ic.id ? `data-card="${esc(ic.id)}" data-cn="${esc(ic.cname || '')}"` : ''} data-name="${esc(nm)}" data-tip="${esc(tip)}" title="${esc('Raw: ' + JSON.stringify(raw).slice(0, 400))}">${ic && ic.id ? th(ic.id, { name: nm, cname: ic.cname }) : `<span class="ic">${(EMO.find(x => x[0].test(nm)) || [0, '✦'])[1]}</span>`}<span>${esc(nm)}</span><b>${hasN === 2 ? '+' + a + (b ? '/+' + b : '') : '×' + n}</b></div>`);
  const tg = sh.filter(i => i.tag && S.nums && (S.nums[i.tag] || 0) >= 1).map(i => `<div class="ct" ${i.id ? `data-card="${esc(i.id)}" data-cn="${esc(i.cname || '')}"` : ''} data-name="${esc(i.label)}">${i.id ? th(i.id, { name: i.label, cname: i.cname }) : '<span class="ic">💀</span>'}<span>${esc(i.label)}</span><b>+${S.nums[i.tag]}</b></div>`);
  ctrRaw = [].concat(kept.map(o => `${o.label} | tag=${o.tag} | atk=${o.a} hp=${o.h} value=${o.v}`), [...em.values()].map(o => `${o.nm} | enchant raw=${JSON.stringify(o.raw)}`)).join('\n');
  return [].concat(rows, ef, tg).join('');
}
const diagBody = () => `<button class="chip" data-copy>Copy diagnostics</button><pre>${esc(JSON.stringify(S && S.diag, null, 2))}</pre>`;
const ansHtml = () => { const a = (cfg.asks || []).filter(x => x.ans || Date.now() - x.at < 864e5); return a.length ? '<div class="nans">' + (a.filter(x => x.ans).length > 1 ? '<div class="nclr" data-ansclr>🗑 Clear all answers</div>' : '') + a.map(x => `<div class="na ${x.ans ? 'got' : ''}"><div class="nq">❓ ${esc(x.q.slice(0, 160))}<span class="nx" data-ansdel="${x.n}" title="Remove">✕</span></div>${x.ans ? `<div class="nr">${esc(x.ans)}</div>` : '<div class="dim">Waiting for the answer…</div>'}</div>`).join('') + '</div>' : ''; };
const notesBody = () => `<div class="nwrap">${ansHtml()}<textarea id="notes" spellcheck="false" placeholder="Write the changes you want here…">${esc(cfg.notes || '')}</textarea><div class="nbar" style="flex-wrap:wrap"><div id="tokbox" hidden style="flex-basis:100%;display:flex;gap:4px"><input id="ghtok" type="password" class="gd" style="flex:1;width:auto" placeholder="GitHub token (Issues: read/write, this repo only)"><button class="chip" data-ntoksave>Save</button></div><button class="chip" data-ncopy title="Copy the notes to the clipboard">Copy</button><button class="chip" data-nclear title="Delete all the notes">🗑 Clear</button><button class="chip" data-ntok title="Paste a GitHub token once to send notes without leaving the game">🔑</button><button class="chip" data-nask title="Ask Claude a question instead of requesting an update: the answer shows up here and Notes lights up">?</button><button class="chip" data-nsend title="Send the notes to Claude (opens a prefilled GitHub issue: press Submit)">📨 Send</button><span class="dim" id="ns"></span></div></div>`;
const HIST = [ // keep only the 9 latest builds, newest first
  [165, 'Pool: Aberration now comes first in the tribe list (alphabetical order)'],
  [164, 'Opponent labels next to the leaderboard now show the rating (8,8 k) after the name; it was never displayed'],
  [163, 'Fix: tabs could open squeezed on the left of the screen; the layout is now recomputed when the window size changes'],
  [162, 'Fix: closing the overlay no longer triggers a looping "Object has been destroyed" error'],
  [161, 'Pool: when the tavern shows a tribe that the hero-selection banner reading did not find, the banner reading is dropped and the tribes learned from the tavern are used'],
  [160, 'Automaton counter shows attack and health (+n/+n) in every case, not only +n'],
  [159, 'Pool: new 🎯 button next to the beer selects the tribe that is the majority on your board'],
  [158, 'Automaton boost fixed: counts the base +4/+2, then +4/+2 per upgrade'],
  [157, 'Ooze boost fixed: +12/+6 after 5 upgrades (it showed +5/+2)'],
];
const histBody = () => '<div class="hist">' + [0, 3, 6].map(i => HIST.slice(i, i + 3)).filter(g => g.length).map(g => `<div class="hg"><div class="hgh">${isFr() ? 'Mises à jour' : 'Updates'} v${g[g.length - 1][0]}${g.length > 1 ? ' – v' + g[0][0] : ''}</div><ul class="hl">` + g.map(([b, t]) => `<li>${esc(isFr() ? t : NOISS(t))}</li>`).join('') + '</ul></div>').join('') + `<div class="hgh"><button class="chip" data-copy title="Copy the game diagnostics (to send in a note)">📋 ${isFr() ? 'Copier les diagnostics' : 'Copy diagnostics'}</button></div></div>`;
const gamesBody = () => { const td = new Date().toDateString(), g = (cfg.games || []).filter(x => new Date(x.t).toDateString() === td), fr = isFr(); // only today's games are listed (older ones stay stored)
  if (!g.length) return `${''}<p class="dim">${fr ? 'Aucune partie aujourd\'hui. Elles apparaissent ici à la fin de chaque partie.' : 'No game today. They appear here when a game ends.'}</p>`;
  const avg = g.reduce((s, x) => s + (x.place || 0), 0) / g.filter(x => x.place).length || 0, t4 = g.filter(x => x.place && x.place <= 4).length, tot = g.reduce((s, x) => s + (+x.delta || 0), 0), hasD = g.some(x => x.delta !== '' && x.delta != null);
  return `${cfg.my && cfg.my.rating ? `<div class="gsum">${fr ? 'Cote actuelle' : 'Current rating'} <b>${cfg.my.rating}</b> · #${cfg.my.rank} (${esc(cfg.my.name)})</div>` : cfg.my && cfg.my.none ? `<div class="gsum">${fr ? 'Pseudo introuvable au classement (' : 'Not in the leaderboard ('}${esc(cfg.my.name)}${fr ? ') : cote à saisir à la main.' : '): enter the rating change by hand.'}</div>` : ''}<div class="gsum">${g.length} ${fr ? 'parties' : 'games'} · ${fr ? 'placement moyen' : 'avg placement'} <b>${avg.toFixed(1)}</b> · top 4 <b>${Math.round(t4 / g.filter(x => x.place).length * 100 || 0)}%</b>${hasD ? ` · ${fr ? 'cote' : 'rating'} <b class="${tot >= 0 ? 'gp' : 'gm'}">${tot > 0 ? '+' : ''}${tot}</b>` : ''}</div>` +
    g.map(x => `<div class="gg"><div class="gr"><span class="gar" ${x.board && x.board.length ? `data-gex="${x.t}" title="${fr ? 'Composition finale' : 'Final board'}"` : ''}>${x.board && x.board.length ? ((ui.gopen || {})[x.t] ? '▾' : '▸') : ''}</span><span class="dim gdt">${new Date(x.t).toLocaleString(fr ? 'fr-FR' : 'en-GB', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span><span class="gh">${esc(LN(x.cardId, x.hero))}</span><b class="gpl ${x.place && x.place <= 4 ? 'top' : 'low'}">#${x.place || '?'}</b><input class="gd" type="number" data-gi="${x.t}" value="${x.delta ?? ''}" placeholder="${x.inc && (x.delta === '' || x.delta == null) ? (fr ? 'inclus ↑' : 'incl. ↑') : x.r0 && (x.delta === '' || x.delta == null) && Date.now() - x.t < 6 * 36e5 ? '⏳' : fr ? 'cote ±' : 'rating ±'}" title="${fr ? 'Cote gagnée / perdue (à saisir)' : 'Rating gained / lost (type it in)'}"><button class="gx" data-gdel="${x.t}" title="Delete">✕</button></div>${(ui.gopen || {})[x.t] && x.board && x.board.length ? `<div class="gbd" style="--n:${Math.max(x.board.length, 4)}">${x.board.map(m => `<span class="gmn">${th(m.id, { name: m.name, gold: m.g, tier: m.t })}<span class="gst"><b class="ga">${m.a}</b><b class="gh2">${m.h}</b></span></span>`).join('')}</div>` : ''}</div>`).join(''); };
const normN = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
let _pp = null, _pi = null; // comps list cards by id (core) or by English name (add-ons, as read from the HSReplay detail pages)
const cardOf = e => { if (_pp !== pool) { _pp = pool; const id = new Map(), nm = new Map(); pool.forEach(m => { id.set(m.id, m); id.set(String(m.id).replace(/_G$/, ''), m); const k = normN(m.name); if (!nm.has(k) || !/_G$/.test(m.id)) nm.set(k, m); }); _pi = { id, nm }; } return _pi.id.get(e) || _pi.nm.get(normN(e)); };
function compsBody() { // compositions copied from Firestone (comps.json): core and add-on cards matched to the pool by card id
  if (!pool.length) return '<p class="dim">Card data not loaded yet (see Diagnostics).</p>';
  const seen = new Set(S ? S.seen : []), tr = S ? S.tribes : [], known = !!(S && S.isBG && !S.over && tr.length === 5), fr = isFr();
  const DF = { Easy: 'Facile', Medium: 'Moyen', Hard: 'Difficile' };
  let h = '', miss = 0;
  const list = ids => { const ms = [], s = new Set(); for (const id of ids) { const m = cardOf(id); if (m && !s.has(m.id)) { s.add(m.id); ms.push(m); } else if (!m) miss++; } return ms.sort((a, b) => a.tier - b.tier || byName(a, b)); };
  const rows = ms => `<div class="list">${ms.map(m => row(m.id, { rc: RC[m.races[0] || 'NONE'], seen: seen.has(m.id), name: m.name, tip: m.text, races: m.races })).join('')}</div>`;
  const groups = new Map(), DC = { Easy: 'e', Medium: 'm', Hard: 'h' };
  for (const c of COMPS) {
    if (known && c.tribe && c.tribe !== 'ALL' && !tr.includes(c.tribe)) continue;
    const core = list(c.core || []), add = list(c.addon || []).filter(m => !core.some(k => k.id === m.id));
    if (!core.length && !add.length) continue;
    const k = 'c:' + c.name, open = ui.open[k] ?? false, rt = c.rating || '?';
    let s = `<div class="cg" style="--rc:${RC[c.tribe] || '#b8b8d0'}"><div class="h3c" data-cx="${esc(k)}" style="--rc:${RC[c.tribe] || '#b8b8d0'}">${c.core && c.core[0] ? `<span class="ki" style="background-image:url(${art(c.core[0])})"></span>` : ''}<span class="cn">${esc(fr && c.fr ? c.fr : c.name)}</span><span class="cv">${open ? '▾' : '▸'}</span></div>`;
    if (open) s += `<div class="cbody"><div class="dim">${fr ? 'Cartes clés' : 'Core cards'}</div>${rows(core)}${add.length ? `<div class="dim">${fr ? 'Cartes complémentaires' : 'Add-on cards'}</div>${rows(add)}` : ''}</div>`;
    s += '</div>';
    groups.set(rt, (groups.get(rt) || '') + s);
  }
  for (const [rt, s] of groups) h += `<div class="tg"><div class="tl t${esc(rt)}">${esc(rt)}</div><div class="tb">${s}</div></div>`;
  return h || '<p class="dim">Nothing found.</p>';
}
const poolTabs = () => `<div class="ptabs"><span class="ptab ${cfg.poolTab === 'comps' ? '' : 'on'}" data-ptab="pool">Pool</span><span class="ptab ${cfg.poolTab === 'comps' ? 'on' : ''}" data-ptab="comps">Comps</span></div>`;
const R = { updates: histBody, games: gamesBody, pool: () => poolTabs() + (cfg.poolTab === 'comps' ? compsBody() : poolBody()), notes: notesBody, ctr: ctrBody, opp: oppBody, diag: diagBody };

// ---- Modules: draggable, resizable, collapsible; positions are saved.
const W = () => innerWidth, H = () => innerHeight;
const MODS = [
  ['dock', '', () => ({ x: W() / 2 - 230, y: 6 })],
  ['pool', 'Pool', () => ({ x: W() - 390, y: 60, w: 370, h: Math.min(H() - 120, 660) })],
  ['ctr', 'Counters', () => ({ x: W() - 650, y: 60, w: 250, h: 160 })],
  ['opp', 'Opponents', () => ({ x: 10, y: 110, w: 290, h: Math.min(H() - 170, 560), vis: false })],
  ['notes', 'Notes', () => ({ x: W() / 2 - 170, y: 160, w: 340, h: 290, vis: false })],
  ['games', 'History', () => ({ x: W() / 2 - 190, y: 130, w: 380, h: 320, vis: false })],
  ['updates', 'Updates', () => ({ x: W() / 2 - 180, y: 140, w: 360, h: 260, vis: false })],
  ['diag', 'Diagnostics', () => ({ x: W() / 2 - 200, y: 120, w: 400, h: 380, vis: false })]];
const FRAMEONLY = new Set(['ctr']);
const CTRCOLORS = [['', 'Default', '#888'], ['#ffffff', 'White', '#fff'], ['#111111', 'Black', '#111'], ['#ffd84a', 'Yellow', '#ffd84a'], ['#ff9a3c', 'Orange', '#ff9a3c'], ['#ff5a5a', 'Red', '#ff5a5a'], ['#ff7ad9', 'Pink', '#ff7ad9'], ['#c58cff', 'Purple', '#c58cff'], ['#5ab4ff', 'Blue', '#5ab4ff'], ['#4ff0e0', 'Cyan', '#4ff0e0'], ['#6dff7a', 'Green', '#6dff7a']];
// The main bar and the Pool always use the Void theme; the other windows keep their own or the global one.
const themeOf = id => id === 'dock' || id === 'pool' ? 'void' : geom(id).theme || cfg.theme || 'tavern';
// Boost text colour, and the Counters "ignore the mouse" mode (no hover at all, the game underneath gets the mouse)
const ctrStyle = m => { const c = cfg.ctrColor || ''; m.classList.toggle('tc', !!c); if (c) m.style.setProperty('--ctrc', c); else m.style.removeProperty('--ctrc'); m.classList.toggle('pt', !!cfg.ctrPass); const gb = m.querySelector('[data-ctrpt]'); if (gb) gb.classList.toggle('on', !!cfg.ctrPass); };
const setOp = (m, id, v) => { if (FRAMEONLY.has(id)) { m.classList.add('fa'); m.classList.toggle('ghost', v <= .04); m.style.opacity = 1; m.style.setProperty('--fo', v); } else m.style.opacity = v; };
const geom = id => ({ vis: true, ...MODS.find(m => m[0] === id)[2](), ...(cfg.mods[id] || {}) });
let gFit = 0; // set when a History game is opened or closed: the window then grows (or goes back) to show everything
function fitGames() {
  const m = $('#m-games'), c = m && m.querySelector('.mc'); if (!m || !c) return;
  const g = geom('games'), open = Object.values(ui.gopen || {}).some(Boolean);
  if (open) { if (ui.gh0 == null) ui.gh0 = g.h; const need = c.scrollHeight + (m.offsetHeight - c.clientHeight) + 4, max = Math.max(120, H() - g.y - 8); if (need > g.h) { setG('games', { h: Math.min(need, max) }); layout(); } }
  else if (ui.gh0 != null) { setG('games', { h: ui.gh0 }); ui.gh0 = null; layout(); }
}
const setG = (id, p) => { cfg.mods[id] = { ...(cfg.mods[id] || {}), ...p }; save(); };
function build() {
  const st = $('#stage');
  for (const [id, title] of MODS) {
    const m = document.createElement('div'); m.className = 'mod ' + id; m.id = 'm-' + id;
    m.innerHTML = id === 'dock' ? '<div class="mh dockbar"></div>' :
      `<div class="mh"><span>${title}</span><span class="mb">${id === 'ctr' ? '<button data-ctrc title="Text colour of the boosts">🖌</button><button data-ctrcp title="Copy the raw tag names and values shown here">📋</button><button data-ctrpt title="Counters: block hovering (the mouse goes through to the game)">👻</button>' : ''}${id === 'cal' ? '' : `<input type="range" class="mo" data-mo="${id}" min="${id === 'ctr' ? 0 : 25}" max="100" title="Opacity of this module">`}${id === 'pool' ? '' : `<button data-mt="${id}" title="Theme of this module">🎨</button>`}<button data-nh="${id}" title="Hide / show the title bar">⌃</button><button data-col="${id}">▾</button><button data-vis="${id}">✕</button></span></div><div class="mc"></div><i class="rz"></i>`;
    st.append(m);
  }
  const dk = document.createElement('div'); dk.id = 'dk'; dk.className = 'mod'; dk.dataset.dk = '1'; dk.hidden = true; dk.title = 'Show the main bar (' + MODK + 'D)'; dk.textContent = '☰'; st.append(dk);
}
const isIdle = () => !(S && S.isBG && !S.over);
let lastIdle = null;
let lastWH = '';
function layout() {
  lastWH = W() + 'x' + H();
  document.documentElement.style.setProperty('--gr', String((cfg.tex ?? 100) / 100));
  const dk = $('#dk'), dg = geom('dock'); dk.hidden = !cfg.dockHide; dk.style.left = dg.x + 'px'; dk.style.top = dg.y + 'px'; dk.dataset.theme = 'void';
  for (const [id] of MODS) {
    const m = $('#m-' + id), g = geom(id);
    m.style.left = Math.max(0, Math.min(g.x, W() - 80)) + 'px'; m.style.top = Math.max(0, Math.min(g.y, H() - 34)) + 'px';
    if (id !== 'dock') { m.style.width = g.w + 'px'; const fit = id === 'pool' && cfg.poolTab === 'comps'; m.style.height = g.col || fit ? 'auto' : g.h + 'px'; m.style.maxHeight = fit && !g.col ? g.h + 'px' : ''; }
    m.classList.toggle('col', !!g.col); m.hidden = id === 'dock' ? !!cfg.dockHide || !g.vis : id === 'diag' || !g.vis || (id === 'games' && !isIdle()) || (id === 'ctr' && isIdle()); m.classList.toggle('nh', !!g.nh && id !== 'dock'); m.dataset.theme = themeOf(id); setOp(m, id, g.a ?? cfg.a); if (id === 'ctr') ctrStyle(m);
    const mo = m.querySelector('.mo'); if (mo) mo.value = Math.round((g.a ?? cfg.a) * 100);
  }
}
function dockHtml() {
  $('#m-dock .mh').innerHTML = '<b>BG</b>' + MODS.slice(1).filter(m => m[0] !== 'diag' && (m[0] !== 'ctr' || !isIdle()) && (m[0] !== 'games' || isIdle())).map(m => `<button data-vis="${m[0]}" class="${geom(m[0]).vis ? 'on' : ''}${m[0] === 'notes' && (cfg.asks || []).some(a => a.ans && !a.seen) ? ' hl' : ''}">${m[1]}</button>`).join('') +
    `<button data-lang title="Language / Langue">${isFr() ? '🇫🇷' : '🇬🇧'}</button><button data-theme-btn title="Visual theme">🎨</button><button data-pre-btn title="Layout presets: save / load window layout, opacity, themes">💾</button><button data-upd class="upd ${upd.avail ? 'avail' : ''}" title="${esc(upd.error || 'Check for / install updates from GitHub')}">${upd.busy ? esc(upd.busy) : upd.avail ? '⬆ Update v' + upd.remote : upd.error ? '⚠ v' + (upd.local || '?') : 'v' + (upd.local || '?')}</button><button data-auto title="Auto-hide the overlay when Hearthstone is not the active app">${cfg.autoHide ? '🙈' : '👁'}</button><button data-dockhide title="Hide this bar (${MODK}D or the ☰ handle to bring it back)">⌃</button><button data-lock title="Lock / unlock layout">${cfg.lock ? '🔒' : '🔓'}</button><button data-reset title="Restart the overlay">↺</button>` +
    `<input type="range" id="op" min="30" max="100" value="${cfg.a * 100}" title="Panel opacity"><input type="range" id="sz" min="30" max="72" value="${cfg.th}" title="Image size"><button data-quit title="Quit">⏻</button><span id="st"></span>`;
}
function persist() {
  for (const [id] of MODS) {
    const m = $('#m-' + id); if (m.hidden) continue;
    const p = { x: m.offsetLeft, y: m.offsetTop }; if (id === 'hov') delete p.y; if (id !== 'dock' && !m.classList.contains('col')) { p.w = m.offsetWidth; if (!(id === 'pool' && cfg.poolTab === 'comps' && m.style.height === 'auto')) p.h = m.offsetHeight; }
    cfg.mods[id] = { ...(cfg.mods[id] || {}), ...p };
  }
  save();
}
function render() {
  const r = document.documentElement.style; r.setProperty('--th', cfg.th + 'px'); r.setProperty('--a', cfg.a); document.documentElement.dataset.gt = cfg.theme || 'tavern';
  if (lastIdle !== isIdle()) { lastIdle = isIdle(); layout(); dockHtml(); }
  for (const id in R) {
    const m = $('#m-' + id); if (m.hidden || m.classList.contains('col')) continue;
    const c = m.querySelector('.mc'), y = c.scrollTop;
    if (id === 'notes') { if (!c.querySelector('#notes')) { c.innerHTML = R[id](); c.__ans = ansHtml(); } else { const a = ansHtml(); if (a !== c.__ans) { c.__ans = a; const o = c.querySelector('.nans'); if (o) o.remove(); const w = c.querySelector('.nwrap'); if (a && w) w.insertAdjacentHTML('afterbegin', a); } } const ns = c.querySelector('#ns'); if (ns) ns.textContent = upd.busy || (upd.avail ? 'v' + upd.remote + ' available — click Update' : upd.error ? 'update check failed' : ''); continue; }
    if (id === 'games' && c.contains(document.activeElement) && document.activeElement.classList.contains('gd')) continue;
    c.innerHTML = R[id](); c.scrollTop = y;
  }
  for (const [id] of MODS) { const m = $('#m-' + id); setOp(m, id, geom(id).a ?? cfg.a); m.dataset.theme = themeOf(id); }
  drawLabels();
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
// Small permanent labels left of each opponent on the game's leaderboard: pseudo, + rating when above 10,000.
function drawLabels() {
  let box = $('#olab'); if (!box) { box = document.createElement('div'); box.id = 'olab'; $('#stage').append(box); }
  const hs = (S && S.isBG && !S.over && S.heroes) || [], z = cfg.zone, sz = z.size * H(), right = 0;
  const html = hs.map((h, i) => {
    if (h.local) return '';
    const nm = h.pname ? h.pname.replace(/#\d+$/, '') : '';
    if (!nm) return '';
    const rt = h.mmr && h.mmr.rating, r = rt ? ` <i>${(rt / 1000).toFixed(1).replace('.', ',')} k</i>` : ''; // rating as the game leaderboard tools show it: 8,8 k
    return `<div class="ol ${h.hp <= 0 ? 'dead' : ''}" style="left:${z.x * W()}px;top:${z.y * H() + i * z.step * H() - sz / 2 - 2}px">${esc(nm)}${r}</div>`;
  }).join('');
  if (box.dataset.k !== html) { box.dataset.k = html; box.innerHTML = html; }
  box.hidden = !!cfg.hideLabels;
}

// ---- Clicks
document.addEventListener('click', e => {
  const q = k => e.target.closest(`[${k}]`); let x, re = true;
  if ((x = q('data-vis'))) { const gv = geom(x.dataset.vis); if (gv.vis && (gv.col || (gv.nh && gv.col))) setG(x.dataset.vis, { col: false, nh: false }); /* collapsed window: the dock button brings it back instead of hiding it */ else setG(x.dataset.vis, { vis: !gv.vis }); if (x.dataset.vis === 'notes' && !gv.vis && (cfg.asks || []).some(a => !a.seen)) { (cfg.asks || []).forEach(a => { a.seen = true; }); save(); } layout(); dockHtml(); if (x.dataset.vis === 'notes') setTimeout(render, 0); }
  else if ((x = q('data-nh'))) { setG(x.dataset.nh, { nh: !geom(x.dataset.nh).nh }); layout(); }
  else if ((x = q('data-col'))) { setG(x.dataset.col, { col: !geom(x.dataset.col).col }); layout(); }
  else if ((x = q('data-ncopy'))) { copyFlash(x, cfg.notes || ''); re = false; }
  else if ((x = q('data-nsend'))) { sendNotes(x); re = false; }
  else if ((x = q('data-nask'))) { askNotes(x); re = false; }
  else if (q('data-ansclr')) { cfg.asks = (cfg.asks || []).filter(a => !a.ans); save(); }
  else if ((x = q('data-ansdel'))) { cfg.asks = (cfg.asks || []).filter(a => String(a.n) !== x.dataset.ansdel); save(); }
  else if (q('data-ntok')) { const b = $('#tokbox'); if (b) b.hidden = !b.hidden; re = false; }
  else if (q('data-ntoksave')) { const v = ($('#ghtok').value || '').trim(); api.setToken(v).then(() => { hasTok = !!v; $('#ghtok').value = ''; const b = $('#tokbox'); if (b) b.hidden = true; const k = $('[data-ntok]'); if (k) k.classList.toggle('on', hasTok); }); re = false; }
  else if (q('data-nclear')) { cfg.notes = ''; save(); const ta = $('#notes'); if (ta) ta.value = ''; re = false; }
  else if ((x = q('data-retribes'))) { api.retribes(); x.textContent = '🔄 0/5'; re = false; }
  else if ((x = q('data-gex'))) { ui.gopen = ui.gopen || {}; ui.gopen[x.dataset.gex] = !ui.gopen[x.dataset.gex]; gFit = 1; }
  else if ((x = q('data-gdel'))) { cfg.games = (cfg.games || []).filter(g => String(g.t) !== x.dataset.gdel); save(); }
  else if (q('data-pre-new')) { const n = ($('#pn').value || '').trim() || ('Preset ' + (Object.keys(cfg.presets || {}).length + 1)); cfg.presets = { ...(cfg.presets || {}), [n]: snapCfg() }; save(); presetMenu(null); re = false; }
  else if (q('data-nupd')) { if (upd.avail) api.updRun(); else api.updCheck(); re = false; }
  else if ((x = q('data-pre-btn'))) { const open = !!$('#pm'); themeMenu(null); if (open) $('#pm').remove(); else presetMenu(x); re = false; }
  else if ((x = q('data-pre-save'))) { const n = x.dataset.preSave || ('Preset ' + (Object.keys(cfg.presets || {}).length + 1)); cfg.presets = { ...(cfg.presets || {}), [n]: snapCfg() }; save(); presetMenu(null); re = false; }
  else if ((x = q('data-pre-del'))) { const c = { ...(cfg.presets || {}) }; lastDel = { n: x.dataset.preDel, p: c[x.dataset.preDel] }; delete c[x.dataset.preDel]; cfg.presets = c; save(); presetMenu(null); re = false; }
  else if (q('data-pre-undo')) { if (lastDel) { cfg.presets = { ...(cfg.presets || {}), [lastDel.n]: lastDel.p }; lastDel = null; save(); presetMenu(null); } re = false; }
  else if ((x = q('data-pre-share'))) { const pz = (cfg.presets || {})[x.dataset.preShare]; if (pz) { const o = JSON.parse(JSON.stringify(pz)); delete o.notes; copyFlash(x, 'BGO-PRESET:' + btoa(unescape(encodeURIComponent(JSON.stringify({ n: x.dataset.preShare, p: o }))))); } re = false; }
  else if (q('data-pre-imp')) { try { const v = ($('#pi').value || '').trim().replace(/^BGO-PRESET:/, ''), d = JSON.parse(decodeURIComponent(escape(atob(v)))); if (!d || !d.n || !d.p) throw 0; delete d.p.notes; cfg.presets = { ...(cfg.presets || {}), [String(d.n).slice(0, 24)]: d.p }; save(); presetMenu(null); } catch { const i = $('#pi'); if (i) { i.value = ''; i.placeholder = isFr() ? 'Code invalide' : 'Invalid code'; } } re = false; }
  else if ((x = q('data-pre-take'))) { const pz = SHARED[x.dataset.preTake]; if (pz) { cfg.presets = { ...(cfg.presets || {}), [x.dataset.preTake]: JSON.parse(JSON.stringify(pz)) }; save(); presetMenu(null); } re = false; }
  else if ((x = q('data-pre-ash'))) { const pz = SHARED[x.dataset.preAsh]; if (pz) { const o = JSON.parse(JSON.stringify(pz)); delete o.notes; Object.assign(cfg, o); save(); layout(); dockHtml(); render(); } $('#pm') && $('#pm').remove(); re = false; }
  else if ((x = q('data-pre-apply'))) { const pz = (cfg.presets || {})[x.dataset.preApply]; if (pz) { Object.assign(cfg, JSON.parse(JSON.stringify(pz))); save(); layout(); dockHtml(); render(); } $('#pm') && $('#pm').remove(); re = false; }
  else if ((x = q('data-ctrc'))) { colorMenu(x); re = false; }
  else if ((x = q('data-set-ctrc'))) { cfg.ctrColor = x.dataset.setCtrc; save(); themeMenu(null); layout(); }
  else if ((x = q('data-ctrcp'))) { copyFlash(x, ctrRaw || 'No boost to copy yet'); re = false; }
  else if (q('data-ctrpt')) { cfg.ctrPass = !cfg.ctrPass; save(); hidePv(); layout(); dockHtml(); }
  else if ((x = q('data-mt'))) { themeMenu(x, x.dataset.mt); }
  else if ((x = q('data-theme-btn'))) { $('#pm') && $('#pm').remove(); themeMenu(x, ''); }
  else if ((x = q('data-set-theme'))) { const f = $('#tm').dataset.for; if (f) setG(f, { theme: x.dataset.setTheme || null }); else { cfg.theme = x.dataset.setTheme; save(); } themeMenu(null); layout(); }
  else if (q('data-upd')) { if (upd.avail) api.updRun(); else api.updCheck(); re = false; }
  else if (q('data-lang')) { cfg.lang = isFr() ? 'en' : 'fr'; save(); applyLang(); }
  else if (q('data-auto')) { cfg.autoHide = !cfg.autoHide; save(); api.autohide(cfg.autoHide); dockHtml(); }
  else if (q('data-dockhide')) { cfg.dockHide = true; save(); layout(); }
  else if (q('data-dk')) { cfg.dockHide = false; save(); layout(); }
  else if (q('data-keep')) { cfg.keep = !cfg.keep; save(); api.keep(cfg.keep); dockHtml(); }
  else if (q('data-lock')) { cfg.lock = !cfg.lock; save(); dockHtml(); }
  else if (q('data-reset')) { save(); return api.restart(); }
  else if (q('data-quit')) return api.quit();
  else if ((x = q('data-ptab'))) { cfg.poolTab = x.dataset.ptab; save(); layout(); }
  else if ((x = q('data-cx'))) { ui.open[x.dataset.cx] = !(ui.open[x.dataset.cx] ?? !x.dataset.cx.startsWith('c:')); }
  else if ((x = q('data-m'))) { const v = x.dataset.m; if (ui.cats.has(v)) ui.cats.delete(v); else { ui.cats.add(v); if (v === 'TWMIN') ui.cats.delete('TWMAJ'); else if (v === 'TWMAJ') ui.cats.delete('TWMIN'); } }
  else if ((x = q('data-t2'))) { const v = +x.dataset.t2; if (myTier()) { cfg.myTier = false; save(); ui.tiers.clear(); } ui.tiers.has(v) ? ui.tiers.delete(v) : ui.tiers.add(v); }
  else if (q('data-boardtribe')) { // 🎯 the tribe most present on my board becomes the only selected tribe
    const n = {}; for (const rs of lastRaces) for (const r of rs) if (r !== 'ALL' && r !== 'NONE') n[r] = (n[r] || 0) + 1;
    const best = Object.keys(n).sort((x, y) => n[y] - n[x])[0];
    if (best) { ui.cats.clear(); ui.cats.add(best); }
  }
  else if (q('data-mytier')) { cfg.myTier = !cfg.myTier; save(); }
  else if (q('data-clear')) { ui.cats.clear(); ui.tiers.clear(); cfg.myTier = false; save(); }
  else if ((x = q('data-ex'))) { const p = x.dataset.ex, cur = ui.open[p] ?? (S && +p === S.nextOpp); ui.open[p] = !cur; }
  else if (q('data-dead')) { cfg.dead = !cfg.dead; save(); }
  else if ((x = q('data-copy'))) { copyFlash(x, JSON.stringify(S && S.diag, null, 2)); re = false; }
  else re = false;
  if (re) render();
  if (gFit) { gFit = 0; fitGames(); }
});
document.addEventListener('change', e => { const t = e.target; if (t.matches('[data-cap]')) cfg.cap = t.checked; else return; save(); render(); });
document.addEventListener('input', e => {
  if (e.target.id === 'op') cfg.a = e.target.value / 100; else if (e.target.id === 'sz') cfg.th = +e.target.value; else return;
  save(); render();
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'notes') { cfg.notes = t.value; save(); }
  else if (t.id === 'tex') { cfg.tex = +t.value; save(); document.documentElement.style.setProperty('--gr', String(cfg.tex / 100)); }
  else if (t.dataset.mo) { setG(t.dataset.mo, { a: t.value / 100 }); setOp($('#m-' + t.dataset.mo), t.dataset.mo, t.value / 100); }
});
addEventListener('resize', () => layout());
setInterval(() => { if (W() + 'x' + H() !== lastWH && W() >= 300 && H() >= 200) layout(); }, 1000); // safety net: a missed resize event (window shown before it had its final size) left every tab squeezed on the left

const ratingTags = s => { try { const o = {}; for (const src of [s.diag && s.diag.playerTags, s.diag && s.diag.heroTags, s.diag && s.diag.gameTags]) for (const k in (src || {})) if (/RATING|MMR|SCORE/i.test(k)) o[k] = src[k]; return Object.keys(o).length ? o : undefined; } catch {} };
let lastRaces = []; // tribes of each minion of my board, last time it could be read (the board is hidden during combat)
let gLive = false, gRec = false, gBoard = null; // gBoard: the last board seen during the game (the final composition)
function trackGame(s) {
  if (!s) return;
  if (s.isBG && !s.over) {
    gLive = true; gRec = false;
    if (s.myBoard && s.myBoard.length) lastRaces = s.myBoard.map(m => m.races || []);
    const bd = s.myBoard && s.myBoard.length ? s.myBoard : s.fightRaw && s.fightRaw.mine && s.fightRaw.mine.length ? s.fightRaw.mine : null;
    if (bd) gBoard = bd.map(m => ({ id: m.id, name: m.name, a: m.atk, h: m.health, g: m.golden ? 1 : 0, t: m.tier || 0 }));
    return;
  }
  if (s.isBG && s.over && gLive && !gRec) {
    const lh = (s.heroes || []).find(h => h.local); gRec = true; gLive = false; if (!lh) { gBoard = null; return; }
    api.fastRating(); cfg.games = [{ t: Date.now(), cardId: lh.cardId, hero: lh.name, place: lh.place || 0, turn: Math.ceil(s.turn / 2), delta: '', r0: cfg.lastRating || null, auto: false, tg: ratingTags(s), board: gBoard }, ...(cfg.games || [])].slice(0, 30); gBoard = null; save(); if (endPend && Date.now() - endPend.t < 12e4) applyEnd(endPend, true);
  }
}
// The placement can still change right after the game is flagged as over: keep the newest game in step with the local hero for a few minutes
let lateT = 0;
function lateRank(s) {
  const g = (cfg.games || [])[0]; if (!g || !s || !s.isBG || !s.over || Date.now() - g.t > 3 * 6e4 || g.pFix) return;
  const lh = (s.heroes || []).find(h => h.local); if (!lh || !lh.place || lh.place === g.place || Date.now() - lateT < 500) return;
  lateT = Date.now(); g.place = lh.place; save(); render();
}
api.onState(s => { trackGame(s); lateRank(s); if (S && s && s.turn < S.turn) ui.banned.clear(); S = s; refresh(); });
// Text boxes: ask for keyboard focus on every click (focusin alone is missed when the box still counts as focused after the window lost focus), then put the caret back.
const isTyping = el => el && el.id && (el.id === 'notes' || el.id === 'pn' || el.id === 'pi' || el.id === 'ghtok') || (el && el.classList && el.classList.contains('gd'));
document.addEventListener('mousedown', e => { const el = e.target; if (isTyping(el)) { api.focusable(true); setTimeout(() => { try { el.focus(); } catch {} }, 120); } });
window.addEventListener('focus', () => { const el = document.activeElement; if (isTyping(el)) api.focusable(true); });
document.addEventListener('focusin', e => { if (e.target.id === 'notes' || e.target.id === 'pn' || e.target.id === 'pi' || e.target.id === 'ghtok' || e.target.classList.contains('gd')) api.focusable(true); });
document.addEventListener('focusout', e => { if (e.target.id === 'notes' || e.target.id === 'pn' || e.target.id === 'pi' || e.target.id === 'ghtok' || e.target.classList.contains('gd')) api.focusable(false); });
document.addEventListener('change', e => { if (e.target.classList.contains('gd')) { const g = (cfg.games || []).find(x => String(x.t) === e.target.dataset.gi); if (g) { g.delta = e.target.value === '' ? '' : +e.target.value; save(); } } });
document.addEventListener('keydown', e => { if (e.target.id === 'notes' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); const b = $('[data-nsend]'); b && sendNotes(b); } else if (e.target.id === 'pn' && e.key === 'Enter') { const b = $('[data-pre-new]'); b && b.click(); } else if (e.target.classList && e.target.classList.contains('gd') && e.key === 'Enter') e.target.blur(); });
document.addEventListener('contextmenu', e => { const c = e.target.closest('[data-m]'); if (!c) return; e.preventDefault(); const v = c.dataset.m; if (/^(MINIONS|SPELLS|TWMIN|TWMAJ)$/.test(v)) return; ui.banned.has(v) ? ui.banned.delete(v) : ui.banned.add(v); render(); });
api.onUpdate(u => { upd = u; dockHtml(); render(); });
api.onCmd(c => { if (c === 'dock') { cfg.dockHide = !cfg.dockHide; save(); layout(); } });
// Fills the rating change of games still blank once the leaderboard shows a new value. Several games can pile up while the site lags:
// the total goes on the newest one, older ones are marked as included (inc) instead of staying empty. Returns true when something changed.
function applyRating(games, rating, prev, now) {
  const open = (games || []).filter(g => (g.delta === '' || g.delta == null) && !g.inc && now - g.t < 6 * 36e5);
  if (!open.length || !rating || rating === prev) return false;
  const base = [...open].reverse().map(g => g.r0).find(r => r) || prev; // oldest game with a known starting rating, else the last rating seen
  if (!base || base === rating) return false;
  open.forEach((g, i) => { if (!g.r0) g.r0 = base; if (i === 0) { g.delta = rating - base; g.auto = true; g.r1 = rating; } else g.inc = true; });
  return true;
}
// Rating banner read from the end-of-game screen (macOS): exact change, applied to the newest game (kept for a moment if that game is not recorded yet)
let endPend = null;
function applyEnd(d, quiet) {
  const g = (cfg.games || [])[0];
  if (!d || d.delta == null || !g || Date.now() - g.t > 10 * 6e4 || (g.delta !== '' && g.delta != null && !g.auto)) { if (!quiet) endPend = d; return false; }
  g.delta = d.delta; g.r1 = d.rating; g.r0 = d.rating - d.delta; g.auto = true; delete g.inc; if (d.place) { g.place = d.place; g.pFix = true; }
  cfg.lastRating = d.rating; endPend = null; save(); render(); return true;
}
api.onEndScreen(d => { applyEnd(d); });
api.onMyRating(d => { // own rating from the leaderboard: fills the rating change of the latest game once the site shows a new value
  const prev = cfg.lastRating; cfg.my = d;
  if (d.rating) { applyRating(cfg.games, d.rating, prev, Date.now()); cfg.lastRating = d.rating; }
  save(); refresh();
});
api.onFr(d => { FR = d; refresh(); });
api.onPool(p => { pool = p.pool; spells = p.spells || []; tw = p.tw || []; imgs = p.imgs || {}; imgsByName = p.imgsByName || {}; refresh(); });
api.onIcons(i => { setIcons(i); refresh(); });
build(); layout(); dockHtml(); render(); api.keep(!!cfg.keep); api.autohide(!!cfg.autoHide);
api.init().then(d => { FR = d.fr || null; SHARED = d.shared || {}; COMPS = (d.comps && d.comps.comps) || []; pool = d.pool; spells = d.spells || []; tw = d.tw || []; imgs = d.imgs || {}; imgsByName = d.imgsByName || {}; S = d.state; setIcons(d.icons || []); render(); });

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

const PRESET_KEYS = ['theme', 'a', 'th', 'mods', 'zone', 'dockHide', 'hideDmg', 'notes', 'ctrColor', 'ctrPass', 'tex'];
const snapCfg = () => JSON.parse(JSON.stringify(Object.fromEntries(PRESET_KEYS.filter(k => cfg[k] !== undefined).map(k => [k, cfg[k]]))));
function presetMenu(btn) { // btn = dock button to open under; null = refresh the open menu
  const old = $('#pm'); let left, top;
  if (btn) { const r = btn.getBoundingClientRect(); left = r.left; top = r.bottom + 6; } else if (old) { left = parseFloat(old.style.left); top = parseFloat(old.style.top); } else return;
  if (old) old.remove();
  const t = document.createElement('div'); t.id = 'pm'; t.className = 'mod'; t.dataset.theme = 'void'; // opens from the main bar
  const names = Object.keys(cfg.presets || {});
  t.innerHTML = (lastDel ? `<div class="pr"><button class="new" data-pre-undo title="Restore the preset you just deleted">↩ ${esc(lastDel.n)}</button></div>` : '') + names.map(n => `<div class="pr"><button data-pre-apply="${esc(n)}" title="Apply this layout">${esc(n)}</button><button data-pre-save="${esc(n)}" title="Overwrite with the current layout">💾</button><button data-pre-share="${esc(n)}" title="Copy a share code for this preset">📤</button><button data-pre-del="${esc(n)}" title="Delete">🗑</button></div>`).join('') +
    `<div class="pr"><input id="pn" maxlength="24" spellcheck="false" placeholder="Preset name"><button class="new" data-pre-new title="Save the current layout under this name">💾 Save</button></div>` + (names.length ? '' : '<p class="dim">No preset yet.</p>') +
    `<div class="pr"><input id="pi" spellcheck="false" placeholder="Paste a preset code"><button class="new" data-pre-imp title="Import a preset shared by someone">📥 Import</button></div>` +
    (Object.keys(SHARED).length ? '<div class="dim shh">Shared presets</div>' + Object.keys(SHARED).map(n => `<div class="pr"><button data-pre-ash="${esc(n)}" title="Apply this layout">${esc(n)}</button><button data-pre-take="${esc(n)}" title="Copy into my presets">📥</button></div>`).join('') : '');
  t.style.left = Math.min(left, W() - 260) + 'px'; t.style.top = top + 'px'; t.style.opacity = 1;
  $('#stage').append(t);
}
function themeMenu(btn, target) {
  let t = $('#tm'); if (t) t.remove(); if (!btn) return;
  t = document.createElement('div'); t.id = 'tm'; t.className = 'mod'; t.dataset.for = target || ''; t.dataset.theme = cfg.theme || 'tavern';
  const cur = target ? geom(target).theme || '' : cfg.theme || 'tavern';
  t.innerHTML = (target ? `<button data-set-theme="" class="${cur ? '' : 'on'}"><i style="background:#888"></i>Default (global)</button>` : '') + THEMES.map(([id, n, g]) => `<button data-set-theme="${id}" class="${cur === id ? 'on' : ''}"><i style="background:${g}"></i>${n}</button>`).join('') + `<span class="texl">Texture</span><input type="range" id="tex" min="0" max="100" value="${cfg.tex ?? 100}" title="Texture intensity (grain and pattern)">`;
  const r = btn.getBoundingClientRect(); t.style.left = Math.min(r.left, W() - 170) + 'px'; t.style.top = r.bottom + 6 + 'px'; t.style.opacity = 1;
  $('#stage').append(t);
}

function colorMenu(btn) { // same look as the theme menu
  const open = $('#tm') && $('#tm').dataset.for === 'ctrc'; themeMenu(null); if (open) return;
  const t = document.createElement('div'); t.id = 'tm'; t.className = 'mod'; t.dataset.for = 'ctrc'; t.dataset.theme = cfg.theme || 'tavern';
  t.innerHTML = CTRCOLORS.map(([v, n, sw]) => `<button data-set-ctrc="${v}" class="${(cfg.ctrColor || '') === v ? 'on' : ''}"><i style="background:${sw}"></i>${n}</button>`).join('');
  const r = btn.getBoundingClientRect(); t.style.left = Math.max(4, Math.min(r.left, W() - 170)) + 'px'; t.style.opacity = 1;
  $('#stage').append(t); t.style.top = Math.max(4, Math.min(r.bottom + 6, H() - t.offsetHeight - 4)) + 'px';
}

// ---- Language: interface strings are translated in the DOM (i18n.js); card names/texts/images come from the game's French data.
const trAll = () => { try { trDom($('#stage'), isFr()); trDom($('#pv'), isFr()); document.documentElement.lang = isFr() ? 'fr' : 'en'; } catch {} };
function applyLang() { trAll(); dockHtml(); render(); trAll(); }
let trBusy = false;
new MutationObserver(() => { if (trBusy) return; trBusy = true; Promise.resolve().then(() => { trBusy = false; if (isFr()) trAll(); }); }).observe(document.body, { childList: true, subtree: true, characterData: true });
if (isFr()) trAll();

// ---- Copy feedback, and a 2 s hover explanation on each tab button.
function copyFlash(el, text) {
  const orig = el.dataset.o || (el.dataset.o = el.textContent);
  Promise.resolve(api.copy(text)).then(ok => {
    el.textContent = ok ? '✓ Copied' : '✗ Copy failed'; el.classList.remove('ok', 'bad'); el.classList.add(ok ? 'ok' : 'bad'); trAll();
    clearTimeout(el.__t); el.__t = setTimeout(() => { el.classList.remove('ok', 'bad'); el.textContent = orig; delete el.dataset.o; trAll(); }, 1600);
  });
}
const TABTIP = {
  pool: ['Browse the tavern pool by tribe and tier (filters stack), or switch to Comps for compositions.', 'Parcourir le pool de la taverne par tribu et par tier (filtres cumulables), ou passer sur Comps pour les compositions.'],
  ctr: ['Tracks your boosts during the game (Deity, Ooze, Blood gem, free refreshes…).', 'Suit tes bonus pendant la partie (Divinité, Limon, gemme de sang, actualisations gratuites…).'],
  opp: ['Each opponent: tavern tier, health, rating and the board of their last fight.', 'Chaque adversaire : niveau de taverne, vie, cote et plateau de son dernier combat.'],
  notes: ['Write down changes you want; copy them or press Update.', 'Note les modifications souhaitées ; copie-les ou appuie sur Mettre à jour.'],
  games: ['Your last games: placement and rating gained.', 'Tes dernières parties : placement et cote gagnée.'],
  updates: ['What changed in the latest versions of the overlay.', 'Ce qui a changé dans les dernières versions de l\'overlay.'],
  diag: ['Technical data to send me when something looks wrong.', 'Données techniques à m\'envoyer quand quelque chose ne va pas.']
};
const BTNTIP = { // dock / header buttons (by attribute)
  'data-lang': ['Switch the overlay language (English / Français).', 'Changer la langue de l\'overlay (English / Français).'],
  'data-pre-btn': ['Save, load and share layout presets (window positions, opacity, themes).', 'Enregistrer, charger et partager des préréglages (position des fenêtres, opacité, thèmes).'],
  'data-upd': ['Check for or install a new version of the overlay.', 'Chercher ou installer une nouvelle version de l\'overlay.'],
  'data-auto': ['Hide the overlay automatically when Hearthstone is not the active app.', 'Masquer l\'overlay automatiquement quand Hearthstone n\'est pas l\'application active.'],
  'data-dockhide': ['Hide this bar; the ☰ handle or the shortcut brings it back.', 'Masquer cette barre ; la poignée ☰ ou le raccourci la ramène.'],
  'data-keep': ['Give focus back to Hearthstone after each click.', 'Rendre le focus à Hearthstone après chaque clic.'],
  'data-lock': ['Lock or unlock the position and size of the windows.', 'Verrouiller ou déverrouiller la position et la taille des fenêtres.'],
  'data-reset': ['Restart the overlay.', 'Redémarrer l\'overlay.'],
  'data-quit': ['Quit the overlay.', 'Quitter l\'overlay.'],
  'data-theme-btn': ['Choose the visual theme of the overlay.', 'Choisir le thème visuel de l\'overlay.'],
  'data-retribes': ['Detect the tribes of this lobby again (they are sometimes wrong).', 'Détecter à nouveau les tribus de cette partie (elles sont parfois fausses).'],
  'data-ctrcp': ['Copy the raw tag names and values of the boosts shown here (to send in a note).', 'Copier les noms de tag et valeurs brutes des boosts affichés (pour les envoyer dans une note).'],
  'data-ctrc': ['Text colour of the boosts.', 'Couleur de l\'écriture des boosts.'],
  'data-ctrpt': ['Block hovering on the Counters window: the mouse goes through to the game. Click again to move or close the window.', 'Bloquer le survol de la fenêtre Compteurs : la souris passe au jeu. Re-cliquer pour déplacer ou fermer la fenêtre.'],
  'data-mt': ['Change the theme of this window only.', 'Changer le thème de cette fenêtre uniquement.'],
  'data-nh': ['Hide or show the title bar of this window.', 'Masquer ou afficher la barre de titre de cette fenêtre.'],
  'data-col': ['Collapse or expand this window.', 'Replier ou déplier cette fenêtre.'],
  'data-mo': ['Opacity of this window.', 'Opacité de cette fenêtre.']
};
let tipEl = null, tipBtn = null, tipT = 0;
const tipHide = () => { clearTimeout(tipT); tipBtn = null; if (tipEl) { tipEl.remove(); tipEl = null; } };
const tipText = b => {
  if (b.dataset.vis && TABTIP[b.dataset.vis]) return TABTIP[b.dataset.vis][isFr() ? 1 : 0];
  for (const k in BTNTIP) if (b.hasAttribute(k)) return BTNTIP[k][isFr() ? 1 : 0];
  if (b.hasAttribute('title')) { b.dataset.tt = b.getAttribute('title'); b.removeAttribute('title'); }
  const t = b.dataset.tt || ''; return isFr() && typeof trStr === 'function' ? trStr(t) : t;
};
document.addEventListener('mouseover', e => {
  const b = e.target.closest && e.target.closest('#stage button, #stage input[type=range], #stage [data-dk], #stage [data-tt], #stage [title]'); if (b === tipBtn) return;
  tipHide(); if (!b) return; if (b.hasAttribute('title')) { b.dataset.tt = b.getAttribute('title'); b.removeAttribute('title'); } // no duplicate native tooltip
  const txt = tipText(b); if (!txt) return; tipBtn = b;
  tipT = setTimeout(() => {
    const r = b.getBoundingClientRect(); tipEl = document.createElement('div'); tipEl.id = 'tip'; tipEl.dataset.theme = cfg.theme || 'tavern';
    tipEl.textContent = tipText(b); document.body.append(tipEl);
    tipEl.style.left = Math.min(Math.max(4, r.left + r.width / 2 - tipEl.offsetWidth / 2), W() - tipEl.offsetWidth - 4) + 'px'; tipEl.style.top = (r.bottom + 8 + tipEl.offsetHeight > H() ? Math.max(4, r.top - tipEl.offsetHeight - 8) : r.bottom + 8) + 'px';
  }, 1400);
});
document.addEventListener('mouseout', e => { if (tipBtn && !(e.relatedTarget && tipBtn.contains(e.relatedTarget))) tipHide(); });
document.addEventListener('mousedown', tipHide);

// ---- Notes: send as a GitHub issue straight from the app (token set once), else fall back to the prefilled GitHub page.
let hasTok = false; api.onMini && api.onMini(v => document.body.classList.toggle('mini', !!v));
api.hasToken().then(v => { hasTok = !!v; });
function askNotes(el) {
  const text = (cfg.notes || '').trim(); if (!text || el.dataset.busy) return; el.dataset.busy = 1; setTimeout(() => { delete el.dataset.busy; }, 4000);
  const orig = el.dataset.o || (el.dataset.o = el.textContent); el.textContent = '…';
  const back = (msg, cls) => { el.textContent = msg; if (cls) el.classList.add(cls); setTimeout(() => { el.textContent = orig; el.classList.remove('ok', 'bad'); }, 2500); };
  api.askNotes(text).then(res => {
    if (res.ok && res.n) { cfg.asks = [{ n: res.n, q: text, at: Date.now(), ans: '', seen: true }, ...(cfg.asks || [])].slice(0, 10); if ((cfg.notes || '').trim() === text) { cfg.notes = ''; const ta = $('#notes'); if (ta) ta.value = ''; } save(); back('✓', 'ok'); if (!$('#m-notes').hidden) render(); setTimeout(pollAsks, 20000); }
    else back(res.why === 'no-token' ? '🔑?' : res.why === 'bad-token' ? '✗ Token refused' : '✗', 'bad');
  });
}
function pollAsks() {
  const p = (cfg.asks || []).filter(x => !x.ans && Date.now() - x.at < 864e5).map(x => x.n); if (!p.length) return;
  api.checkAsks(p).then(l => { let ch = false; for (const a of l || []) { const x = (cfg.asks || []).find(y => y.n === a.n && !y.ans); if (x && a.answer) { x.ans = a.answer; x.seen = false; ch = true; } } if (ch) { save(); dockHtml(); if (!$('#m-notes').hidden) render(); } }).catch(() => {});
}
setInterval(pollAsks, 30000); setTimeout(pollAsks, 5000);
function sendNotes(el) {
  const text = (cfg.notes || '').trim(); if (!text || el.dataset.busy) return; el.dataset.busy = 1; setTimeout(() => { delete el.dataset.busy; }, 4000);
  const orig = el.dataset.o || (el.dataset.o = el.textContent), _w = (el.textContent = '…'), show = (msg, cls) => { el.textContent = msg; el.classList.remove('ok', 'bad'); if (cls) el.classList.add(cls); trAll(); clearTimeout(el.__t); el.__t = setTimeout(() => { el.classList.remove('ok', 'bad'); el.textContent = orig; delete el.dataset.o; trAll(); }, 2500); };
  api.sendNotes(text).then(res => {
    if (res.ok) { show('✓ Sent', 'ok'); if ((cfg.notes || '').trim() === text) { cfg.notes = ''; const ta = $('#notes'); if (ta) ta.value = ''; save(); } setTimeout(() => { setG('notes', { vis: false }); layout(); dockHtml(); }, 900); }
    else if (res.why === 'no-token') { let t = text, u; do { u = 'https://github.com/riusmas3d7-alt/bg-overlay/issues/new?title=' + encodeURIComponent('[overlay-notes] ' + t.split('\n')[0].slice(0, 60)) + '&body=' + encodeURIComponent(t); t = t.slice(0, Math.floor(t.length * .9)); } while (u.length > 7000 && t.length > 20); api.open(u); show('🔑 Add a token', 'bad'); }
    else show(res.why === 'bad-token' ? '✗ Token refused' : '✗ Send failed', 'bad');
  });
}
