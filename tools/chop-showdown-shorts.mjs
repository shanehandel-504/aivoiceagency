#!/usr/bin/env node
// tools/chop-showdown-shorts.mjs
// One 16:9 stage recording -> 1 long 16:9 master + one 9:16 short per episode + bonus shorts.
// Local FFmpeg only. $0. It never uploads or posts anything.
//
// Usage:
//   node tools/chop-showdown-shorts.mjs --help
//   node tools/chop-showdown-shorts.mjs --dry-run [--manifest studio/ai-showdown/personas-10.json] [--out dist/showdown-dry-run]
//   node tools/chop-showdown-shorts.mjs --input recordings/showdown-batch1-16x9.mp4 --out dist/showdown-batch1
//
// --dry-run checks the manifest, writes the caption (.ass) files, chapters, disclosure manifest and
// caption drafts, and prints every FFmpeg command without running it. No video input is needed.
//
// Stage geometry (from studio/ai-showdown/index.html, 16:9 = 1920x1080):
//   caller panel  x 60..936,  y 136..912
//   agent panel   x 984..1860, y 136..912
//   caption rail  y 932..1050  (below both panels, so the 9:16 crops never carry stage captions)
// 9:16 restack (1080x1920, safe zone y 290..1440):
//   hook text y 332 · caller card y 380..800 · one caption track y 848 · agent card y 908..1428

import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";

const args = process.argv.slice(2);
const has = (flag) => args.includes(flag);
const getArg = (flag, def) => {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] && !args[idx + 1].startsWith("--") ? args[idx + 1] : def;
};

if (has("--help") || has("-h")) {
  console.log(`chop-showdown-shorts: cut one 16:9 stage recording into a master and vertical shorts.

  --input <file.mp4>     16:9 1920x1080 recording of /studio/ai-showdown/ (not needed with --dry-run)
  --manifest <file>      episode manifest (default studio/ai-showdown/personas-10.json)
  --out <dir>            output folder (default dist/showdown-batch1, or dist/showdown-dry-run)
  --dry-run              write captions and sidecar files, print FFmpeg commands, run nothing
  --native-9x16          input was captured at 9:16 already; only burn captions
  --no-burn-subs         skip burning the caption track
  --help                 show this help`);
  process.exit(0);
}

const dryRun = has("--dry-run");
const inputMp4 = resolve(getArg("--input", "recordings/showdown-batch1-16x9.mp4"));
const manifestPath = resolve(getArg("--manifest", "studio/ai-showdown/personas-10.json"));
const outDir = resolve(getArg("--out", dryRun ? "dist/showdown-dry-run" : "dist/showdown-batch1"));
const inputIsNative9x16 = has("--native-9x16");
const disableAssBurn = has("--no-burn-subs");

if (!existsSync(manifestPath)) {
  console.error(`Manifest not found: ${manifestPath}`);
  process.exit(2);
}
if (!dryRun && !existsSync(inputMp4)) {
  console.error(`Input recording not found: ${inputMp4}\nRecord the stage first, or run with --dry-run.`);
  process.exit(2);
}

const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
if (!Array.isArray(manifest.episodes) || manifest.episodes.length === 0) {
  console.error("Manifest has no episodes.");
  process.exit(2);
}

// Word and vendor-name self-check. Tokens are base64 so this file never prints them as plain words.
const BANNED_B64 = [
  "cmV0ZWxs", "dGVsbC0x", "b3BlbmFp", "Y2hhdGdwdA==", "Y2xhdWRl", "YW50aHJvcGlj", "Z2VtaW5p",
  "Y29uZHVjdG9y", "bjhu", "Z29oaWdobGV2ZWw=", "aGlnaGxldmVs", "ZWxldmVubGFicw==", "aGlnZ3NmaWVsZA==",
  "dmVyY2Vs", "dHdpbGlv", "dGVsbnl4", "Y2FydGVzaWE=", "cmVjZXB0aW9uaXN0", "c291bmRzIGh1bWFu",
  "Z3VhcmFudGVlZA==", "dW5saW1pdGVk", "d2FybSB0cmFuc2Zlcg==", "bGl2ZSBoYW5kb2Zm", "d2hpc3Blcg==",
  "c2FtcGxl", "bG9jayBpbg==", "bG9ja2Vk"
];
const BANNED = BANNED_B64.map((b) => Buffer.from(b, "base64").toString("utf8"));
function assertCleanCopy(text, label) {
  const low = String(text).toLowerCase();
  for (const token of BANNED) {
    if (low.includes(token)) throw new Error(`Copy check blocked [${label}]: restricted word found`);
  }
}

// Check every episode before any work starts.
manifest.episodes.forEach((ep) => {
  if (!["ava", "ai100x"].includes(ep.brand)) throw new Error(`${ep.id}: brand must be ava or ai100x`);
  if (!Array.isArray(ep.shortWindow) || ep.shortWindow[1] <= ep.shortWindow[0]) throw new Error(`${ep.id}: bad shortWindow`);
  if (ep.shortWindow[1] > ep.durationSec) throw new Error(`${ep.id}: shortWindow runs past durationSec`);
  [ep.shortHook, ep.personaCardTitle, ep.vertical, ...(ep.challengeChips || []), ...ep.timedPills.map((p) => p.label), ...ep.dialogue.map((d) => d.text)]
    .forEach((s, i) => assertCleanCopy(s, `${ep.id}#${i}`));
});

