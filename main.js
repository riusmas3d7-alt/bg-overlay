const { app, BrowserWindow, globalShortcut, ipcMain, dialog, net, screen, shell, clipboard } = require('electron');
const fs = require('fs'), path = require('path'), os = require('os');
const { Tracker, buildCards } = require('./parser');
const { buildHsbg } = require('./hsbg');

const fightHist = {};
let autoHide = false, userHidden = false, autoHidden = false, keep = false, front = '', win, tracker, icons = [], pool = [], spells = [], tw = [], imgs = {}, imgsByName = {}, state = null, logsDir = null, curLog = null, off = 0, carry = '', timer;
const alive = () => win && !win.isDestroyed() && !win.webContents.isDestroyed();
const send = (...a) => { try { if (alive()) win.webContents.send(...a); } catch {} };
const WIN = process.platform === 'win32', MAC = process.platform === 'darwin';
const notes = [];
const lobby = { tribes: [], tries: 0, last: null, busy: false, prevBG: false };
const endq = { tries: 0, done: false, busy: false, last: null };
if (!app.requestSingleInstanceLock()) app.exit(0); // launching the app twice just keeps the first copy
const note = s => { if (!notes.includes(s)) notes.push(s); };

function ensureLogConfig() {
  const f = WIN ? path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData/Local'), 'Blizzard/Hearthstone/log.config') : path.join(os.homedir(), 'Library/Preferences/Blizzard/Hearthstone/log.config');
  try {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    const cur = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
    if (/^\[Power\]/m.test(cur)) return note('log.config already has [Power]');
    fs.appendFileSync(f, (cur && !cur.endsWith('\n') ? '\n' : '') + '[Power]\nLogLevel=1\nFilePrinting=true\nConsolePrinting=false\nScreenPrinting=false\nVerbose=true\n');
    note('log.config created/updated: restart Hearthstone once');
  } catch (e) { note('log.config error: ' + e.message); }
}

function findLogsDir() {
  const cfg = path.join(app.getPath('userData'), 'config.json');
  let hs = '/Applications/Hearthstone';
  if (WIN) { const c = ['C:\\Program Files (x86)\\Hearthstone', 'C:\\Program Files\\Hearthstone', 'D:\\Hearthstone', 'D:\\Program Files (x86)\\Hearthstone', 'E:\\Hearthstone', 'C:\\Games\\Hearthstone', 'D:\\Games\\Hearthstone']; hs = c.find(p => fs.existsSync(p)) || c[0]; }
  try { hs = JSON.parse(fs.readFileSync(cfg, 'utf8')).hsDir || hs; } catch {}
  if (!fs.existsSync(hs)) {
    const r = dialog.showOpenDialogSync({ title: 'Select your Hearthstone folder', properties: ['openDirectory'] });
    if (!r) return null;
    hs = r[0]; fs.writeFileSync(cfg, JSON.stringify({ hsDir: hs }));
  }
  return path.join(hs, 'Logs');
}

let frData = null;
function loadComps() { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'comps.json'), 'utf8')) || []; } catch { return []; } }
function loadShared() { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'shared-presets.json'), 'utf8')) || {}; } catch { return {}; } }
async function loadCards() {
  const f = path.join(app.getPath('userData'), 'cards.json');
  const fresh = fs.existsSync(f) && Date.now() - fs.statSync(f).mtimeMs < 7 * 864e5;
  let txt;
  if (!fresh) {
    try {
      const r = await net.fetch('https://api.hearthstonejson.com/v1/latest/enUS/cards.json');
      if (!r.ok) throw new Error('HTTP ' + r.status);
      txt = await r.text(); fs.writeFileSync(f, txt);
    } catch (e) { note('Card download failed: ' + e.message); }
  }
  if (!txt && fs.existsSync(f)) txt = fs.readFileSync(f, 'utf8');
  return txt ? buildCards(JSON.parse(txt)) : null;
}

