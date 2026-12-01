import assert from "node:assert/strict";
import test from "node:test";
import { resolveWorkspace } from "../src/workspace/routes.mjs";
import { advanceTimer, stages, steps } from "../src/workspace/workout/routine.mjs";

test("the workout page has a direct route and a 60-minute routine", () => {
  assert.equal(resolveWorkspace("/workout/"), "workout");
  assert.deepEqual(stages.map((stage) => stage.intervals.reduce((sum, step) => sum + step.minutes, 0)), [5, 20, 20, 10, 5]);
});

test("running timer crosses every exercise boundary and finishes after 60 minutes", () => {
  let timer = { index: 0, deadline: 5 * 60_000, remaining: 5 * 60_000 };
  const startingTimer = timer;
  let end = 0;
  for (const [index, step] of steps.entries()) {
    end += step.minutes * 60_000;
    assert.equal(advanceTimer(timer, end - 1).index, index);
    timer = advanceTimer(timer, end);
    assert.equal(timer.index, index + 1);
  }
  assert.deepEqual(timer, { index: steps.length, deadline: null, remaining: 0 });
  assert.deepEqual(advanceTimer(startingTimer, end), timer);
});
