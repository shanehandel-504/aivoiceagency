// studio/ai-showdown/showdown-stage.js
// Split-screen AI-to-AI phone test stage. Vanilla JS, no imports.
// Replays a scripted episode from personas-10.json on a timeline. It records nothing and makes no
// sound. A finished recording's loudness can be fed in later through window.__injectStereoEnvelope.

const BRAND_CONFIG = {
  ava: {
    id: 0,
    name: "AI Voice Agency",
    speakerTag: "AVA",
    accent: "#E63926",
    domainLine: "aivoiceagency.ai · 414-240-8930",
    sub: "Answers, books the job and backs up your team on nights, weekends and busy times.",
    softwareLine: "Works with your calendar and job software",
    metalLight: [0.91, 0.93, 0.96],
    metalMid: [0.55, 0.58, 0.64],
    metalDark: [0.09, 0.10, 0.13],
    rgbAccent: [0.902, 0.224, 0.149],
    rgbGlow: [1.0, 0.38, 0.27]
  },
  ai100x: {
    id: 2,
    name: "AI100X",
    speakerTag: "AI PHONE AGENT",
    accent: "#0052FF",
    domainLine: "ai100x.ai · 414-240-8930",
    sub: "Calls back people who asked to hear from you, in about 5 seconds, and books the visit.",
    softwareLine: "Works with your calendar and sales software",
    metalLight: [0.97, 0.98, 1.0],
    metalMid: [0.60, 0.65, 0.74],
    metalDark: [0.06, 0.09, 0.16],
    rgbAccent: [0.0, 0.322, 1.0],
    rgbGlow: [0.32, 0.58, 1.0]
  }
};

// WebGL brand orb. Falls back to a flat 2D ring if WebGL is not available.
class ConicBrandOrb {
  constructor(canvas, cssSize = 224) {
    this.canvas = canvas;
    this.brand = "ava";
    this.setSize(cssSize);
    let gl = null;
    try {
      gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
    } catch (e) { gl = null; }
    this.gl = gl;
    this.ok = false;
    if (this.gl) this.ok = this._initShader();
    if (!this.ok) this.ctx2d = this.gl ? null : canvas.getContext("2d");
  }

  setSize(cssSize) {
    this.cssSize = cssSize;
    const dpr = 2;
    this.canvas.width = Math.round(cssSize * dpr);
    this.canvas.height = Math.round(cssSize * dpr);
    this.canvas.style.width = `${cssSize}px`;
    this.canvas.style.height = `${cssSize}px`;
  }

  setBrand(brandKey) {
    if (BRAND_CONFIG[brandKey]) this.brand = brandKey;
  }

