import { afterEach, beforeEach } from "vitest";
import { singleRoutine } from "../src/single-routine.js";

/** Runs the tests of this file, or only those named, with the single routine from before the list. */
export function keepSingleRoutine(names?: string[]): void {
  beforeEach(({ task }) => {
    singleRoutine.kept = !names || names.includes(task.name);
  });
  afterEach(() => {
    singleRoutine.kept = false;
  });
}
