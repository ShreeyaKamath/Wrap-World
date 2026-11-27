import { validatePuzzle } from "./creator-schema.js";

export function createValidator() {
  let cancelCurrent;
  const cancel = () => cancelCurrent?.();
  return {
    cancel,
    run(puzzle) {
      cancel();
      return new Promise(resolve => {
        let worker, timer, settled = false;
        const finish = value => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          worker?.terminate();
          cancelCurrent = undefined;
          resolve(value);
        };
        cancelCurrent = () => finish(null);
        const fallback = () => {
          worker?.terminate();
          worker = undefined;
          clearTimeout(timer);
          timer = setTimeout(() => {
            try { finish(validatePuzzle(puzzle, { budget: 1800, timeoutMs: 55 })); }
            catch { finish({ status: "INVALID", issue: { message: "The simulator could not read this puzzle." } }); }
          }, 0);
        };
        try {
          worker = new Worker(new URL("./creator-worker.js", import.meta.url), { type: "module" });
          worker.onmessage = event => finish(event.data);
          worker.onerror = event => { event.preventDefault(); fallback(); };
          timer = setTimeout(() => finish({ status: "UNKNOWN", warnings: ["The validation deadline was reached."] }), 2400);
          worker.postMessage(puzzle);
        } catch { fallback(); }
      });
    }
  };
}
