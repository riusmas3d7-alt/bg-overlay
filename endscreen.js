'use strict';
// Reads the end-of-game banner ("8th Place", "Rating 9120 -89") from the screen (screen capture + macOS Vision OCR).
const { execFile } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const run = (cmd, args, ms = 15000) => new Promise(res => execFile(cmd, args, { timeout: ms }, (e, so, se) => res({ e, out: String(so || ''), err: String(se || '') })));
const MINUS = /[\-−–—]/;
function parse(text) {
  const t = String(text || '').replace(/[−–—]/g, '-'), pm = /(\d{1,2})\s*(?:st|nd|rd|th|e|er)\s*(?:place|place|position)/i.exec(t);
  const i = t.search(/rating|cote|classement/i); if (i < 0) return { place: pm ? +pm[1] : 0 };
  const after = t.slice(i), rm = /(\d{3,5})/.exec(after); if (!rm) return { place: pm ? +pm[1] : 0 };
  const rest = after.slice(rm.index + rm[0].length), dm = /([+\-])\s?(\d{1,3})(?!\d)/.exec(rest);
  return { place: pm ? +pm[1] : 0, rating: +rm[1], delta: dm ? (dm[1] === '-' ? -1 : 1) * +dm[2] : null };
}
async function read(bounds, dir) {
  const png = path.join(os.tmpdir(), 'bg-overlay-end.png'), b = bounds;
  const x = Math.round(b.x + b.width * .2), y = Math.round(b.y + b.height * .1), w = Math.round(b.width * .6), h = Math.round(b.height * .85);
  try { fs.unlinkSync(png); } catch {}
  const cap = await run('/usr/sbin/screencapture', ['-x', '-t', 'png', '-R', `${x},${y},${w},${h}`, png]);
  if (cap.e || !fs.existsSync(png)) return { ok: false, why: 'capture failed: ' + (cap.err || (cap.e && cap.e.message) || 'no file') };
  const o = await run('/usr/bin/osascript', ['-l', 'JavaScript', path.join(dir, 'ocr.js'), png]);
  if (o.e) return { ok: false, why: 'ocr failed: ' + (o.err || o.e.message).slice(0, 200) };
  const text = o.out.trim();
  return { ok: true, text: text.slice(0, 300), ...parse(text) };
}
module.exports = { read, parse };
