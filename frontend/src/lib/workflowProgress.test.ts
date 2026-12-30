import { describe, expect, it } from "vitest";

import { computeWorkflowProgress } from "./workflowProgress";

describe("computeWorkflowProgress", () => {
  it("keeps completed count and percentage strictly consistent across statuses", () => {
    expect(computeWorkflowProgress({ status: "understand" })).toMatchObject({
      completedCount: 0,
      progressPct: 0,
      activeStageNumber: 1,
    });
    expect(computeWorkflowProgress({ status: "explore" })).toMatchObject({
      completedCount: 1,
      progressPct: 20,
      activeStageNumber: 2,
    });
    expect(computeWorkflowProgress({ status: "challenge" })).toMatchObject({
      completedCount: 2,
      progressPct: 40,
      activeStageNumber: 3,
    });
    expect(computeWorkflowProgress({ status: "decide" })).toMatchObject({
      completedCount: 3,
      progressPct: 60,
      activeStageNumber: 4,
    });
    expect(computeWorkflowProgress({ status: "execute" })).toMatchObject({
      completedCount: 4,
      progressPct: 80,
      activeStageNumber: 5,
    });
    expect(computeWorkflowProgress({ status: "completed" })).toMatchObject({
      completedCount: 5,
      progressPct: 100,
      activeStageNumber: 5,
    });
  });

  it("derives real completion from counts when available", () => {
    const res = computeWorkflowProgress({
      status: "explore",
      activeStage: "execute",
      contextConfirmed: true,
      counts: { options: 3, decisions: 1, execution_items: 7, workflow_runs: 4 },
    });
    expect(res.completedCount).toBe(4);
    expect(res.progressPct).toBe(80);
    expect(res.activeStageNumber).toBe(5);
    expect(res.currentStageLabel).toBe("Execute");
  });
});
