import { writeFile } from "node:fs/promises";
import { LEVELS } from "../src/levels/index.js";
import { glossary, guidePages } from "../src/ui/guide-data.js";

const chapters = ["Flat Land", "The Cylinder", "The Torus", "The Twist", "The Bottle", "The Stitcher", "Cartographer’s Exam"];
const lines = [
  "# Fold Atlas player copy", "",
  "This review sheet covers the active Fold Atlas campaign. Words in braces are filled in during play.", "",
  "## First crossing", "",
  "- Help Mochi find a way home through maps sewn together at the edges.",
  "- A topology puzzle starts with a simple question: where does this edge lead?",
  "- Move right onto the beacon.",
  "- Step off the left edge to reach the beacon on the right.",
  "- Step off the top edge to cross the torus.", "",
  "## Cues, hints, and feedback", "",
  "- Guide Mochi to the beacon.",
  "- Your echo lags three steps. Let it stand on the outlined plate to open the lock.",
  "- Cross the twisted thread and check which hand your glove shows.",
  "- Test the edges, then name the surface before moving.",
  "- Return to your starting tile with a reversed glove or a non-contractible loop, then find the beacon.",
  "- Make {count} {direction} laps and return to your start before the beacon.",
  "- Take two laps around the striped side seam, return to the start, then reach the beacon.",
  "- Re-stitch into a {surface}, then reach the beacon. Your echo must hold the outlined plate.",
  "- Reach the beacon where its beam can cross the seam to the receiver.",
  "- Look for an open tile leading toward the beacon.",
  "- Match the letters on the sewn edges.",
  "- A lap comes back to the starting tile.",
  "- Try moving {direction}.",
  "- Try this edit: {stitch}.",
  "- No route from here. Try Undo or Restart.",
  "- Follow the dotted route. Tap the beacon to take it.",
  "- That way is blocked.",
  "- Move undone.",
  "- Mochi is at column {column}, row {row}.",
  "- Wrapped {side} to {side} through seam {label}. Mochi’s glove flipped.",
  "- Mochi traced a {loop}.",
  "- That surface predicts {result}. You observed {clue}. Try again.",
  "- More than one surface fits. Try another edge probe before choosing.",
  "- Correct: {surface}. The revealed stitch labels match the recorded landings.",
  "- Beacon reached. {stars} of 3 stars. {moves} moves.", "",
  "## Navigation, save, and recovery", "",
  "- Continue · Atlas · Field guide · Stats · Settings · About · Legacy archive",
  "- Daily chart · Offline preset · Recommended next · Preview",
  "- Pause · Resume · Restart · Return to atlas",
  "- Map · Split · 3D view · Flatten · Refold · Back to map · Skip fold",
  "- Copy result · Result copied. · Next board",
  "- Import replaces your Fold Atlas progress and settings.",
  "- To reset progress, type RESET to confirm.",
  "- Save exported. · Save imported. · This file is not valid JSON. · This is not a supported Fold Atlas save.",
  "- The saved game could not be read. A backup is available. · Restore backup",
  "- Progress is available for this session. Browser storage is unavailable or full.",
  "- The game hit a snag. You can keep playing with the paper map and sound off.",
  "- Continue in simple mode · Copy diagnostics · Update available",
  "- The update did not finish. Your current version is still available.", "",
  "## Campaign lessons", "",
  "In these lessons, winding counts how many times a route goes around a surface. A non-contractible loop is one you cannot shrink to a dot while staying on the surface. Winding parity tells you whether the lap count is odd or even.", "",
  "An edge coordinate is a position along an edge. A generator is a basic loop you can repeat or combine with others. A quotient is the shape you get when you join the marked edges of a chart. A 3D embedding shows a shape in space without letting it pass through itself.", ""
];
for (const [index, title] of chapters.entries()) {
  lines.push(`### ${title}`, "");
  for (const board of LEVELS.filter(level => level.chapter === index + 1)) lines.push(`- **${board.id}** — ${board.lesson}`);
  lines.push("");
}
lines.push("## Field Guide", "", ...guidePages.flatMap(page => [
  `### ${page.title}`, "", page.why, "", `Gluing word \`${page.word}\` · Euler characteristic ${page.chi} · ${page.orientable ? "Orientable" : "Non-orientable"}`, ""
]), "### Glossary", "", ...Object.entries(glossary).map(([term, text]) => `- **${term}** — ${text}`), "");
await writeFile("docs/COPY.md", lines.join("\n"));
