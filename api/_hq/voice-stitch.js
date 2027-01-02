// api/_hq/voice-stitch.js · joins the stretches of one voice note into one normal audio file. Jan 1 2027. Plain Node, no packages.
// A phone hands over its recording as a stream: an opening part, then small fragments. Each time the microphone was given back (a call, a
// locked screen) a new stream starts. This file takes the sound frames out of every stream and writes them into one plain file with a full
// index, so the length is right, a tap anywhere in the player works, and no sound is made again or changed.
//
//   stitch([{ idx, mime, data, ms }], { at }) -> [{ ext, type, data, ms, from: [idx…], raw }]      one file in the normal case
//
// RULE: no words are lost here either. Every frame of sound that came in must be in the file. A stretch this file cannot read fully is kept
// exactly as it came, as a file of its own. Two stretches with a different sound format (a headset was plugged in) also stay two files.
'use strict';

const SCRAP = 1600;   // bytes. At most one frame that was cut in half at the very end may be left out: it holds no sound anybody could play

/* ---------- mp4: boxes ---------- */
const MAC_1904 = 2082844800;
function boxes(b, from, to) {
  const out = [];
  for (let p = from; p + 8 <= to;) {
    let size = b.readUInt32BE(p), head = 8;
    const type = b.toString('latin1', p + 4, p + 8);
    if (!/^[ -~\xa9]{4}$/.test(type)) break;
    if (size === 1) { if (p + 16 > to) break; size = Number(b.readBigUInt64BE(p + 8)); head = 16; } else if (size === 0) size = to - p;
    if (size < head) break;
    out.push({ type, at: p, body: p + head, end: Math.min(p + size, to), cut: p + size > to });
    p += size;
  }
  return out;
}
const kid = (b, x, type) => x && boxes(b, x.body, x.end).find(y => y.type === type);
const walk = (b, x, ...path) => path.reduce((y, t) => kid(b, y, t), x);
const u32 = (b, p) => b.readUInt32BE(p);
const word = (b, p, wide) => (wide ? Number(b.readBigUInt64BE(p)) : b.readUInt32BE(p));

// What makes two stretches the same kind of sound: codec, channels, rate and the codec's own setup. Bit rates in the box may differ.
function soundKey(entry) {
  const four = entry.toString('latin1', 4, 8), base = four + '|' + entry.readUInt16BE(24) + '|' + entry.readUInt32BE(32);
  const e = entry.indexOf('esds', 36, 'latin1');
  if (e > 0) {
    for (let p = e + 8; p + 2 < entry.length;) {       // descriptors: tag, length, body
      const tag = entry[p++]; let len = 0, c; do { c = entry[p++]; len = len * 128 + (c & 127); } while (c & 128 && p < entry.length);
      if (tag === 3) p += 3 + ((entry[p + 2] & 128) ? 2 : 0); else if (tag === 4) p += 13; else if (tag === 5) return base + '|' + entry.toString('hex', p, p + len); else p += len;
    }
  }
  const o = entry.indexOf('dOps', 36, 'latin1');
  if (o > 0) return base + '|' + entry[o + 5] + '|' + entry[o + 14];   // opus: channels and how they are mapped
  return base + '|' + entry.toString('hex', 36);
}

// The frames a plain sample table points at. Some phones put the first seconds there and the rest in fragments.
function tableFrames(b, stbl) {
  const stsz = kid(b, stbl, 'stsz'), count = stsz ? u32(b, stsz.body + 8) : 0;
  if (!count) return [];
  const one = u32(b, stsz.body + 4), stts = kid(b, stbl, 'stts'), stsc = kid(b, stbl, 'stsc'), far = kid(b, stbl, 'co64'), stco = far || kid(b, stbl, 'stco');
  if (!stts || !stsc || !stco) throw new Error('table');
  const size = i => one || u32(b, stsz.body + 12 + i * 4), chunks = u32(b, stco.body + 4), rules = u32(b, stsc.body + 4), out = [];
  const times = []; for (let i = 0, n = u32(b, stts.body + 4); i < n; i++) times.push([u32(b, stts.body + 8 + i * 8), u32(b, stts.body + 12 + i * 8)]);
  let s = 0, t = 0, left = times.length ? times[0][0] : 0;
  for (let c = 1, r = 0; c <= chunks && s < count; c++) {
    while (r + 1 < rules && u32(b, stsc.body + 8 + (r + 1) * 12) <= c) r++;
    let off = far ? word(b, stco.body + 8 + (c - 1) * 8, true) : u32(b, stco.body + 8 + (c - 1) * 4);
    for (let k = u32(b, stsc.body + 12 + r * 12); k > 0 && s < count; k--, s++) {
      while (!left && t + 1 < times.length) left = times[++t][0];
      out.push({ off, size: size(s), dur: times[t] ? times[t][1] : 0 }); left--; off += size(s);
    }
  }
  return out;
}

