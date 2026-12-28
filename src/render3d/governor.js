export function createGovernor(initial = "high") {
  let tier = initial;
  let slow = 0;
  let quick = 0;
  return {
    reset() { slow = quick = 0; },
    frame(elapsed, mode = "auto") {
      if (mode !== "auto") {
        slow = quick = 0;
        return (tier = mode);
      }
      if (!(elapsed > 0) || elapsed > 250) { slow = quick = 0; return tier; }
      slow = elapsed >= 29 ? slow + elapsed : 0;
      quick = elapsed <= 19 ? quick + elapsed : 0;
      if (tier === "high" && slow >= 750) { tier = "low"; slow = quick = 0; }
      if (tier === "low" && quick >= 4_000) { tier = "high"; slow = quick = 0; }
      return tier;
    }
  };
}
