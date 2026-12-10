'use strict';
// Reads the game's own turn timer (the number shown on the right-middle of the screen, where the End Turn button is) with screen capture + macOS Vision OCR.
const { execFile } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const REGION = { x: .72, y: .34, w: .27, h: .30 }; // fraction of the display
const run = (cmd, args, ms = 12000) => new Promise(res => execFile(cmd, args, { timeout: ms }, (e, so, se) => res({ e, out: String(so || ''), err: String(se || '') })));
function parse(text) { // "0:45" or "45" -> seconds, else null
  for (const l of String(text || '').split('\n').map(s => s.trim())) {
    let m = /^(\d{1,2}):(\d{2})$/.exec(l); if (m) return +m[1] * 60 + +m[2];
    m = /^(\d{1,3})$/.exec(l); if (m && +m[1] >= 1 && +m[1] <= 300) return +m[1];
  }
  return null;
}
async function read(bounds, dir) {
  const png = path.join(os.tmpdir(), 'bg-overlay-timer.png'), b = bounds;
  const x = Math.round(b.x + b.width * REGION.x), y = Math.round(b.y + b.height * REGION.y), w = Math.round(b.width * REGION.w), h = Math.round(b.height * REGION.h);
  try { fs.unlinkSync(png); } catch {}
  const cap = await run('/usr/sbin/screencapture', ['-x', '-t', 'png', '-R', `${x},${y},${w},${h}`, png]);
  if (cap.e || !fs.existsSync(png)) return { ok: false, why: 'capture failed: ' + (cap.err || (cap.e && cap.e.message) || 'no file') };
  const o = await run('/usr/bin/osascript', ['-l', 'JavaScript', path.join(dir, 'ocr.js'), png]);
  if (o.e) return { ok: false, why: 'ocr failed: ' + (o.err || o.e.message).slice(0, 200) };
  const text = o.out.trim(); return { ok: true, text: text.slice(0, 120), value: parse(text) };
}
module.exports = { read, parse };
