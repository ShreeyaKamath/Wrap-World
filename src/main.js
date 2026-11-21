import { LEVELS } from "./levels.js";
import { parse, step, solve, rate, SHAPES } from "./engine.js";
import { Renderer } from "./render.js";
import { sfx, setMuted } from "./audio.js";

const $ = id => document.getElementById(id);
const KEY = "wrapworld.v1";
const save = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
save.stars ||= {}; save.muted ||= false;
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };
setMuted(save.muted);

const r = new Renderer($("c"));
let s;

function load(i) {
  const w = parse(LEVELS[i]);
  s = { i, w, pos: { ...w.start }, steps: 0, hist: [], trail: [], anim: null, bump: null, won: false, shown: false, hinted: false, hintDir: null, revealed: !w.hidden, par: solve(w).dist };
  $("ov").style.display = "none"; r.resize(w); ui();
}
function ui() {
  const l = LEVELS[s.i];
  $("hint").textContent = l.hint;
  $("tag").innerHTML = `Level ${s.i + 1} · <b>${l.name}</b> · world: ${s.revealed ? SHAPES[l.t.x + "" + l.t.y] : "???"}`;
  $("st").textContent = s.steps; $("par").textContent = s.par;
  $("mute").textContent = save.muted ? "🔇" : "🔊";
  $("lv").replaceChildren(...LEVELS.map((_, i) => {
    const b = document.createElement("button"), st = save.stars[i];
    b.textContent = i + 1 + (st ? " " + "★".repeat(st) : ""); b.className = i === s.i ? "on" : ""; b.onclick = () => load(i); return b;
  }));
}
function go(dx, dy) {
  if (s.won || s.anim) return;
  s.hintDir = null;
  const t = step(s.w, s.pos.x, s.pos.y, dx, dy);
  if (!t) { s.bump = { dx, dy, t: performance.now() }; sfx.bump(); return; }
  s.hist.push({ ...s.pos }); s.trail.push({ ...s.pos });
  s.anim = { fx: s.pos.x, fy: s.pos.y, tx: t.x, ty: t.y, dx, dy, wrapped: t.wrapped, t: performance.now() };
  s.pos = { x: t.x, y: t.y }; s.steps++; (t.wrapped ? sfx.wrap : sfx.move)();
  if (s.pos.x === s.w.goal.x && s.pos.y === s.w.goal.y) { s.won = true; s.revealed = true; }
  ui();
}
function undo() { if (!s.hist.length || s.anim) return; s.pos = s.hist.pop(); s.trail.pop(); s.steps--; s.won = false; s.shown = false; $("ov").style.display = "none"; ui(); }
function hint() { const h = solve(s.w, s.pos); if (h && h.first) { s.hintDir = h.first; s.hinted = true; } }
function win() {
  s.shown = true; const n = rate(s.steps, s.par, s.hinted);
  save.stars[s.i] = Math.max(save.stars[s.i] || 0, n); persist(); sfx.win();
  $("stars").textContent = "★".repeat(n) + "☆".repeat(3 - n);
  $("res").textContent = `Solved in ${s.steps} steps (par ${s.par})${s.hinted ? ", hint used" : ""}.`;
  $("why").textContent = LEVELS[s.i].why;
  $("next").style.display = s.i < LEVELS.length - 1 ? "" : "none"; $("ov").style.display = "flex"; ui();
}
$("next").onclick = () => load(s.i + 1); $("again").onclick = () => load(s.i); $("reset").onclick = () => load(s.i);
$("undo").onclick = undo; $("hintBtn").onclick = hint;
$("mute").onclick = () => { save.muted = !save.muted; setMuted(save.muted); persist(); ui(); };
document.querySelectorAll("[data-d]").forEach(b => b.onclick = () => go(...b.dataset.d.split(",").map(Number)));
addEventListener("keydown", e => {
  const k = e.key.toLowerCase();
  const m = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] }[k];
  if (m) { e.preventDefault(); go(...m); } else if (k === "z") undo(); else if (k === "r") load(s.i); else if (k === "h") hint();
  else if (k === "enter" && s.won && s.i < LEVELS.length - 1) load(s.i + 1);
});
let sx, sy;
$("c").addEventListener("touchstart", e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
$("c").addEventListener("touchend", e => {
  const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
  Math.abs(dx) > Math.abs(dy) ? go(Math.sign(dx), 0) : go(0, Math.sign(dy));
});
addEventListener("resize", () => r.resize(s.w));
(function loop(t) { r.draw(s, t); if (s.won && !s.anim && !s.shown) win(); requestAnimationFrame(loop); })(0);
const first = LEVELS.findIndex((_, i) => !save.stars[i]);
load(first < 0 ? 0 : first);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
