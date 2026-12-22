// ── AIC FORMATTER v1 (polish 2026-09-28) · one formatter for every text, sheet and email ──
// Dates "Sat, Oct 3" (the year only when it is not this year: "Sat, Jan 9, 2027"), times "7:00 PM",
// in the tenant's own time zone. Never ISO, never a spelled-out number: a value it cannot read is
// printed as given only when it is neither of those, and otherwise not at all.
const AICF = (() => {
  const ZL = { 'America/Chicago': 'CT', 'America/Menominee': 'CT', 'America/New_York': 'ET', 'America/Detroit': 'ET', 'America/Indiana/Indianapolis': 'ET', 'America/Denver': 'MT', 'America/Boise': 'MT', 'America/Phoenix': 'MT', 'America/Los_Angeles': 'PT' };
  const FALLBACK_ZONE = 'America/Chicago';
  const WD3 = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONK = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const WDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const UNIT = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };
  const TEEN = { ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
  const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50 };
  const UNIT_ORD = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9 };
  const TEEN_ORD = { tenth: 10, eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14, fifteenth: 15, sixteenth: 16, seventeenth: 17, eighteenth: 18, nineteenth: 19 };
  const TENS_ORD = { twentieth: 20, thirtieth: 30 };
  const SPELLED = /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|thirteenth|fourteenth|fifteenth|sixteenth|seventeenth|eighteenth|nineteenth|twentieth|thirtieth|noon|midnight)\b/i;
  const ISOISH = /\d{4}-\d{1,2}-\d{1,2}/;

  const zoneOf = (z) => (z && Object.prototype.hasOwnProperty.call(ZL, z) ? z : null);
  const labelOf = (z) => (zoneOf(z) ? ZL[z] : '');
  const clean = (v) => { const s = String(v == null ? '' : v).trim(); return (s && !/^(null|undefined|n\/a|none|not[ _]stated|unknown|unclear)$/i.test(s) && s.indexOf('{{') < 0) ? s : ''; };

  // "twenty ninth" -> 29 · "twenty nine" -> 29 · "third" -> 3 · "oh five" -> 05 (only inside a time)
  const wordsToDigits = (t) => {
    const tk = t.split(' ');
    const out = [];
    for (let i = 0; i < tk.length; i++) {
      const w = tk[i], n = tk[i + 1];
      if (TENS[w] !== undefined && n !== undefined && (UNIT[n] !== undefined || UNIT_ORD[n] !== undefined)) {
        const v = TENS[w] + (UNIT[n] !== undefined ? UNIT[n] : UNIT_ORD[n]);
        out.push(String(v) + (UNIT_ORD[n] !== undefined ? 'th' : '')); i++; continue;
      }
      if (UNIT[w] !== undefined) { out.push(String(UNIT[w])); continue; }
      if (TEEN[w] !== undefined) { out.push(String(TEEN[w])); continue; }
      if (TENS[w] !== undefined) { out.push(String(TENS[w])); continue; }
      if (UNIT_ORD[w] !== undefined) { out.push(UNIT_ORD[w] + 'th'); continue; }
      if (TEEN_ORD[w] !== undefined) { out.push(TEEN_ORD[w] + 'th'); continue; }
      if (TENS_ORD[w] !== undefined) { out.push(TENS_ORD[w] + 'th'); continue; }
      out.push(w);
    }
    return out.join(' ');
  };

  const norm = (raw) => ' ' + String(raw).toLowerCase().replace(/[,]/g, ' ').replace(/\.(?!\d)/g, ' ').replace(/-/g, ' ').replace(/\s+/g, ' ').trim() + ' ';

  // base = a Luxon DateTime in the tenant zone: the day relative words ("tomorrow") count from
  function parseDate(raw, base) {
    const s = clean(raw); if (!s) return null;
    const zone = base.zoneName;
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) { const d = DateTime.fromObject({ year: +m[1], month: +m[2], day: +m[3] }, { zone }); return d.isValid ? d : null; }
    m = s.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
    if (m) {
      let y = m[3] ? +m[3] : base.year; if (y < 100) y += 2000;
      let d = DateTime.fromObject({ year: y, month: +m[1], day: +m[2] }, { zone });
      if (!m[3] && d.isValid && d < base.startOf('day').minus({ days: 1 })) d = d.plus({ years: 1 });
      return d.isValid ? d : null;
    }
    const t = ' ' + wordsToDigits(norm(s).trim()) + ' ';
    if (/ (today|tonight|this morning|this afternoon|this evening) /.test(t)) return base.startOf('day');
    if (/ (tomorrow|tmrw|tomorrow night|tomorrow morning) /.test(t)) return base.startOf('day').plus({ days: 1 });
    let mon = null, day = null, yr = null;
    m = t.match(/ (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* (?:the )?(\d{1,2})(?:st|nd|rd|th)?(?: (\d{4}))? /);
    if (m) { mon = MONK[m[1]]; day = +m[2]; yr = m[3] ? +m[3] : null; }
    else {
      m = t.match(/ (?:the )?(\d{1,2})(?:st|nd|rd|th)? (?:of )?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?: (\d{4}))? /);
      if (m) { mon = MONK[m[2]]; day = +m[1]; yr = m[3] ? +m[3] : null; }
    }
    if (mon && day) {
      let d = DateTime.fromObject({ year: yr || base.year, month: mon, day }, { zone });
      if (!yr && d.isValid && d < base.startOf('day').minus({ days: 1 })) d = d.plus({ years: 1 });
      return d.isValid ? d : null;
    }
    const wd = WDAYS.findIndex((w) => t.indexOf(' ' + w + ' ') >= 0);
    if (wd >= 0) return base.startOf('day').plus({ days: ((wd + 1) - base.weekday + 7) % 7 });
    return null;
  }

  function parseTime(raw) {
    const s = clean(raw); if (!s) return null;
    let t = norm(s);
    if (/ noon /.test(t)) return { h: 12, m: 0 };
    if (/ midnight /.test(t)) return { h: 0, m: 0 };
    t = t.replace(/ oh (one|two|three|four|five|six|seven|eight|nine) /g, (x, u) => ' 0' + UNIT[u] + ' ');
    t = t.replace(/ o'?clock /g, ' ').replace(/ a m /g, ' am ').replace(/ p m /g, ' pm ');
    t = ' ' + wordsToDigits(t.trim()) + ' ';
    const hasPM = / pm /.test(t) || /\d ?(pm|p) /.test(t) || / in the (afternoon|evening) /.test(t) || / at night /.test(t) || / tonight /.test(t);
    const hasAM = / am /.test(t) || /\d ?(am|a) /.test(t) || / in the morning /.test(t);
    const pm = hasPM && !hasAM ? true : (hasAM && !hasPM ? false : null);
    let h = null, mi = 0;
    let m = t.match(/ half past (\d{1,2}) /); if (m) { h = +m[1]; mi = 30; }
    if (h === null) { m = t.match(/ quarter past (\d{1,2}) /); if (m) { h = +m[1]; mi = 15; } }
    if (h === null) { m = t.match(/ quarter to (\d{1,2}) /); if (m) { h = (+m[1] + 11) % 12 || 12; mi = 45; } }
    if (h === null) { m = t.match(/ (\d{1,2}):(\d{2}) ?(am|pm|a|p)? /); if (m) { h = +m[1]; mi = +m[2]; } }
    if (h === null) { m = t.match(/ (\d{1,2})(am|pm) /); if (m) { h = +m[1]; } }
    if (h === null) { m = t.match(/ (\d{1,2}) (\d{2}) (?=(am|pm|a|p|in the|at night|tonight) )/); if (m) { h = +m[1]; mi = +m[2]; } }
    if (h === null) { m = t.match(/ (\d{1,2}) (?=(am|pm|a|p|in the|at night|tonight) )/); if (m) { h = +m[1]; } }
    if (h === null && pm !== null) { m = t.match(/ (?:at |around |about )(\d{1,2})(?::(\d{2}))? /); if (m) { h = +m[1]; mi = m[2] ? +m[2] : 0; } }
    if (h === null || mi > 59) return null;
    if (pm === null) { if (h > 12 && h <= 23) return { h, m: mi }; if (h === 0) return { h: 0, m: mi }; return null; }
    if (h < 1 || h > 12) return null;
    return { h: (h % 12) + (pm ? 12 : 0), m: mi };
  }

  const fmtDate = (d, now) => WD3[d.weekday - 1] + ', ' + MON3[d.month - 1] + ' ' + d.day + (now && d.year !== now.year ? ', ' + d.year : '');
  const fmtTime = (h, mi) => ((h % 12) || 12) + ':' + String(mi).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM');
  const safeRaw = (raw) => { const s = clean(raw); return (s && !ISOISH.test(s) && !SPELLED.test(s)) ? s : null; };

  // ctx: { zone, baseMs (the call start), nowMs }
  const ctxOf = (zone, baseMs, nowMs) => {
    const z = zoneOf(zone) || FALLBACK_ZONE;
    const n = typeof nowMs === 'number' ? nowMs : Date.now();
    const b = typeof baseMs === 'number' && baseMs > 0 ? baseMs : n;
    return { zone: z, label: labelOf(zone), base: DateTime.fromMillis(b, { zone: z }), now: DateTime.fromMillis(n, { zone: z }) };
  };
  const date = (raw, ctx) => { const d = parseDate(raw, ctx.base); return d ? fmtDate(d, ctx.now) : safeRaw(raw); };
  const time = (raw) => { const t = parseTime(raw); return t ? fmtTime(t.h, t.m) : safeRaw(raw); };
  const when = (dateRaw, timeRaw, ctx) => [date(dateRaw, ctx), time(timeRaw)].filter(Boolean).join(' · ');
  const clock = (ms, zone) => { const z = zoneOf(zone) || FALLBACK_ZONE; const d = DateTime.fromMillis(ms, { zone: z }); return fmtTime(d.hour, d.minute) + (labelOf(zone) ? ' ' + labelOf(zone) : ''); };
  // setup-call slot: the calendar is Central, so the label is always CT
  const slot = (iso) => { const d = DateTime.fromISO(String(iso || ''), { setZone: true }); if (!d.isValid) return null; const c = d.setZone('America/Chicago'); return fmtDate(c, DateTime.now().setZone('America/Chicago')) + ' · ' + fmtTime(c.hour, c.minute) + ' CT'; };
  const slotSpoken = (dateRaw, timeRaw, baseMs) => { const c = ctxOf('America/Chicago', baseMs); const d = parseDate(dateRaw, c.base); const t = parseTime(timeRaw); return (d && t) ? fmtDate(d, c.now) + ' · ' + fmtTime(t.h, t.m) + ' CT' : null; };
  const dur = (ms) => { const s = Math.round(ms / 1000); return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + (s % 60) + ' s'; };
  // the receipt line's numbers, or null when either call timestamp is missing
  const receipt = (startMs, endMs, sentMs, zone) => {
    const a = Number(startMs), b = Number(endMs);
    if (!(a > 0) || !(b > 0) || b < a) return null;
    const n = Number(sentMs) > 0 ? Math.round((Number(sentMs) - b) / 1000) : null;
    return { came: clock(a, zone), dur: dur(b - a), sent: (n !== null && n > 0 && n <= 60) ? n : null };
  };
  const mask = (email) => { const e = String(email || '').trim(); const at = e.lastIndexOf('@'); if (at < 1) return ''; return e.slice(0, Math.min(2, at)) + '•••@' + e.slice(at + 1); };
  // exactly the addresses in a message; a token with an @ that is not a valid address is an attempt
  const emailsIn = (text) => {
    const toks = String(text || '').split(/[\s,;:<>()"'\[\]]+/).filter((x) => x.indexOf('@') >= 0);
    const good = [], bad = [];
    for (let tok of toks) {
      tok = tok.replace(/^[^A-Za-z0-9]+/, '').replace(/[.!?]+$/, '');
      const at = tok.lastIndexOf('@');
      const local = tok.slice(0, at), dom = tok.slice(at + 1).toLowerCase();
      const ok = at > 0 && local.length <= 64 && tok.length <= 254 && /^[A-Za-z0-9._%+\-]+$/.test(local) && !/^\.|\.$|\.\./.test(local)
        && /^[a-z0-9](?:[a-z0-9\-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9\-]*[a-z0-9])?)*\.[a-z]{2,24}$/.test(dom);
      if (ok) good.push(local + '@' + dom); else bad.push(tok);
    }
    return { good, bad, attempt: toks.length > 0 };
  };
  return { zoneOf, labelOf, ctxOf, date, time, when, clock, slot, slotSpoken, dur, receipt, mask, emailsIn, parseDate, parseTime, fmtDate, fmtTime, safeRaw, FALLBACK_ZONE };
})();
// ── end AIC FORMATTER v1 ──
