import express from "express";
import multer from "multer";
import { parseAlsBuffer } from "@aas/parser/src/index";
import { analyzeProject } from "@aas/music-analysis/src/index";
import { generateSuggestions } from "@aas/automation-engine/src/index";
import { toManualInstruction } from "@aas/manual-instruction-engine/src/index";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024 * 100 }
});
const app = express();

function hasAlsExtension(filename: string): boolean {
  return filename.toLowerCase().endsWith(".als");
}

function requireAlsFile(req: express.Request, res: express.Response): Buffer | null {
  if (!req.file) {
    res.status(400).json({ error: "Missing .als file" });
    return null;
  }

  if (!hasAlsExtension(req.file.originalname)) {
    res.status(400).json({ error: "File must use .als extension" });
    return null;
  }

  return req.file.buffer;
}

app.post("/bridge/import-als", upload.single("als"), (req, res) => {
  const input = requireAlsFile(req, res);
  if (!input) return;

  const project = parseAlsBuffer(input);
  return res.json({ project });
});

app.post("/bridge/analyze-local", upload.single("als"), (req, res) => {
  const input = requireAlsFile(req, res);
  if (!input) return;

  const project = parseAlsBuffer(input);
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

app.use((error: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (error instanceof multer.MulterError) {
    return res.status(400).json({ error: error.message });
  }

  console.error("Unhandled bridge error", error);
  return res.status(500).json({ error: "Internal server error" });
});

app.listen(4791, () => {
  console.log("Ableton local bridge listening on :4791");
});
