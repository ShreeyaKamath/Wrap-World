import { validatePuzzle } from "./creator-schema.js";

self.onmessage = event => {
  try { self.postMessage(validatePuzzle(event.data)); }
  catch { self.postMessage({ status: "INVALID", issue: { message: "The simulator could not read this puzzle." } }); }
};