mkdirSync(join(outDir, "shorts-9x16"), { recursive: true });
mkdirSync(join(outDir, "ass-subs"), { recursive: true });

function toAssTime(sec) {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  let whole = Math.floor(rem);
  let cs = Math.round((rem - whole) * 100);
  if (cs === 100) { cs = 0; whole += 1; }
  return `${h}:${String(m).padStart(2, "0")}:${String(whole).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
}

const ACCENT_ASS = { ava: "&H002639E6&", ai100x: "&H00FF5200&" }; // ASS colours are &HBBGGRR&
const SPEAKER_TAG = { ava: "AVA", ai100x: "AI PHONE AGENT" };

// One caption track at y 848 (the seam between the two cards). Five words per line.
function writeSingleTrackAss(ep, clipStart, clipEnd, hookText, assFilePath) {
  const accent = ACCENT_ASS[ep.brand] || ACCENT_ASS.ava;
  const dur = clipEnd - clipStart;
  const clean = (s) => String(s).replace(/[{}\\]/g, "");
  let ass = `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: TopHook,Geist,44,&H00FFFFFF&,${accent},&H000D0A09&,&HDC0D0A09&,-1,0,0,0,100,100,-0.5,0,3,16,0,8,64,64,302,1
Style: SeamCap,Geist,46,&H00FFFFFF&,${accent},&H000D0A09&,&HE60D0A09&,-1,0,0,0,100,100,-0.4,0,1,4.5,0,5,70,70,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 2,0:00:00.00,${toAssTime(dur)},TopHook,,0,0,0,,{\\pos(540,332)}${clean(hookText)}
`;
  for (const turn of ep.dialogue) {
    const ovStart = Math.max(clipStart, turn.start);
    const ovEnd = Math.min(clipEnd, turn.end);
    if (ovEnd <= ovStart) continue;
    const words = turn.text.split(/\s+/);
    const chunkCount = Math.ceil(words.length / 5);
    const span = Math.max(0.25, turn.end - turn.start);
    for (let c = 0; c < chunkCount; c++) {
      const cStart = turn.start + (c / chunkCount) * span;
      const cEnd = turn.start + ((c + 1) / chunkCount) * span;
      const relS = Math.max(0, cStart - clipStart);
      const relE = Math.min(dur, cEnd - clipStart);
      if (relE <= relS + 0.06) continue;
      const who = turn.speaker === "CALLER" ? "CALLER" : SPEAKER_TAG[ep.brand] || "AVA";
      const color = turn.speaker === "CALLER" ? "&H00FDC593&" : accent;
      const line = clean(words.slice(c * 5, c * 5 + 5).join(" "));
      ass += `Dialogue: 3,${toAssTime(relS)},${toAssTime(relE)},SeamCap,,0,0,0,,{\\pos(540,848)}{\\c${color}}${who}: {\\c&H00FFFFFF&}${line}\n`;
    }
  }
  writeFileSync(assFilePath, ass, "utf8");
}

// FFmpeg filter paths need forward slashes and an escaped drive colon on Windows.
const escapeAssFilterPath = (p) => p.replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "\\'");

function run(label, ffArgs) {
  if (dryRun) {
    console.log(`  [dry-run] ${label}\n    ffmpeg ${ffArgs.map((a) => (/[\s;\[\]]/.test(a) ? JSON.stringify(a) : a)).join(" ")}`);
    return;
  }
  execFileSync("ffmpeg", ffArgs, { stdio: "inherit" });
}

const AUDIO_ARGS = ["-c:a", "aac", "-b:a", "160k", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11"];
const VIDEO_ARGS = ["-c:v", "libx264", "-profile:v", "high", "-preset", "fast", "-crf", "20", "-pix_fmt", "yuv420p"];

// 1. Long 16:9 master. Container metadata is stripped.
const masterName = "00-Showdown-Master-16x9.mp4";
const verticalJobs = [];
manifest.episodes.forEach((ep, idx) => {
  verticalJobs.push({ ep, slug: `${String(idx + 1).padStart(2, "0")}-${ep.id.toLowerCase()}-${ep.brand}-9x16`, winStart: ep.shortWindow[0], winEnd: ep.shortWindow[1], hook: ep.shortHook, kind: "episode-short" });
});
manifest.episodes.forEach((ep) => {
  if (Array.isArray(ep.bonusShortWindow) && ep.bonusShortSlug) {
    verticalJobs.push({ ep, slug: `${ep.bonusShortSlug}-9x16`, winStart: ep.bonusShortWindow[0], winEnd: ep.bonusShortWindow[1], hook: ep.shortHook, kind: "bonus-short" });
  }
});
const total = verticalJobs.length + 1;

console.log(`[1/${total}] 16:9 master${dryRun ? " (dry run)" : ""}`);
run(masterName, ["-y", "-v", "error", "-i", inputMp4, "-map_metadata", "-1", ...VIDEO_ARGS, "-b:a", "192k", "-c:a", "aac", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-movflags", "+faststart", join(outDir, masterName)]);

const chapters = manifest.episodes.map((ep) => {
  const m = String(Math.floor(ep.masterOffsetSec / 60)).padStart(2, "0");
  const s = String(Math.floor(ep.masterOffsetSec % 60)).padStart(2, "0");
  return `${m}:${s} ${ep.personaCardTitle}`;
}).join("\n");
writeFileSync(join(outDir, "YOUTUBE-CHAPTERS.txt"), chapters + "\n", "utf8");

const uploadRecords = [{
  clipNumber: 1,
  file: masterName,
  aspect: "16:9",
  resolution: "1920x1080",
  disclosures: { youtube_altered_or_synthetic: true, linkedin_first_line: "AI-to-AI phone test. Both the caller and the agent are AI." }
}];

// 2. Vertical shorts. Crops keep the panel aspect ratio (876x371 -> 992x420, 876x459 -> 992x520).
verticalJobs.forEach((job, idx) => {
  const clipNum = idx + 2;
  const absStart = job.ep.masterOffsetSec + job.winStart;
  const clipDur = job.winEnd - job.winStart;
  const assPath = join(outDir, "ass-subs", `${job.slug}.ass`);
  const outMp4 = join(outDir, "shorts-9x16", `${job.slug}.mp4`);
  writeSingleTrackAss(job.ep, job.winStart, job.winEnd, job.hook, assPath);

  const assStage = disableAssBurn ? "" : `,ass='${escapeAssFilterPath(assPath)}'`;
  const ffArgs = ["-y", "-v", "error", "-ss", String(absStart), "-t", String(clipDur), "-i", inputMp4, "-map_metadata", "-1"];
  if (inputIsNative9x16) {
    ffArgs.push("-vf", disableAssBurn ? "null" : `ass='${escapeAssFilterPath(assPath)}'`);
  } else {
    const graph = [
      "color=c=0x090A0D:s=1080x1920:r=30[bg]",
      "[0:v]split=2[va][vb]",
      "[va]crop=876:371:60:136,scale=992:420[caller]",
      "[vb]crop=876:459:984:136,scale=992:520[agent]",
      "[bg][caller]overlay=44:380:shortest=1[tmp1]",
      `[tmp1][agent]overlay=44:908:shortest=1${assStage}[vout]`
    ].join(";");
    ffArgs.push("-filter_complex", graph, "-map", "[vout]", "-map", "0:a?");
  }
  ffArgs.push(...VIDEO_ARGS, "-r", "30", ...AUDIO_ARGS, "-movflags", "+faststart", outMp4);
  console.log(`[${clipNum}/${total}] ${job.slug} (${clipDur.toFixed(1)}s, ${job.kind})`);
  run(`${job.slug}.mp4`, ffArgs);

  uploadRecords.push({
    clipNumber: clipNum,
    file: `shorts-9x16/${job.slug}.mp4`,
    episodeId: job.ep.id,
    brand: job.ep.brand,
    vertical: job.ep.vertical,
    durationSec: clipDur,
    aspect: "9:16",
    resolution: "1080x1920",
    safeZone: "y 290..1440, one caption track at y 848",
    disclosures: {
      youtube_altered_or_synthetic: true,
      meta_ai_info_toggle: true,
      tiktok_aigc_toggle: true,
      linkedin_first_line: "AI-to-AI phone test. Both the caller and the agent are AI."
    }
  });
});

writeFileSync(join(outDir, "UPLOAD-DISCLOSURE-MANIFEST.json"),
  JSON.stringify({ generatedAt: new Date().toISOString().slice(0, 10), dryRun, totalAssets: uploadRecords.length, clips: uploadRecords }, null, 2), "utf8");

// 3. Caption drafts. Drafts only: every post waits for Shane's typed yes.
const lines = [
  "# AI-to-AI phone test · caption drafts",
  "- Drafts only. Nothing is posted until Shane types yes.",
  "- Turn on each platform's AI label at upload (YouTube altered content, Instagram/Facebook AI info, TikTok AI-generated).",
  ""
];
uploadRecords.forEach((rec) => {
  const domain = rec.brand === "ai100x" ? "ai100x.ai" : "aivoiceagency.ai";
  const body = `AI-to-AI phone test: a tough AI caller vs. our AI phone agent. Hear what your phone can sound like at 414-240-8930 or visit ${domain}. $497/month + talk time · Month to month · Keep your existing phone number.`;
  assertCleanCopy(body, `caption-${rec.clipNumber}`);
  lines.push(`## Clip ${rec.clipNumber} of ${uploadRecords.length} · ${rec.file}`);
  lines.push(`- Draft caption: ${body}`);
  lines.push("");
});
writeFileSync(join(outDir, "POST-CAPTIONS.md"), lines.join("\n"), "utf8");

console.log(`${dryRun ? "DRY RUN OK" : "DONE"}: 1 master + ${verticalJobs.length} vertical shorts = ${uploadRecords.length} clips -> ${outDir}`);