  _initShader() {
    const gl = this.gl;
    const vs = `
      attribute vec2 a_pos;
      varying vec2 v_uv;
      void main() { v_uv = a_pos * 0.5 + 0.5; gl_Position = vec4(a_pos, 0.0, 1.0); }
    `;
    const fs = `
      precision highp float;
      varying vec2 v_uv;
      uniform float u_time, u_amp, u_brand, u_mini;
      uniform vec3 u_mL, u_mM, u_mD, u_acc, u_glow;
      const float PI = 3.14159265359;
      void main() {
        vec2 p = (v_uv - 0.5) * 2.22;
        float r = length(p);
        float th = atan(p.y, p.x);
        float breath = 1.0 + u_amp * 0.05 + 0.01 * sin(u_time * 2.5);
        float rn = r / breath;
        if (rn > 1.0) {
          float h = exp(-(rn - 1.0) * (u_mini > 0.5 ? 11.0 : 15.0)) * (0.16 + 0.36 * u_amp);
          gl_FragColor = vec4(u_glow * h, h);
          return;
        }
        float z = sqrt(max(0.0, 1.0 - rn * rn));
        vec3 N = normalize(vec3(p / breath, z));
        vec3 L = normalize(vec3(-0.46, 0.62, 0.64));
        float spin = u_time * 0.58;
        float conic = mix(0.5 + 0.5 * cos(2.0 * (th - spin) + 0.32 * sin(3.0 * th)),
                          0.5 + 0.5 * sin(3.0 * (th + spin * 0.6)), 0.32);
        vec3 metal = mix(u_mD, u_mM, smoothstep(0.0, 0.56, conic));
        metal = mix(metal, u_mL, pow(max(0.0, conic), 3.1) * 0.85);
        float spec = pow(max(0.0, dot(reflect(-L, N), vec3(0.0, 0.0, 1.0))), 38.0);
        float fres = pow(1.0 - max(0.0, N.z), 3.3);
        vec3 col = metal * (max(0.0, dot(N, L)) * 0.55 + 0.45) + u_mL * spec * 0.62;
        float sig = 0.0;
        if (u_brand < 0.5) {
          float w = 0.046 * (0.35 + 1.45 * u_amp) * sin(3.0 * th - u_time * 4.4)
                  + 0.026 * (0.25 + 1.60 * u_amp) * cos(5.0 * th + u_time * 6.1);
          float bw = u_mini > 0.5 ? 0.13 : 0.068;
          sig = smoothstep(bw, bw * 0.2, abs(rn - (0.59 + w)));
        } else {
          float bw = u_mini > 0.5 ? 0.11 : 0.052;
          sig = smoothstep(bw, bw * 0.2, abs(rn - 0.63)) * 0.75 + smoothstep(0.24 + 0.05 * u_amp, 0.10, rn);
          for (int i = 0; i < 6; i++) {
            float a = float(i) * (PI / 3.0) + u_time * 0.8;
            float d = length(p - vec2(cos(a), sin(a)) * 0.63 * breath);
            sig = max(sig, smoothstep(u_mini > 0.5 ? 0.13 : 0.082, 0.02, d));
          }
        }
        col *= (1.0 - 0.26 * sig);
        col = mix(col, mix(u_acc, u_glow, 0.38 + 0.48 * u_amp), sig);
        col += mix(u_mL, u_glow, 0.55 + 0.35 * u_amp) * fres * 0.60;
        float aa = smoothstep(1.0, 0.972, rn);
        gl_FragColor = vec4(col * aa, aa);
      }
    `;
    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.warn("orb shader:", gl.getShaderInfoLog(s));
        return null;
      }
      return s;
    };
    const v = compile(gl.VERTEX_SHADER, vs);
    const f = compile(gl.FRAGMENT_SHADER, fs);
    if (!v || !f) return false;
    const prog = gl.createProgram();
    gl.attachShader(prog, v);
    gl.attachShader(prog, f);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "a_pos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = (n) => gl.getUniformLocation(prog, n);
    this.u = {
      time: U("u_time"), amp: U("u_amp"), brand: U("u_brand"), mini: U("u_mini"),
      mL: U("u_mL"), mM: U("u_mM"), mD: U("u_mD"), acc: U("u_acc"), glow: U("u_glow")
    };
    return true;
  }

  renderAt(t, amp = 0.15) {
    const cfg = BRAND_CONFIG[this.brand] || BRAND_CONFIG.ava;
    const a = Math.max(0, Math.min(1, amp));
    if (!this.ok) {
      const c = this.ctx2d;
      if (!c) return;
      const w = this.canvas.width, h = this.canvas.height;
      c.clearRect(0, 0, w, h);
      c.lineWidth = Math.max(2, w * 0.03);
      c.strokeStyle = cfg.accent;
      c.beginPath();
      c.arc(w / 2, h / 2, w * 0.36 * (1 + a * 0.1), 0, Math.PI * 2);
      c.stroke();
      return;
    }
    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(this.u.time, t);
    gl.uniform1f(this.u.amp, a);
    gl.uniform1f(this.u.brand, cfg.id);
    gl.uniform1f(this.u.mini, this.cssSize <= 40 ? 1.0 : 0.0);
    gl.uniform3fv(this.u.mL, cfg.metalLight);
    gl.uniform3fv(this.u.mM, cfg.metalMid);
    gl.uniform3fv(this.u.mD, cfg.metalDark);
    gl.uniform3fv(this.u.acc, cfg.rgbAccent);
    gl.uniform3fv(this.u.glow, cfg.rgbGlow);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
}

// ---------------------------------------------------------------------------
// Stage setup
// ---------------------------------------------------------------------------
const params = new URLSearchParams(location.search);
let aspect = params.get("aspect") === "9x16" ? "9x16" : "16x9";
const capture = params.get("capture") === "1";
document.body.dataset.aspect = aspect;
document.body.dataset.captions = params.get("captions") || "stage";
document.body.dataset.offer = params.get("offer") || "1";
document.body.dataset.capture = capture ? "1" : "0";

const $ = (id) => document.getElementById(id);
const heroOrb = new ConicBrandOrb($("agent-orb-canvas"), aspect === "9x16" ? 168 : 224);
const miniOrb = new ConicBrandOrb($("mini-orb-canvas"), 32);
const waveCanvas = $("caller-wave-canvas");
const waveCtx = waveCanvas.getContext("2d");

