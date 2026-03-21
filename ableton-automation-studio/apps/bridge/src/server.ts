import express from "express";
import multer from "multer";
import { parseAlsBuffer } from "@aas/parser/src/index";
import { analyzeProject } from "@aas/music-analysis/src/index";
import { generateSuggestions } from "@aas/automation-engine/src/index";
import { toManualInstruction } from "@aas/manual-instruction-engine/src/index";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 1024 * 1024 * 100 } });
const app = express();

app.post("/bridge/import-als", upload.single("als"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "Missing .als file" });
  }
  const project = parseAlsBuffer(req.file.buffer);
  return res.json({ project });
});

app.post("/bridge/analyze-local", upload.single("als"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "Missing .als file" });
  }
  const project = parseAlsBuffer(req.file.buffer);
  const core = analyzeProject(project);
  const suggestions = generateSuggestions(project, core.sections);
  return res.json({
    project: { ...project, arrangement: { ...project.arrangement, sections: core.sections } },
    energyTimeline: core.energyTimeline,
    weakAutomationZones: core.weakAutomationZones,
    suggestions,
    manualInstructions: suggestions.map(toManualInstruction)
  });
});

app.listen(4791, () => {
  console.log("Ableton local bridge listening on :4791");
});
