import { LEVELS } from "../src/levels.js";
import { parse, solve } from "../src/engine.js";
let bad = 0;
LEVELS.forEach((l, i) => {
  const w = parse(l), r = solve(w);
  const flat = solve({ ...w, t: { x: 0, y: 0 } });
  const ok = r && r.dist > 0 && l.map.every(row => row.length === w.W);
  const needsWrap = l.t.x + l.t.y === 0 || !flat || flat.dist > r.dist;
  console.log(`${ok && needsWrap ? "PASS" : "FAIL"} L${i + 1} ${l.name}: par ${r?.dist}, no-wrap ${flat ? flat.dist : "impossible"}`);
  if (!ok || !needsWrap) bad++;
});
process.exit(bad ? 1 : 0);