let episodes = [];
let activeEpisode = null;
let stereoEnvelope = null; // optional { fps: 60, caller: [0..1], agent: [0..1] } from a finished recording
let t0 = performance.now();

function stageSize() {
  return aspect === "9x16" ? { w: 1080, h: 1920 } : { w: 1920, h: 1080 };
}

function fitViewportScale() {
  const vp = $("stage-viewport");
  const root = $("stage-root");
  const { w, h } = stageSize();
  if (capture) {
    root.style.transform = "none";
    vp.style.width = `${w}px`;
    vp.style.height = `${h}px`;
    return;
  }
  const scale = Math.min(window.innerWidth / w, window.innerHeight / h);
  root.style.transform = `scale(${scale.toFixed(4)})`;
  vp.style.width = `${Math.floor(w * scale)}px`;
  vp.style.height = `${Math.floor(h * scale)}px`;
  vp.style.marginTop = `${Math.max(0, Math.floor((window.innerHeight - h * scale) / 2))}px`;
}
window.addEventListener("resize", fitViewportScale);

function drawCallerWaveform(t, callerAmp, isBargeIn) {
  const w = waveCanvas.width;
  const h = waveCanvas.height;
  waveCtx.clearRect(0, 0, w, h);
  const bars = 38;
  const gap = 8;
  const barW = (w - gap * (bars - 1)) / bars;
  const midY = h / 2;
  waveCtx.fillStyle = isBargeIn ? "#EF4444" : callerAmp > 0.14 ? "#F8FAFC" : "#3A3F4B";
  for (let i = 0; i < bars; i++) {
    const centerWeight = 1 - Math.abs((i - (bars - 1) / 2) / ((bars - 1) / 2)) * 0.58;
    const harmonic = 0.35 + 0.65 * Math.abs(Math.sin(i * 0.62 + t * 8.4) * Math.cos(i * 0.27 - t * 5.1));
    const normH = Math.max(0.08, Math.min(0.94, callerAmp * centerWeight * harmonic * 1.35 + 0.06));
    const bh = normH * (h * 0.84);
    waveCtx.fillRect(i * (barW + gap), midY - bh / 2, barW, bh);
  }
}

function setText(id, text) {
  const el = $(id);
  if (el) el.textContent = text;
}

function loadEpisode(ep) {
  activeEpisode = ep;
  const cfg = BRAND_CONFIG[ep.brand] || BRAND_CONFIG.ava;
  document.documentElement.style.setProperty("--brand-accent", cfg.accent);
  heroOrb.setBrand(ep.brand);
  miniOrb.setBrand(ep.brand);
  setText("brand-domain-chip", cfg.domainLine);
  setText("persona-clock", ep.clockLine);
  setText("persona-title", ep.personaCardTitle);
  setText("agent-brand-name", cfg.name);
  setText("agent-brand-sub", cfg.sub);
  setText("software-sync-label", cfg.softwareLine);
  setText("pickup-text", ep.pickupBadge);

  const chipsEl = $("challenge-chips");
  chipsEl.textContent = "";
  ep.challengeChips.forEach((txt) => {
    const s = document.createElement("span");
    s.className = "challenge-chip";
    s.textContent = txt;
    chipsEl.appendChild(s);
  });

  const pillsEl = $("proof-pills-list");
  pillsEl.textContent = "";
  ep.timedPills.forEach((p, idx) => {
    const el = document.createElement("div");
    el.className = "proof-pill" + (p.kind === "booked" ? " pill-booked" : p.kind === "transfer" ? " pill-transfer" : "");
    el.id = `ppill-${idx}`;
    el.textContent = p.label;
    pillsEl.appendChild(el);
  });
  if (window.__hf) window.__hf.duration = ep.durationSec;
  t0 = performance.now();
}