function readMp4(b) {
  const top = boxes(b, 0, b.length), moov = top.find(x => x.type === 'moov' && !x.cut);
  if (!moov) throw new Error('no opening part');
  const trak = boxes(b, moov.body, moov.end).filter(x => x.type === 'trak').find(x => { const h = walk(b, x, 'mdia', 'hdlr'); return h && b.toString('latin1', h.body + 8, h.body + 12) === 'soun'; });
  if (!trak) throw new Error('no sound');
  const tkhd = kid(b, trak, 'tkhd'), mdhd = walk(b, trak, 'mdia', 'mdhd'), stbl = walk(b, trak, 'mdia', 'minf', 'stbl'), stsd = kid(b, stbl, 'stsd');
  const id = u32(b, tkhd.body + (b[tkhd.body] === 1 ? 20 : 12)), scale = u32(b, mdhd.body + (b[mdhd.body] === 1 ? 20 : 12));
  if (!stsd || !scale || u32(b, stsd.body + 4) !== 1) throw new Error('format');
  const entry = b.subarray(stsd.body + 8, stsd.end), trex = boxes(b, (kid(b, moov, 'mvex') || { body: 0 }).body, (kid(b, moov, 'mvex') || { end: 0 }).end).find(x => x.type === 'trex' && u32(b, x.body + 4) === id);
  const base = { dur: trex ? u32(b, trex.body + 12) : 0, size: trex ? u32(b, trex.body + 16) : 0 };
  const frames = tableFrames(b, stbl);
  for (const m of top) {
    if (m.type !== 'moof' || m.cut) continue;
    let after = m.at;                                            // where the next track's sound starts when a box does not say
    for (const t of boxes(b, m.body, m.end)) {
      if (t.type !== 'traf') continue;
      const h = kid(b, t, 'tfhd'), fl = u32(b, h.body) & 0xffffff; let p = h.body + 8, from = fl & 0x20000 ? m.at : after, dur = base.dur, size = base.size;
      if (fl & 1) { from = word(b, p, true); p += 8; } if (fl & 2) p += 4; if (fl & 8) { dur = u32(b, p); p += 4; } if (fl & 16) { size = u32(b, p); p += 4; }
      let off = from; const mine = u32(b, h.body + 4) === id;
      for (const r of boxes(b, t.body, t.end)) {
        if (r.type !== 'trun') continue;
        const f = u32(b, r.body) & 0xffffff, n = u32(b, r.body + 4); let q = r.body + 8;
        if (f & 1) { off = from + b.readInt32BE(q); q += 4; } if (f & 4) q += 4;
        for (let i = 0; i < n; i++) {
          let d = dur, z = size;
          if (f & 0x100) { d = u32(b, q); q += 4; } if (f & 0x200) { z = u32(b, q); q += 4; } if (f & 0x400) q += 4; if (f & 0x800) q += 4;
          if (mine) frames.push({ off, size: z, dur: d }); off += z;
        }
      }
      after = off;
    }
  }
  const tail = top.length ? b.length - top[top.length - 1].end : b.length;
  const good = frames.filter(x => x.size > 0 && x.off + x.size <= b.length), sound = top.filter(x => x.type === 'mdat').reduce((n, x) => n + x.end - x.body, 0);
  const used = good.reduce((n, x) => n + x.size, 0);
  if (!good.length || tail > SCRAP || sound - used > SCRAP || used > sound) throw new Error('sound left over');      // never a file with words missing
  return { box: 'mp4', key: 'mp4|' + scale + '|' + soundKey(entry), scale, entry: Buffer.from(entry), frames: good.map(x => ({ d: b.subarray(x.off, x.off + x.size), dur: x.dur })), ms: good.reduce((n, x) => n + x.dur, 0) * 1000 / scale };
}

