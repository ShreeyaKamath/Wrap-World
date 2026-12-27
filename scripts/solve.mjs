import { LEVELS } from "../src/levels/index.js";
import { proveCampaign } from "../src/levels/validate.js";

const id = process.argv[2];
const level = LEVELS.find(candidate => candidate.id === id);
if (!level) {
  console.error("Usage: npm run solve -- <level-id>");
  console.error(`Available: ${LEVELS.map(candidate => candidate.id).join(", ")}`);
  process.exitCode = 1;
} else {
  const [{ par, path }] = proveCampaign([level]);
  console.log(`${id} · par ${par}`);
  console.log(path.map(action => action.move ?? `stitch:${action.stitch}`).join(" → "));
}
