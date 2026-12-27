import { initialState, isGoal, restitch, step } from "../engine/index.js";
import { solve, verifyStitches } from "../engine/solver.js";
import { validateLevel } from "./schema.js";
import { LEVELS, ONBOARDING } from "./index.js";
import { proveMystery } from "../engine/deduction.js";

export function proveCampaign(levels = [...LEVELS, ...ONBOARDING.filter(level => !LEVELS.some(board => board.id === level.id))]) {
  const ids = new Set();
  return levels.map(level => {
    if (ids.has(level.id)) throw new Error(`Duplicate level ID: ${level.id}`);
    ids.add(level.id);
    try {
      const board = validateLevel(level);
      const result = solve(board);
      if (!result) throw new Error("No solution");
      if (result.par !== level.par) throw new Error(`Target par ${level.par}; solver par ${result.par}`);
      if (!result.lessonOnRoute || result.skippedShortRoutes) throw new Error("A short solution bypasses the lesson");
      const finish = result.path.reduce((state, action) =>
        action.move ? step(state, action.move) : restitch(state, action.stitch), initialState(board));
      if (!finish || !isGoal(finish)) throw new Error("Solver route failed replay");
      if (board.stitches && verifyStitches(board).unsafe.length) throw new Error("A stitch creates a dead end that one undo cannot recover");
      const evidence = board.mystery ? proveMystery(board) : undefined;
      return { id: board.id, ...result, ...(evidence ? { evidence } : {}) };
    } catch (error) {
      throw new Error(`${level.id}: ${error.message}`, { cause: error });
    }
  });
}
