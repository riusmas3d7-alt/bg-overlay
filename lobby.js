'use strict';
// Reads the 5 tribes of the lobby from the "Choose a Hero" banner (screen capture + macOS Vision OCR).
const { execFile } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const WORDS = [[/murloc/i, 'MURLOC'], [/\bbeast/i, 'BEAST'], [/\bmech/i, 'MECHANICAL'], [/demon/i, 'DEMON'], [/dragon/i, 'DRAGON'], [/elemental/i, 'ELEMENTAL'],
  [/pirate/i, 'PIRATE'], [/quilboar/i, 'QUILBOAR'], [/\bnaga/i, 'NAGA'], [/undead/i, 'UNDEAD'], [/aberration/i, 'ABERRATION']];
function parseTribes(text) {
  const out = []; for (const [re, r] of WORDS) if (re.test(text || '') && !out.includes(r)) out.push(r); return out;
}
const run = (cmd, args, ms = 15000) => new Promise(res => execFile(cmd, args, { timeout: ms }, (e, so, se) => res({ e, out: String(so || ''), err: String(se || '') })));
async function read(bounds, dir) {
  const png = path.join(os.tmpdir(), 'bg-overlay-banner.png'), b = bounds;
  const x = Math.round(b.x + b.width * .2), y = Math.round(b.y), w = Math.round(b.width * .6), h = Math.round(b.height * .3);
  try { fs.unlinkSync(png); } catch {}
  const cap = await run('/usr/sbin/screencapture', ['-x', '-t', 'png', '-R', `${x},${y},${w},${h}`, png]);
  if (cap.e || !fs.existsSync(png)) return { ok: false, why: 'capture failed: ' + (cap.err || (cap.e && cap.e.message) || 'no file') };
  const o = await run('/usr/bin/osascript', ['-l', 'JavaScript', path.join(dir, 'ocr.js'), png]);
  if (o.e) return { ok: false, why: 'ocr failed: ' + (o.err || o.e.message).slice(0, 200) };
  const text = o.out.trim();
  return { ok: true, text: text.slice(0, 300), tribes: parseTribes(text) };
}
module.exports = { read, parseTribes };
