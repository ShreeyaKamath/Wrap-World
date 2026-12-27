// The Fold Atlas engine stays headless until its first playable UI in M3.
const playableEngines = new Map([
  ["legacy", () => import("./main.js")]
]);
const requestedEngine = new URLSearchParams(location.search).get("engine");
await (playableEngines.get(requestedEngine) ?? playableEngines.get("legacy"))();
