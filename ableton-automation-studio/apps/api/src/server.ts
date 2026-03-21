import express from "express";
import { z } from "zod";
import type { AbletonProject, AnalysisResult } from "@aas/shared-types/src/domain";
import { analyzeProject } from "@aas/music-analysis/src/index";
import { generateSuggestions } from "@aas/automation-engine/src/index";
import { toManualInstruction } from "@aas/manual-instruction-engine/src/index";

const app = express();
app.use(express.json({ limit: "25mb" }));

const analyzeSchema = z.object({
  project: z.any()
});

app.post("/v1/projects/analyze", (req, res) => {
  const payload = analyzeSchema.safeParse(req.body);
  if (!payload.success) {
    return res.status(400).json({ error: payload.error.flatten() });
  }

  const project = payload.data.project as AbletonProject;
  const core = analyzeProject(project);
  const suggestions = generateSuggestions(project, core.sections);
  const result: AnalysisResult = {
    project: { ...project, arrangement: { ...project.arrangement, sections: core.sections } },
    energyTimeline: core.energyTimeline,
    weakAutomationZones: core.weakAutomationZones,
    suggestions,
    manualInstructions: suggestions.map(toManualInstruction)
  };

  return res.json(result);
});

app.get("/health", (_req, res) => res.json({ ok: true }));

app.listen(4790, () => {
  console.log("Ableton Automation API listening on :4790");
});