// French card names and texts (real in-game translations) from HearthstoneJSON frFR; keyed by card id and by English name.
async function loadFr() {
  try {
    const dir = app.getPath('userData'), f = path.join(dir, 'cards-fr.json'), fe = path.join(dir, 'cards.json');
    const fresh = fs.existsSync(f) && Date.now() - fs.statSync(f).mtimeMs < 7 * 864e5;
    if (!fresh) {
      try { const r = await net.fetch('https://api.hearthstonejson.com/v1/latest/frFR/cards.json'); if (!r.ok) throw new Error('HTTP ' + r.status); fs.writeFileSync(f, await r.text()); }
      catch (e) { note('French card download failed: ' + e.message); }
    }
    if (!fs.existsSync(f) || !fs.existsSync(fe)) return null;
    const fr = JSON.parse(fs.readFileSync(f, 'utf8')), en = JSON.parse(fs.readFileSync(fe, 'utf8'));
    const clean = t => String(t || '').replace(/<[^>]+>|\[x\]/g, '').replace(/[$#]/g, '').replace(/\u00a0/g, ' ');
    const keep = c => c.techLevel || c.type === 'HERO' || c.type === 'ENCHANTMENT' || /^(BG|TB_Bacon)/.test(c.id) || c.battlegroundsPremiumDbfId;
    const enById = new Map(en.map(c => [c.id, c])), byId = {}, byEn = {};
    for (const c of fr) {
      const e = enById.get(c.id); if (!c.name || !e || !keep(e)) continue;
      const v = [c.name, clean(c.text)]; byId[c.id] = v;
      const k = String(e.name || '').toLowerCase(); if (k && (!byEn[k] || e.techLevel)) byEn[k] = v;
    }
    note(`French cards: ${Object.keys(byId).length}`);
    return { byId, byEn };
  } catch (e) { note('French cards failed: ' + e.message); return null; }
}

async function hsbgList() {
  const out = [];
  for (let off = 0; off < 5000;) {
    const r = await net.fetch(`https://hsbg.cards/api/v1/cards?limit=100&offset=${off}`);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json(), d = j.data || j.cards || [];
    out.push(...d); off += d.length;
    if (!d.length || j.hasMore === false || (j.total != null && out.length >= j.total)) break;
  }
  return out;
}

// Card images and Timewarp cards from hsbg.cards (cached 1 day); null if unavailable.
async function loadHsbg() {
  const f = path.join(app.getPath('userData'), 'hsbg3.json');
  try {
    if (fs.existsSync(f) && Date.now() - fs.statSync(f).mtimeMs < 864e5) return buildHsbg(JSON.parse(fs.readFileSync(f, 'utf8')));
    const raw = await hsbgList(); fs.writeFileSync(f, JSON.stringify(raw));
    return buildHsbg(raw);
  } catch (e) {
    note('hsbg.cards failed: ' + e.message);
    try { return buildHsbg(JSON.parse(fs.readFileSync(f, 'utf8'))); } catch { return null; }
  }
}

function loadIcons(cards, hs) {
  let cfg = [];
  for (const f of [path.join(app.getPath('userData'), 'boost-icons.json'), path.join(__dirname, 'boost-icons.json')]) {
    try { cfg = JSON.parse(fs.readFileSync(f, 'utf8')); break; } catch {}
  }
  const out = cfg.map(e => {
    let id = e.id || '', cname = e.names && e.names[0] || '';
    if (!id && e.pool && cards && cards.pool) { // e.g. the tier-1 Undead tavern minion
      const re = e.pool.re ? new RegExp(e.pool.re, 'i') : null, l = cards.pool.filter(x => x.tier === e.pool.tier && (x.races || []).includes(e.pool.race));
      const c = (re && l.find(x => re.test(x.name))) || l[0]; if (c) { id = c.id; cname = c.name; }
    }
    for (const n of e.names || []) {
      if (id) break;
      const c = cards && cards.find(n), k = n.toLowerCase();
      let hid = hs && hs.byName.get(k), hn = k;
      if (hs && !hid) { const kk = [...hs.byName.keys()].find(x => x.includes(k)); if (kk) { hid = hs.byName.get(kk); hn = kk; } }
      if (c) { id = c.id; cname = c.name; } else if (hid) { id = hid; cname = hn; }
    }
    const b = { match: e.match || '^NO_MATCH_TAG$', show: !!e.show, label: e.label, tag: e.tag || '' };
    return id ? { ...b, id, cname } : { ...b, missing: e.names || [] };
  });
  note('Icons: ' + out.map(i => `${i.label || i.match}=${i.id ? i.id + ' (' + i.cname + ')' : 'MISSING'}`).join(', '));
  out.filter(i => !i.id && i.missing.length).forEach(i => note('Boost icon not found: ' + i.missing.join(' / ')));
  return out;
}

// Opponent ratings from hsleaderboard.com player pages (cached; only players in the leaderboard have one).
const ratings = new Map(); let season = null, queue = Promise.resolve();
const getText = async u => { const r = await net.fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36' } }); if (!r.ok) throw new Error('HTTP ' + r.status); return (await r.text()).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' '); };
function lookup(name, ttl) {
  const k = name.toLowerCase(), cur = ratings.get(k);
  if (cur && cur.pending) return;
  if (cur && !(ttl && cur.ts && Date.now() - cur.ts > ttl) && (!cur.err || Date.now() - cur.ts < 3e5)) return;
  ratings.set(k, { pending: true });
  queue = queue.then(async () => {
    try {
      if (!season) { const m = /Season\s*(\d+)/i.exec(await getText('https://hsleaderboard.com/leaderboard/battlegrounds/eu')); season = m ? m[1] : '15'; }
      const m = /Rank\s+(\d+)\s+with a rating of\s+(\d+)/i.exec(await getText(`https://hsleaderboard.com/player/${encodeURIComponent(name)}?season=${season}&gameMode=BG&region=EU`));
      ratings.set(k, m ? { rank: +m[1], rating: +m[2], ts: Date.now() } : { none: true, ts: Date.now() });
    } catch (e) { ratings.set(k, { err: e.message, ts: Date.now() }); note('Rating lookup failed: ' + e.message); }
    schedule();
  });
}

// Your own rating: looked up on hsleaderboard.com (only players in the leaderboard have one), refreshed every minute.
let me = null, lastMy = '', fastUntil = 0;
ipcMain.on('fast-rating', () => { fastUntil = Date.now() + 20 * 6e4; });
const meFile = () => path.join(app.getPath('userData'), 'me.json');
function setMe(n) { if (n && n !== me) { me = n; try { fs.writeFileSync(meFile(), JSON.stringify({ me })); } catch {} lookup(me, 55000); } }
function sendMy() {
  if (!me || !win) return; const r = ratings.get(me.toLowerCase()); if (!r || r.pending || r.err) return;
  const j = JSON.stringify({ name: me, rating: r.rating || null, rank: r.rank || null, none: !!r.none }); if (j === lastMy) return; lastMy = j;
  send('myrating', JSON.parse(j));
}
// Turn timer: a small always-on-top window shown while a Battlegrounds game is running and Hearthstone is NOT the front app.
// The game does not expose its timer in the log, so the length is a setting (+5 / -5 buttons on the timer), counted from the start of the recruit phase.
let frontIsGame = true, hsOnScreen = null; // hsOnScreen: is a Hearthstone window on the desktop (Space) being shown right now? null = unknown
// durs below: values outside 30-125 s were learned wrongly by build 153 and are dropped on load
let timerWin = null, gameFront = true, phaseKey = '', phaseStart = Date.now(), timerSecs = 60, recStartOk = false, durs = {}; // durs: length (s) of the recruit phase of each round, learned from the games already played
const timerFile = () => path.join(app.getPath('userData'), 'timer.json');
try { const j = JSON.parse(fs.readFileSync(timerFile(), 'utf8')); if (j.secs) timerSecs = j.secs; if (j.durs && typeof j.durs === 'object') for (const [r, v] of Object.entries(j.durs)) if (v >= 30 && v <= 125) durs[r] = v; } catch {}
const saveTimer = () => { try { const b = timerWin && !timerWin.isDestroyed() ? timerWin.getBounds() : {}; fs.writeFileSync(timerFile(), JSON.stringify({ secs: timerSecs, durs, x: b.x, y: b.y })); } catch {} };
function ensureTimer() {
  if (timerWin && !timerWin.isDestroyed()) return timerWin;
  let pos = {}; try { pos = JSON.parse(fs.readFileSync(timerFile(), 'utf8')); } catch {}
  const wa = screen.getPrimaryDisplay().workArea;
  const onScreen = (x, y) => typeof x === 'number' && typeof y === 'number' && screen.getAllDisplays().some(d => x + 40 >= d.workArea.x && x + 40 <= d.workArea.x + d.workArea.width && y >= d.workArea.y - 5 && y + 30 <= d.workArea.y + d.workArea.height);
  if (!onScreen(pos.x, pos.y)) pos = {}; // a saved position outside every screen would hide the timer for good
  timerWin = new BrowserWindow({ width: 190, height: 64, x: pos.x ?? wa.x + wa.width - 210, y: pos.y ?? wa.y + 20, show: false, frame: false, transparent: true, hasShadow: false, alwaysOnTop: true, skipTaskbar: true, resizable: false, focusable: false, fullscreenable: false,
    webPreferences: { preload: path.join(__dirname, 'timer-preload.js'), contextIsolation: true } });
  timerWin.setAlwaysOnTop(true, 'screen-saver'); if (MAC) timerWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  timerWin.loadFile(path.join(__dirname, 'timer.html')); timerWin.on('moved', saveTimer);
  return timerWin;
}
// Estimated length of the recruit phase of a round (used while the game timer cannot be read): what this round lasted before, else the previous round plus the same growth, else the default.
let gameTimeout = 0; // TIMEOUT tag of the local player: the game's own length of the current recruit phase (seen as 110 in round 11)
function estSecs(round) {
  if (gameTimeout >= 20 && gameTimeout <= 200 && round === Math.ceil(((state && state.turn) || 1) / 2)) return gameTimeout;
  const d0 = durs[round], d1 = durs[round - 1], d2 = durs[round - 2];
  if (d0) return d0;
  if (d1 && d2) return Math.max(20, Math.min(200, d1 + (d1 - d2)));
  return d1 || timerSecs;
}
function learnDur(round, secs) { if (round >= 1 && secs >= 15 && secs <= 250) { durs[round] = Math.round(secs); saveTimer(); note('Recruit length learned: round ' + round + ' = ' + durs[round] + ' s'); } }
ipcMain.on('timer-adjust', (_, d) => { timerSecs = Math.max(10, Math.min(300, timerSecs + (+d || 0))); saveTimer(); });
// Game timer read from the screen (mac only): once two consistent readings agree, the end of the phase is known and the countdown keeps running even if the game window is hidden.
let gtBusy = false, gtCand = 0, phaseEnd = 0, gtDiag = null;
async function pollGameTimer() {
  if (!MAC || gtBusy || !state || !state.isBG || state.over || state.phase !== 'recruit') return;
  gtBusy = true;
  try {
    const r = await require('./gametimer').read(screen.getPrimaryDisplay().bounds, __dirname); gtDiag = { at: new Date().toISOString(), ok: r.ok, text: r.text, value: r.value, why: r.why };
    if (r.ok && r.value != null) {
      const end = Date.now() + r.value * 1000;
      if (phaseEnd && Math.abs(end - phaseEnd) < 3500) phaseEnd = end;
      else if (gtCand && Math.abs(end - gtCand) < 2500) { phaseEnd = end; gtCand = 0; }
      else gtCand = end;
    }
  } catch (e) { gtDiag = { err: e.message }; } finally { gtBusy = false; }
}
function updateTimer() {
  const s = state, live = !!(s && s.isBG && !s.over && !gameFront);
  if (!live) { if (timerWin && !timerWin.isDestroyed() && timerWin.isVisible()) timerWin.hide(); return; }
  const w = ensureTimer();
  if (!w.isVisible()) {
    try { const bb = w.getBounds(), ok = screen.getAllDisplays().some(dd => bb.x + 40 >= dd.workArea.x && bb.x + 40 <= dd.workArea.x + dd.workArea.width && bb.y >= dd.workArea.y - 5 && bb.y + 30 <= dd.workArea.y + dd.workArea.height); if (!ok) { const wa2 = screen.getPrimaryDisplay().workArea; w.setPosition(wa2.x + wa2.width - 210, wa2.y + 20); note('Timer was off screen: moved back'); } } catch {}
    w.showInactive(); w.moveTop && w.moveTop(); note('Timer shown');
  }
  const round = Math.ceil((s.turn || 1) / 2);
  gameTimeout = s.timeout || 0;
  if (!w.webContents.isLoading()) w.webContents.send('tick', s.phase === 'recruit' ? { mode: 'recruit', remaining: phaseEnd ? (phaseEnd - Date.now()) / 1000 : estSecs(round) - (Date.now() - phaseStart) / 1000, round, secs: phaseEnd ? timerSecs : estSecs(round), src: phaseEnd ? 'game' : 'est' } : { mode: 'combat', round });
}
let t;
function schedule() {
  clearTimeout(t);
  t = setTimeout(() => {
    sendMy();
    const s = tracker.snapshot();
    const lhr = s.heroes.find(h => h.local); if (lhr && lhr.pname) setMe(lhr.pname.replace(/#\d+$/, ''));
    for (const h of s.heroes) if (!h.local && h.pname) { const n = h.pname.replace(/#\d+$/, ''); lookup(n); h.mmr = ratings.get(n.toLowerCase()); }
    try {
      const f = s.fightRaw; // the Fight window was removed: no simulation, only the diagnostics
      if (s.phase === 'combat') { fightHist[s.combatNo] = { raw: f ? { no: f.no, mine: f.mine.length, theirs: f.theirs.length } : null }; }
      s.diag.fightHist = fightHist;
      s.diag.fightWhy = { phase: s.phase, combatNo: s.combatNo, raw: f ? { no: f.no, mine: f.mine.length, theirs: f.theirs.length } : null };
    } catch (e) { note('Fight diagnostics error: ' + e.message); }
    delete s.fightRaw;
    if (s.isBG && !s.over) { endq.tries = 0; endq.done = false; }
    if (s.isBG && !lobby.prevBG) { lobby.tribes = []; lobby.tries = 0; lobby.last = null; lobby.off = false; } lobby.prevBG = !!s.isBG;
    if (lobby.tribes.length === 5 && !lobby.off && s.tribes.some(r => !lobby.tribes.includes(r))) { note('Lobby tribes read from the banner (' + lobby.tribes.join(',') + ') contradicted by the tavern (' + s.tribes.join(',') + '): banner ignored'); lobby.tribes = []; lobby.off = true; } // the tavern is reliable, the banner OCR is not
    if (lobby.tribes.length === 5 && !lobby.off) s.tribes = lobby.tribes;
    {
      const k = s.phase + '|' + s.turn;
      if (k !== phaseKey) {
        const [pp, pt] = phaseKey.split('|'); // a recruit phase that we saw from its very start and that ended: its real length
        if (pp === 'recruit' && s.phase !== 'recruit' && recStartOk) learnDur(Math.ceil((+pt || 1) / 2), gameTimeout >= 20 && gameTimeout <= 200 ? gameTimeout : phaseEnd ? (phaseEnd - phaseStart) / 1000 : (Date.now() - phaseStart) / 1000);
        recStartOk = s.phase === 'recruit' && phaseKey !== '';
        phaseKey = k; phaseStart = Date.now(); phaseEnd = 0; gtCand = 0;
      }
    }
    state = { ...s, diag: { ...s.diag, gameTimerOcr: gtDiag, logFile: curLog, logsDir, notes, lobbyOcr: { tries: lobby.tries, tribes: lobby.tribes, last: lobby.last }, endOcr: { tries: endq.tries, done: endq.done, last: endq.last } } };
    send('state', state);
  }, 150);
}

async function pollEnd() { // end-of-game banner: place, rating and rating change read from the screen
  if (!MAC || endq.busy || endq.done || !state || !state.isBG || !state.over || endq.tries >= 40 || !alive()) return;
  endq.busy = true; endq.tries++;
  try {
    const r = await require('./endscreen').read(screen.getDisplayMatching(win.getBounds()).bounds, __dirname);
    endq.last = r.ok ? { text: r.text, place: r.place, rating: r.rating, delta: r.delta } : { error: r.why };
    if (r.ok && r.rating && r.delta != null) { endq.done = true; send('endscreen', { place: r.place, rating: r.rating, delta: r.delta, t: Date.now() }); }
  } catch (e) { endq.last = { error: e.message }; }
  endq.busy = false;
}

async function pollLobby() { // hero selection: read the 5 tribes from the banner on screen
  if (!MAC || lobby.busy || !state || !state.isBG || lobby.off || lobby.tribes.length === 5 || (state.turn || 0) > 2 || lobby.tries >= 120 || !alive()) return;
  lobby.busy = true; lobby.tries++;
  try {
    const r = await require('./lobby').read(screen.getDisplayMatching(win.getBounds()).bounds, __dirname);
    lobby.last = r.ok ? { text: r.text, tribes: r.tribes } : { error: r.why };
    if (r.ok && r.tribes.length === 5) { lobby.tribes = r.tribes; schedule(); }
  } catch (e) { lobby.last = { error: e.message }; }
  lobby.busy = false;
}

const activateGame = () => { if (MAC) require('child_process').execFile('osascript', ['-e', 'tell application "Hearthstone" to activate'], () => {}); };
function ingest(str) {
  const parts = (carry + str).split(/\r?\n/); carry = parts.pop();
  for (const l of parts) tracker.feed(l);
  schedule();
}

function newestPower() {
  if (!logsDir || !fs.existsSync(logsDir)) return null;
  const dirs = fs.readdirSync(logsDir).filter(d => d.startsWith('Hearthstone_')).sort();
  for (let i = dirs.length - 1; i >= 0; i--) {
    const p = path.join(logsDir, dirs[i], 'Power.log');
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function tick() {
  try {
    const p = newestPower(); if (!p) return;
    if (p !== curLog) {
      curLog = p; carry = '';
      const txt = fs.readFileSync(p, 'utf8'); off = Buffer.byteLength(txt);
      const i = txt.lastIndexOf('DebugPrintGame() - BuildNumber=');
      ingest(txt.slice(i >= 0 ? txt.lastIndexOf('\n', i) + 1 : 0));
      return;
    }
    const size = fs.statSync(p).size;
    if (size < off) off = 0;
    if (size > off) {
      const fd = fs.openSync(p, 'r'), buf = Buffer.alloc(size - off);
      fs.readSync(fd, buf, 0, buf.length, off); fs.closeSync(fd); off = size;
      ingest(buf.toString('utf8'));
    }
  } catch (e) { note('Log read error: ' + e.message); }
}

app.whenReady().then(async () => {
  if (app.setActivationPolicy) app.setActivationPolicy('accessory'); // no Dock icon, never steals activation
  if (app.dock) app.dock.hide();
  const dispFile = path.join(app.getPath('userData'), 'display.json');
  let startDisp = screen.getPrimaryDisplay();
  try { const sid = JSON.parse(fs.readFileSync(dispFile, 'utf8')).id; const f = screen.getAllDisplays().find(d => d.id === sid); if (f) startDisp = f; } catch {}
  win = new BrowserWindow({ ...startDisp.bounds, show: false, ...(MAC ? { type: 'panel' } : {}), focusable: false, frame: false, transparent: true, hasShadow: false, alwaysOnTop: true,
    skipTaskbar: true, resizable: false, movable: false, fullscreenable: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, webviewTag: true } });
  win.setIgnoreMouseEvents(true, { forward: true }); // click-through except over modules
  win.setAlwaysOnTop(true, 'screen-saver');
  if (MAC) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.loadFile(path.join(__dirname, 'renderer/index.html'));
  win.once('ready-to-show', () => win.showInactive());
  // Safety net: if the overlay ever takes focus, hand it straight back to Hearthstone (restores its sound).
  let last = 0, taken = 0;
  const giveBack = () => {
    if (win.isFocusable()) return;
    taken++; note('Overlay took focus x' + taken); schedule();
    if (!keep || front !== 'Hearthstone') return;
    if (Date.now() - last < 400) return; last = Date.now();
    activateGame();
  };
  win.on('closed', () => app.quit()); // without the overlay window nothing is left to show (the timer window alone kept the app alive)
  win.on('focus', giveBack); app.on('browser-window-focus', giveBack); app.on('activate', giveBack);

  // Notes -> GitHub issue without leaving the game: needs a fine-grained token (Issues: read/write on this repo only) that the user pastes once. It stays in this computer's app data, never in the repo.
  let lastSend = { t: '', at: 0 };
  const tokFile = () => path.join(app.getPath('userData'), 'gh-token.txt');
  const getTok = () => { try { return fs.readFileSync(tokFile(), 'utf8').trim(); } catch { return ''; } };
  const stamp = () => { try { const b = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8')).build; return `\n\n---\n_Sent from overlay build ${b} (${process.platform} ${process.arch}) · timer: bg=${state && state.isBG ? 1 : 0} over=${state && state.over ? 1 : 0} gameFront=${gameFront ? 1 : 0} hsOnScreen=${hsOnScreen} up=${timerWin && !timerWin.isDestroyed() && timerWin.isVisible() ? 1 : 0}_`; } catch { return ''; } }; // tells Claude which version the note was written on
  ipcMain.handle('has-token', () => !!getTok());
  ipcMain.handle('set-token', (_, t) => { try { t = String(t || '').trim(); if (t) fs.writeFileSync(tokFile(), t, { mode: 0o600 }); else fs.unlinkSync(tokFile()); return true; } catch { return false; } });
  ipcMain.handle('send-notes', async (_, text) => {
    const tok = getTok(); if (!tok) return { ok: false, why: 'no-token' };
    if (lastSend.t === text && Date.now() - lastSend.at < 20000) return { ok: true, dup: true }; lastSend = { t: text, at: Date.now() };
    try {
      const t = String(text || '').slice(0, 20000), r = await net.fetch('https://api.github.com/repos/riusmas3d7-alt/bg-overlay/issues', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json', 'User-Agent': 'bg-overlay' }, body: JSON.stringify({ title: '[overlay-notes] ' + t.split('\n')[0].slice(0, 60), body: t + stamp() }) });
      return { ok: r.ok, status: r.status, why: r.ok ? '' : r.status === 401 || r.status === 403 || r.status === 404 ? 'bad-token' : 'http-' + r.status };
    } catch (e) { return { ok: false, why: 'network' }; }
  });
  let lastAsk = { t: '', at: 0 };
  ipcMain.handle('ask-notes', async (_, text) => { // a question for Claude (no update): GitHub issue titled [overlay-question], answered by a comment
    const tok = getTok(); if (!tok) return { ok: false, why: 'no-token' };
    text = String(text || '').slice(0, 20000); if (lastAsk.t === text && Date.now() - lastAsk.at < 20000) return { ok: false, why: 'dup' }; lastAsk = { t: text, at: Date.now() };
    try {
      const r = await net.fetch('https://api.github.com/repos/riusmas3d7-alt/bg-overlay/issues', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json', 'User-Agent': 'bg-overlay' }, body: JSON.stringify({ title: '[overlay-question] ' + text.split('\n')[0].slice(0, 60), body: text + stamp() }) });
      const j = r.ok ? await r.json() : {};
      return { ok: r.ok, n: j.number || 0, why: r.ok ? '' : r.status === 401 || r.status === 403 || r.status === 404 ? 'bad-token' : 'http-' + r.status };
    } catch (e) { return { ok: false, why: 'network' }; }
  });
  ipcMain.handle('check-asks', async (_, nums) => { // answers = comments of the owner on the question issues
    const out = [], tok = getTok();
    for (const n of (Array.isArray(nums) ? nums : []).slice(0, 10)) {
      if (!Number.isInteger(n) || n < 1) continue;
      try {
        const r = await net.fetch(`https://api.github.com/repos/riusmas3d7-alt/bg-overlay/issues/${n}/comments?per_page=30`, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'bg-overlay', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) } });
        if (!r.ok) continue;
        const l = (await r.json()).filter(c => c.user && c.user.login === 'riusmas3d7-alt');
        if (l.length) out.push({ n, answer: String(l[l.length - 1].body || '').slice(0, 4000) });
      } catch {}
    }
    return out;
  });
  ipcMain.handle('copy', (_, t) => { try { clipboard.writeText(String(t)); return clipboard.readText() === String(t); } catch { return false; } });
  ipcMain.handle('init', () => ({ comps: loadComps(), shared: loadShared(), fr: frData, pool, spells, tw, imgs, imgsByName, state, icons }));
  ipcMain.on('interactive', (_, on) => win.setIgnoreMouseEvents(!on, { forward: true }));
  ipcMain.on('open', (_, u) => { if (/^https:\/\/hsreplay\.net\//.test(u) || /^https:\/\/github\.com\/riusmas3d7-alt\/bg-overlay\/issues\/new\?/.test(u)) shell.openExternal(u); });
  ipcMain.on('opacity', (_, v) => win.setOpacity(v));
  let lastAct = 0; // a click on a module may deactivate Hearthstone: hand activation straight back
  ipcMain.on('clicked', () => {
    if (!keep || front !== 'Hearthstone' || win.isFocusable() || Date.now() - lastAct < 150) return; lastAct = Date.now();
    activateGame();
  });
  ipcMain.on('focusable', (_, on) => { try { if (on) { win.setFocusable(true); if (MAC) { try { app.focus({ steal: true }); } catch {} } win.show(); win.focus(); win.webContents.focus(); } else { win.setFocusable(false); activateGame(); } } catch {} }); // Notes text box needs keyboard focus
  ipcMain.on('keep', (_, v) => { keep = !!v; });
  ipcMain.on('autohide', (_, v) => { autoHide = !!v; });
  // Remember which app is in front (so the overlay only hands focus back if Hearthstone really was the active app).
  const { execFile } = require('child_process');
  const onFront = name => {
    if (!win || win.isDestroyed()) return; // the overlay window was closed: the front-app probes can still answer after that
    const own = /Electron|BG Overlay/i.test(name); if (!own) front = name; note('Front app seen: ' + name);
    const timerUp = !!(timerWin && !timerWin.isDestroyed() && timerWin.isVisible()), onGame = (own && !timerUp) || /Hearthstone/i.test(name); // our own app in front while the timer shows = a click on the timer, not a return to the game
    frontIsGame = onGame; gameFront = onGame && hsOnScreen !== false; updateTimer();
    if (autoHide && !onGame && win.isVisible() && !userHidden) { if (!autoHidden) { send('mini', true); autoHidden = true; } }
    else if (autoHidden && (onGame || !autoHide) && !userHidden) { send('mini', false); autoHidden = false; }
  };
  // Hearthstone on another desktop (Space): the app in front may still read as Hearthstone, so also ask whether one of its windows is on the screen now.
  if (MAC) { let busy = false, hsSeen = false; const JXA = "ObjC.import('CoreGraphics'); var l = ObjC.deepUnwrap(ObjC.castRefToObject($.CGWindowListCopyWindowInfo($.kCGWindowListOptionOnScreenOnly | $.kCGWindowListExcludeDesktopElements, 0))); String(l.filter(function (w) { return w.kCGWindowOwnerName === 'Hearthstone' && w.kCGWindowLayer === 0; }).length)";
    setInterval(() => {
      if (busy || !win || win.isDestroyed() || !state || !state.isBG || state.over) return; busy = true;
      execFile('/usr/bin/osascript', ['-l', 'JavaScript', '-e', JXA], { timeout: 4000 }, (e, out) => {
        busy = false; const n = parseInt(String(out || '').trim(), 10);
        if (e || isNaN(n)) { note('Screen probe failed'); return; }
        const v = n > 0; if (v) hsSeen = true; if (!v && !hsSeen) return; /* never trust 'absent' before the game window was seen once (window name mismatch) */ if (v !== hsOnScreen) { hsOnScreen = v; gameFront = frontIsGame && hsOnScreen !== false; updateTimer(); note('Hearthstone window on screen: ' + v); }
      });
    }, 1500); }
  if (MAC) setInterval(() => execFile('/usr/bin/lsappinfo', ['front'], (e, out) => {
    if (!win || win.isDestroyed()) return;
    const asn = (out || '').trim(); if (e || !asn) return;
    execFile('/usr/bin/lsappinfo', ['info', '-only', 'name', asn], (e2, o2) => { const x = /"LSDisplayName"="([^"]*)"/.exec(o2 || ''); if (x) onFront(x[1]); });
  }), 700);
  if (WIN) { // one long-running PowerShell prints the foreground process name every ~0.7 s
    try {
      const ps1 = path.join(os.tmpdir(), 'bg-overlay-front.ps1');
      fs.writeFileSync(ps1, 'Add-Type @"\nusing System; using System.Runtime.InteropServices;\npublic class FG { [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow(); [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid); }\n"@\n$ErrorActionPreference="SilentlyContinue"\nwhile($true){ $p=0; [void][FG]::GetWindowThreadProcessId([FG]::GetForegroundWindow(),[ref]$p); $n=(Get-Process -Id $p).ProcessName; [Console]::Out.WriteLine($n); [Console]::Out.Flush(); Start-Sleep -Milliseconds 700 }\n');
      const ch = require('child_process').spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', ps1], { windowsHide: true });
      let buf = ''; ch.stdout.on('data', d => { buf += d; const l = buf.split(/\r?\n/); buf = l.pop(); const n = l.filter(Boolean).pop(); if (n) onFront(n); });
      ch.on('error', e => note('Foreground watcher failed: ' + e.message));
      app.on('will-quit', () => { try { ch.kill(); } catch {} });
    } catch (e) { note('Foreground watcher error: ' + e.message); }
  }
  // ---- Self-update from GitHub (public repo, or private with a token in ~/.bg-overlay-token)
  const fs2 = require('fs'), os2 = require('os'), path2 = require('path');
  const PK = () => JSON.parse(fs2.readFileSync(path2.join(__dirname, 'package.json'), 'utf8'));
  const tok = () => { try { return fs2.readFileSync(path2.join(os2.homedir(), '.bg-overlay-token'), 'utf8').trim(); } catch { return ''; } };
  const gh = url => net.fetch(url, { headers: { 'User-Agent': 'bg-overlay', ...(tok() ? { Authorization: 'token ' + tok() } : {}) } });
  const upd = o => send('update', o);
  let remoteBuild = 0;
  async function checkUpdate() {
    try {
      const pk = PK(), r = await gh(`https://raw.githubusercontent.com/${pk.repo}/main/package.json`);
      if (!r.ok) throw new Error('HTTP ' + r.status + (r.status === 404 ? ' (private repo? add a token in ~/.bg-overlay-token)' : ''));
      remoteBuild = +(await r.json()).build || 0; upd({ local: pk.build, remote: remoteBuild, avail: remoteBuild > pk.build });
    } catch (e) { upd({ local: PK().build, error: e.message }); }
  }
  async function runUpdate() {
    try {
      const pk = PK(); upd({ local: pk.build, busy: 'Downloading…' });
      const r = await gh(`https://codeload.github.com/${pk.repo}/zip/refs/heads/main`); if (!r.ok) throw new Error('HTTP ' + r.status);
      const dir = fs2.mkdtempSync(path2.join(os2.tmpdir(), 'bgo-')), zip = path2.join(dir, 'u.zip');
      fs2.writeFileSync(zip, Buffer.from(await r.arrayBuffer()));
      const run = (c, a) => new Promise((res, rej) => require('child_process').execFile(c, a, e => (e ? rej(e) : res())));
      upd({ local: pk.build, busy: 'Installing…' });
      if (WIN) {
        await run('powershell.exe', ['-NoProfile', '-Command', `Expand-Archive -LiteralPath '${zip}' -DestinationPath '${path2.join(dir, 'x')}' -Force`]);
        const top = fs2.readdirSync(path2.join(dir, 'x'))[0];
        await run('powershell.exe', ['-NoProfile', '-Command', `Copy-Item -Path '${path2.join(dir, 'x', top)}\\*' -Destination '${__dirname}' -Recurse -Force`]);
      } else {
        await run('/usr/bin/ditto', ['-xk', zip, path2.join(dir, 'x')]);
        const top = fs2.readdirSync(path2.join(dir, 'x'))[0];
        await run('/bin/cp', ['-R', path2.join(dir, 'x', top) + '/.', __dirname + '/']);
      }
      upd({ local: pk.build, busy: 'Restarting…' });
      setTimeout(() => { app.relaunch(); app.exit(0); }, 600);
    } catch (e) { upd({ local: PK().build, error: 'Update failed: ' + e.message }); }
  }
  ipcMain.on('update-check', checkUpdate);
  ipcMain.on('update-run', runUpdate);
  setTimeout(checkUpdate, 4000); setInterval(checkUpdate, 15 * 60 * 1000);
  ipcMain.on('quit', () => app.quit());
  ipcMain.on('retribes', () => { lobby.tribes = []; lobby.tries = 0; lobby.last = null; lobby.off = !!(state && (state.turn || 0) > 2); try { tracker.resetTribes(); } catch {} schedule(); }); // the banner is only readable while picking the hero: later, the tribes come from the tavern
  ipcMain.on('restart', () => { setTimeout(() => { app.relaunch(); app.exit(0); }, 300); });
  let di = Math.max(0, screen.getAllDisplays().findIndex(d => d.id === startDisp.id));
  globalShortcut.register('CommandOrControl+Shift+M', () => { const ds = screen.getAllDisplays(); di = (di + 1) % ds.length; win.setBounds(ds[di].bounds); try { fs.writeFileSync(dispFile, JSON.stringify({ id: ds[di].id })); } catch {} }); // the chosen screen is remembered for the next launch
  globalShortcut.register('CommandOrControl+Shift+F', () => { win.setFocusable(!win.isFocusable()); note('Focusable: ' + win.isFocusable()); schedule(); });
  globalShortcut.register('CommandOrControl+Shift+H', () => { if (win.isVisible()) { win.hide(); userHidden = true; } else { win.showInactive(); send('mini', false); userHidden = false; autoHidden = false; } });
  globalShortcut.register('CommandOrControl+Shift+D', () => send('cmd', 'dock'));

  ensureLogConfig();
  logsDir = findLogsDir();
  const [cards, hs] = await Promise.all([loadCards(), loadHsbg()]);
  if (!cards) note('No card data: names and pool unavailable (check your connection)');
  tracker = new Tracker(cards || { base: () => null, pool: [] });
  // Tavern pool = HearthstoneJSON's Battlegrounds pool flags (excludes buddies, tokens, Timewarp); hsbg.cards supplies images and Timewarp cards.
  const hj = cards && cards.pool ? cards.pool.filter(m => !/BGDUO/.test(m.id)) : [];
  pool = hj.length > 60 ? hj : hs ? hs.pool : [];
  spells = cards && cards.spells && cards.spells.length ? cards.spells.filter(m => !/BGDUO/.test(m.id)) : hs ? hs.spells : [];
  imgs = hs ? hs.imgs : {}; imgsByName = hs ? hs.imgsByName : {}; tw = hs ? hs.tw : [];
  if (!hj.length && hs) pool = hs.pool;
  const NOT_IN_GAME = /^rot[\s-]*hide gnoll$/i; // cards present in the data but missing from the game
  pool = pool.filter(c => !NOT_IN_GAME.test(c.name)); tw = tw.filter(c => !NOT_IN_GAME.test(c.name));
  const perTier = l => [1, 2, 3, 4, 5, 6, 7].map(t => l.filter(m => m.tier === t).length).join('/');
  note(`Pool source: ${hj.length > 60 ? 'HearthstoneJSON flags' : 'hsbg.cards'} (${pool.length} minions per tier 1-7: ${perTier(pool)}; ${spells.length} spells)`);
  if (0) note(hs ? `Pool source: hsbg.cards (current season: ${pool.length} minions, ${spells.length} spells, ${tw.length} timewarp cards)` : 'Pool source: HearthstoneJSON (hsbg.cards unavailable)');
  if (hs) note('hsbg meta: ' + JSON.stringify(hs.meta));
  note(`Timewarp cards: ${tw.filter(c => c.period === 'minor').length} minor / ${tw.filter(c => c.period === 'major').length} major`);
  icons = loadIcons(cards, hs);
  send('pool', { pool, spells, tw, imgs, imgsByName });
  send('icons', icons);
  loadFr().then(d => { frData = d; if (d) send('fr', d); });
  schedule();
  timer = setInterval(tick, 500);
  setInterval(pollLobby, 1000); setInterval(pollEnd, 1500);
  setInterval(updateTimer, 500);
  setInterval(pollGameTimer, 1500);
  try { me = JSON.parse(fs.readFileSync(meFile(), 'utf8')).me || null; } catch {}
  if (me) lookup(me, 55000);
  setInterval(() => { if (me) { lookup(me, 55000); sendMy(); } }, 30000);
  setInterval(() => { if (me && Date.now() < fastUntil) { lookup(me, 10000); sendMy(); } }, 15000); // just after a game: poll faster
});
app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => { globalShortcut.unregisterAll(); clearInterval(timer); });