function seekShowdown(t) {
  if (!activeEpisode) return;
  const cfg = BRAND_CONFIG[activeEpisode.brand] || BRAND_CONFIG.ava;

  const mins = String(Math.floor(t / 60)).padStart(2, "0");
  const secs = (t % 60).toFixed(1).padStart(4, "0");
  setText("call-timer", `${mins}:${secs}`);

  let activeTurn = null;
  let isBargeIn = false;
  for (const turn of activeEpisode.dialogue) {
    if (t >= turn.start && t <= turn.end) {
      activeTurn = turn;
      if (turn.bargeIn) isBargeIn = true;
    }
  }

  let callerAmp = 0.04;
  let agentAmp = 0.08;
  if (stereoEnvelope && stereoEnvelope.caller && stereoEnvelope.agent) {
    const idx = Math.min(stereoEnvelope.caller.length - 1, Math.max(0, Math.floor(t * stereoEnvelope.fps)));
    callerAmp = stereoEnvelope.caller[idx];
    agentAmp = stereoEnvelope.agent[idx];
  } else if (activeTurn) {
    const cadence = 0.25 + 0.68 * Math.abs(Math.sin(t * 7.8)) * (0.45 + 0.55 * Math.abs(Math.cos(t * 2.9)));
    if (activeTurn.speaker === "CALLER") {
      callerAmp = cadence;
      agentAmp = isBargeIn && t - activeTurn.start < 0.28 ? 0.22 : 0.05;
    } else {
      agentAmp = cadence;
      callerAmp = 0.04;
    }
  }

  $("barge-in-badge").classList.toggle("active", isBargeIn);
  drawCallerWaveform(t, callerAmp, isBargeIn);
  heroOrb.renderAt(t, agentAmp);
  miniOrb.renderAt(t * 1.15, agentAmp);

  activeEpisode.timedPills.forEach((p, idx) => {
    const el = $(`ppill-${idx}`);
    if (el) el.classList.toggle("visible", t >= p.at);
  });

  // One caption track: a 7-word window with the spoken word highlighted.
  const spkEl = $("caption-speaker");
  const wordsEl = $("live-caption-words");
  if (activeTurn) {
    const isAgent = activeTurn.speaker !== "CALLER";
    spkEl.textContent = isAgent ? cfg.speakerTag : "CALLER";
    spkEl.classList.toggle("is-agent", isAgent);
    const words = activeTurn.text.split(/\s+/);
    const prog = Math.max(0, Math.min(0.999, (t - activeTurn.start) / Math.max(0.2, activeTurn.end - activeTurn.start)));
    const activeIdx = Math.floor(prog * words.length);
    const winStart = Math.floor(activeIdx / 7) * 7;
    wordsEl.textContent = "";
    words.slice(winStart, winStart + 7).forEach((w, i) => {
      if (i) wordsEl.appendChild(document.createTextNode(" "));
      if (winStart + i === activeIdx) {
        const s = document.createElement("span");
        s.className = "word-active";
        s.textContent = w;
        wordsEl.appendChild(s);
      } else {
        wordsEl.appendChild(document.createTextNode(w));
      }
    });
  }
}

async function boot() {
  fitViewportScale();
  const res = await fetch("./personas-10.json", { cache: "no-store" });
  const data = await res.json();
  episodes = data.episodes;

  const picker = $("ep-picker");
  episodes.forEach((ep) => {
    const opt = document.createElement("option");
    opt.value = ep.id;
    opt.textContent = `${ep.id} · ${ep.vertical}`;
    picker.appendChild(opt);
  });

  const requestedId = params.get("episode") || episodes[0].id;
  const startEp = episodes.find((e) => e.id === requestedId) || episodes[0];
  picker.value = startEp.id;

  // Hooks for frame-by-frame capture in a headless browser.
  window.__hf = { duration: startEp.durationSec, seek: (t) => seekShowdown(t) };
  window.__injectStereoEnvelope = (env) => { stereoEnvelope = env; };
  window.__loadEpisodeById = (id) => {
    const found = episodes.find((e) => e.id === id);
    if (found) loadEpisode(found);
    return Boolean(found);
  };
  window.__showdownSeek = seekShowdown;

  loadEpisode(startEp);

  picker.addEventListener("change", () => {
    const found = episodes.find((e) => e.id === picker.value);
    if (found) loadEpisode(found);
  });

  $("btn-aspect").addEventListener("click", () => {
    aspect = aspect === "16x9" ? "9x16" : "16x9";
    document.body.dataset.aspect = aspect;
    heroOrb.setSize(aspect === "9x16" ? 168 : 224);
    fitViewportScale();
  });

  window.__renderReady = true;

  if (!capture) {
    const tick = (now) => {
      const dur = activeEpisode ? activeEpisode.durationSec : 30;
      seekShowdown(((now - t0) / 1000) % dur);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  } else {
    seekShowdown(0);
  }
}

boot().catch((e) => console.warn("stage boot:", e && e.message));
