import { LEVELS, ONBOARDING } from "../src/levels/index.js";
import { proveCampaign } from "../src/levels/validate.js";

const id = process.argv[2];
const available = new Map([...LEVELS, ...ONBOARDING].map(level => [level.id, level]));
const level = available.get(id);
if (!level) {
  console.error("Usage: npm run solve -- <level-id>");
  console.error(`Available: ${[...available.keys()].join(", ")}`);
  process.exitCode = 1;
} else {
  const [{ par, path }] = proveCampaign([level]);
  console.log(`${id} · par ${par}`);
  console.log(path.map(action => action.move ?? `stitch:${action.stitch}`).join(" → "));
}