const box = (type, ...parts) => { const body = Buffer.concat(parts), h = Buffer.alloc(8); h.writeUInt32BE(body.length + 8, 0); h.write(type, 4, 'latin1'); return Buffer.concat([h, body]); };
const list32 = v => { const x = Buffer.alloc(v.length * 4); for (let i = 0; i < v.length; i++) x.writeUInt32BE(v[i] >>> 0, i * 4); return x; };
const n32 = (...v) => list32(v);
const n16 = (...v) => { const x = Buffer.alloc(v.length * 2); v.forEach((n, i) => x.writeUInt16BE(n & 0xffff, i * 2)); return x; };
const GRID = n32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);   // the "do not turn the picture" grid every mp4 carries

function writeMp4(list, at) {
  const { scale, entry } = list[0], frames = [].concat(...list.map(x => x.frames)), PER = 50, when = Math.floor((at || 0) / 1000) + MAC_1904;
  const total = frames.reduce((n, x) => n + x.dur, 0), times = [];
  for (const x of frames) { const z = times[times.length - 1]; if (z && z[1] === x.dur) z[0]++; else times.push([1, x.dur]); }
  const chunks = Math.ceil(frames.length / PER), last = frames.length % PER;
  const stsc = last && chunks > 1 ? n32(0, 2, 1, PER, 1, chunks, last, 1) : n32(0, 1, 1, last && chunks === 1 ? last : PER, 1);
  const head = start => {
    const places = []; let off = start; frames.forEach((x, i) => { if (i % PER === 0) places.push(off); off += x.d.length; });
    const stbl = box('stbl', box('stsd', n32(0, 1), entry), box('stts', n32(0, times.length), list32(times.flat())), box('stsc', stsc), box('stsz', n32(0, 0, frames.length), list32(frames.map(x => x.d.length))), box('stco', n32(0, chunks), list32(places)));
    const minf = box('minf', box('smhd', n32(0, 0)), box('dinf', box('dref', n32(0, 1), box('url ', n32(1)))), stbl);
    const mdia = box('mdia', box('mdhd', n32(0, when, when, scale, total), n16(0x55c4, 0)), box('hdlr', n32(0, 0), Buffer.from('soun', 'latin1'), n32(0, 0, 0), Buffer.from('SoundHandler\0', 'latin1')), minf);
    const trak = box('trak', box('tkhd', n32(7, when, when, 1, 0, total, 0, 0), n16(0, 0, 0x100, 0), GRID, n32(0, 0)), mdia);
    return box('moov', box('mvhd', n32(0, when, when, scale, total, 0x10000), n16(0x100, 0), n32(0, 0), GRID, n32(0, 0, 0, 0, 0, 0, 2)), trak);
  };
  const aac = entry.toString('latin1', 4, 8) === 'mp4a';
  const ftyp = box('ftyp', Buffer.from(aac ? 'M4A ' : 'isom', 'latin1'), n32(512), Buffer.from(aac ? 'M4A mp42isom' : 'isomiso2mp42', 'latin1'));
  const moov = head(ftyp.length + head(0).length + 8), sound = Buffer.concat(frames.map(x => x.d)), h = Buffer.alloc(8);
  h.writeUInt32BE(sound.length + 8, 0); h.write('mdat', 4, 'latin1');
  return { ext: aac ? 'm4a' : 'mp4', type: 'audio/mp4', data: Buffer.concat([ftyp, moov, h, sound]), ms: total * 1000 / scale };
}

