import { DEMOS, prepareDemo, solveDemo } from "../src/advanced.js";
const reports = DEMOS.map(demo => ({ id: demo.id, mechanics: demo.mechanics, ...solveDemo(prepareDemo(demo)) }));
console.log(JSON.stringify(reports, null, 2));
if (reports.some(report => report.status !== "SOLVABLE")) process.exitCode = 1;
