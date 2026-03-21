import { describe, expect, it } from "vitest";
import { analyzeProject } from "../packages/music-analysis/src/index";
import type { AbletonProject } from "../packages/shared-types/src/domain";

describe("analyzeProject", () => {
  it("creates sections and timeline", () => {
    const project: AbletonProject = {
      id: "p1",
      name: "demo",
      arrangement: { tempo: 132, totalBars: 64, sections: [] },
      tracks: []
    };
    const core = analyzeProject(project);
    expect(core.sections.length).toBeGreaterThan(0);
    expect(core.energyTimeline.length).toBeGreaterThan(0);
  });
});