/* ---------- webm: elements ---------- */
const TOP = { 0x1549a966: 1, 0x1654ae6b: 1, 0x1f43b675: 1, 0x1c53bb6b: 1, 0x114d9b74: 1, 0x1254c367: 1, 0x1043a770: 1, 0x1941a469: 1 };
function item(b, p, to) {                                        // one element: its name, where its body starts and ends. open: it does not say how long it is
  if (p >= to) return null;
  let n = 1, m = 0x80; while (n < 5 && !(b[p] & m)) { n++; m >>= 1; } if (n > 4 || p + n >= to) return null;
  let id = 0; for (let i = 0; i < n; i++) id = id * 256 + b[p + i];
  let q = p + n, k = 1, w = 0x80; while (k < 9 && !(b[q] & w)) { k++; w >>= 1; } if (k > 8 || q + k > to) return null;
  let size = b[q] & (w - 1), ones = size === w - 1; for (let i = 1; i < k; i++) { size = size * 256 + b[q + i]; ones = ones && b[q + i] === 255; }
  q += k; return { id, at: p, body: q, end: ones ? to : Math.min(q + size, to), open: ones, cut: !ones && q + size > to };
}
function items(b, from, to) { const out = []; for (let p = from, x; (x = item(b, p, to)); p = x.end) out.push(x); return out; }
const num = (b, x) => { let v = 0; for (let i = x.body; i < x.end; i++) v = v * 256 + b[i]; return v; };
const find = (b, x, id) => x && items(b, x.body, x.end).find(y => y.id === id);
// How long one opus packet plays, from its first byte.
function opusMs(d) { const c = d[0] >> 3, f = c < 12 ? [10, 20, 40, 60][c & 3] : c < 16 ? [10, 20][c & 1] : [2.5, 5, 10, 20][c & 3], k = d[0] & 3; return f * (k === 0 ? 1 : k < 3 ? 2 : (d[1] & 63) || 1); }

function readWebm(b) {
  const head = item(b, 0, b.length); if (!head || head.id !== 0x1a45dfa3) throw new Error('no opening part');
  const seg = item(b, head.end, b.length); if (!seg || seg.id !== 0x18538067) throw new Error('no opening part');
  let scale = 1000000, tracks = null, info = null; const frames = []; let left = 0;
  const blocks = (from, to) => {                                 // the inside of one cluster -> where it really ended
    let t = 0, p = from;
    for (let x; (x = item(b, p, to)); p = x.end) {
      if (TOP[x.id]) return p;
      if (x.cut) { left += x.end - x.body; return to; }          // a last frame that was cut off in the middle
      if (x.id === 0xe7) t = num(b, x);
      const y = x.id === 0xa3 ? x : x.id === 0xa0 ? find(b, x, 0xa1) : null;
      if (y) { const n = b[y.body] & 0x80 ? 1 : 2; frames.push({ t: t + b.readInt16BE(y.body + n), flags: b[y.body + n + 2], d: b.subarray(y.body + n + 3, y.end) }); }
    }
    left += to - p; return to;
  };
  let p = seg.body;
  for (let x; (x = item(b, p, seg.end));) {
    if (x.id === 0x1549a966) { info = x; const s = find(b, x, 0x2ad7b1); if (s) scale = num(b, s); }
    if (x.id === 0x1654ae6b) tracks = x;
    if (x.id === 0x1f43b675) { const e = blocks(x.body, x.end); p = x.open ? e : x.end; } else p = x.end;
  }
  left += seg.end - p;
  if (!tracks || tracks.cut || !info || !frames.length || left > SCRAP) throw new Error('sound left over');
  const track = items(b, tracks.body, tracks.end).find(x => x.id === 0xae && num(b, find(b, x, 0x83) || { body: 0, end: 0 }) === 2); if (!track) throw new Error('no sound');
  const codec = find(b, track, 0x86), priv = find(b, track, 0x63a2), audio = find(b, track, 0xe1), ch = audio && find(b, audio, 0x9f), name = b.toString('latin1', codec.body, codec.end), opus = /^A_OPUS/.test(name);
  const first = frames[0].t, unit = scale / 1000000, all = frames.map(x => ({ t: (x.t - first) * unit, flags: x.flags, d: x.d })), end = all[all.length - 1];
  const ms = end.t + (opus && !(end.flags & 6) ? opusMs(end.d) : all.length > 1 ? end.t - all[all.length - 2].t : 20);
  return { box: 'webm', key: 'webm|' + name + '|' + (ch ? num(b, ch) : 1) + '|' + (opus ? '' : priv ? b.toString('hex', priv.body, priv.end) : ''), head: b.subarray(head.at, head.end), tracks: b.subarray(tracks.at, tracks.end), track: num(b, find(b, track, 0xd7)), frames: all, ms };
}
const el = (id, ...parts) => {                                   // one element with its length written in 8 bytes, so a place never moves
  const body = Buffer.concat(parts), name = Buffer.from(id.toString(16).padStart(id > 0xffffff ? 8 : id > 0xffff ? 6 : id > 0xff ? 4 : 2, '0'), 'hex'), len = Buffer.alloc(8);
  len.writeBigUInt64BE(BigInt(body.length) | (1n << 56n), 0); return Buffer.concat([name, len, body]);
};
const n64 = v => { const x = Buffer.alloc(8); x.writeBigUInt64BE(BigInt(v), 0); return x; };
const f64 = v => { const x = Buffer.alloc(8); x.writeDoubleBE(v, 0); return x; };

