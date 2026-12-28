// recording-words.test.mjs · Shane, Dec 28 2026, 3:04 PM CT. Same file in the aivoiceagency and aichauffeur repos.
// No public page prints a recording notice. The live voice says it out loud, and the text consent keeps its own line.
// Privacy and Terms are the only other pages that may say it. Words about the service are fine ("play back every call").
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const NOTICE = /\bcalls? (is|are|may be|might be|will be|can be) (being |also )?recorded\b|\brecorded (phone )?line\b|\bline is recorded\b/i;
const STOPS = /say so and (it|the recording) stops/i;
const LEGAL = /(^|\/)(privacy|terms)(\/index)?\.html$|(^|\/)(privacy|terms)\//;
// the consent line on the hidden preview call form: the person ticks yes under it (Shane's point 3)
const CONSENT = /Recorded line\. Follow-ups are your choice and never a condition of buying\. Message and data rates may apply\./g;
// not pages: server code, the private desk, caption files and the internal proof rooms
const SKIP = /^(api|hq|ops|infra|archive|legacy|ai100x\/legacy|reports|scripts|docs|automation|audits|bricks|tools|voice-stack|templates|work|studio|retell-backups|config-snapshots|\.claude|\.githooks)\//;
// tool pages under tools/ are public, so they are read too
const TOOL_PAGE = /^tools\/[a-z0-9-]+\/index\.html$/;

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 })
  .split('\n').filter(f => /\.(html|js|json|txt)$/.test(f) && (TOOL_PAGE.test(f) || !SKIP.test(f)) && !/\/vendor\//.test(f) && fs.existsSync(path.join(ROOT, f)));

function shown(f) {
  let t = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(CONSENT, '');
  if (f.endsWith('.js')) t = t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[\s;{}])\/\/[^\n]*/g, '$1');
  if (f.endsWith('.html')) t = t.replace(/<!--[\s\S]*?-->/g, '').replace(/<\/?(span|b|i|em|strong|a|u|mark)\b[^>]*>/g, '');
  return t.replace(/\s+/g, ' ');
}

test('no public page prints a recording notice outside Privacy and Terms', () => {
  assert.ok(files.length > 100, 'the page list looks empty');
  const bad = files.filter(f => !LEGAL.test(f)).map(f => [f, shown(f).match(NOTICE)]).filter(x => x[1]).map(x => x[0] + ': ' + x[1][0]);
  assert.deepEqual(bad, []);
});

test('no page promises that a caller can stop a recording in the middle of a call', () => {
  assert.deepEqual(files.filter(f => STOPS.test(shown(f))), []);
});