function writeWebm(list) {
  const { head, tracks, track } = list[0], groups = []; let base = 0, g = null;
  for (const s of list) {
    for (const x of s.frames) {
      const t = Math.round(base + x.t);
      if (!g || t - g.t >= 5000) groups.push(g = { t, parts: [] });
      const h = Buffer.alloc(4); h[0] = 0x80 | track; h.writeInt16BE(t - g.t, 1); h[3] = x.flags | 0x80; g.parts.push(el(0xa3, h, x.d));
    }
    base += s.ms;
  }
  const clusters = groups.map(x => el(0x1f43b675, el(0xe7, n64(x.t)), ...x.parts));
  const info = el(0x1549a966, el(0x2ad7b1, n32(1000000)), el(0x4489, f64(base)), el(0x4d80, Buffer.from('ava-hq')), el(0x5741, Buffer.from('ava-hq')));
  const index = start => { let p = start; return el(0x1c53bb6b, ...groups.map((x, i) => { const c = el(0xbb, el(0xb3, n64(x.t)), el(0xb7, el(0xf7, Buffer.from([track])), el(0xf1, n64(p)))); p += clusters[i].length; return c; })); };
  const cues = index(info.length + tracks.length + index(0).length);
  return { ext: 'webm', type: 'audio/webm', data: Buffer.concat([head, el(0x18538067, info, tracks, cues, ...clusters)]), ms: base };
}

/* ---------- one note ---------- */
function kindOf(b, mime) {
  if (b.length > 8 && b.readUInt32BE(0) === 0x1a45dfa3) return 'webm';
  if (b.length > 8 && b.toString('latin1', 4, 8) === 'ftyp') return 'mp4';
  return /webm/.test(mime || '') ? 'webm' : /mp4|m4a|aac/.test(mime || '') ? 'mp4' : 'bin';
}
function readOne(x) {
  const k = kindOf(x.data, x.mime);
  try {
    const r = k === 'mp4' ? readMp4(x.data) : k === 'webm' ? readWebm(x.data) : null;
    // The phone timed the stretch too. If the joined sound would be much shorter than that, something was not read: keep it as it came.
    if (r && !(x.ms && r.ms + 3000 < x.ms * 0.9)) return Object.assign(r, { idx: x.idx });
  } catch (e) {}
  return { box: 'raw', key: 'raw|' + x.idx, idx: x.idx, raw: { ext: k, type: k === 'webm' ? 'audio/webm' : k === 'mp4' ? 'audio/mp4' : 'application/octet-stream', data: x.data, ms: x.ms || 0 } };
}
function stitch(list, o) {
  const sets = [];
  for (const x of list.map(readOne)) { const z = sets[sets.length - 1]; if (z && z[0].key === x.key && x.box !== 'raw') z.push(x); else sets.push([x]); }
  return sets.map(s => Object.assign({ raw: s[0].box === 'raw', from: s.map(x => x.idx) }, s[0].box === 'raw' ? s[0].raw : s[0].box === 'mp4' ? writeMp4(s, o && o.at) : writeWebm(s)));
}

module.exports = { stitch };
