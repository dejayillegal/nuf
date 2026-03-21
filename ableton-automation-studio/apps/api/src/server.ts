import express from "express";
import { z } from "zod";
import type { AbletonProject, AnalysisResult } from "@aas/shared-types/src/domain";
import { analyzeProject } from "@aas/music-analysis/src/index";
import { generateSuggestions } from "@aas/automation-engine/src/index";
import { toManualInstruction } from "@aas/manual-instruction-engine/src/index";

const app = express();
app.use(express.json({ limit: "25mb" }));

const sectionTypeSchema = z.enum(["intro", "groove", "buildup", "breakdown", "drop", "transition", "outro"]);

const analyzeSchema = z.object({
  project: z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    version: z.string().optional(),
    arrangement: z.object({
      tempo: z.number().finite().positive(),
      totalBars: z.number().int().positive(),
      sections: z.array(
        z.object({
          id: z.string().min(1),
          type: sectionTypeSchema,
          startBar: z.number().int().positive(),
          endBar: z.number().int().positive(),
          energy: z.number().min(0).max(1)
        })
      )
    }),
    tracks: z.array(
      z.object({
        id: z.string().min(1),
        name: z.string().min(1),
        type: z.enum(["audio", "midi", "return", "master"]),
        clips: z.array(
          z.object({
            id: z.string().min(1),
            name: z.string().min(1),
            startBeat: z.number().finite().min(0),
            endBeat: z.number().finite().min(0)
          })
        ),
        devices: z.array(
          z.object({
            id: z.string().min(1),
            name: z.string().min(1),
            type: z.string().min(1),
            parameters: z.array(
              z.object({
                id: z.string().min(1),
                name: z.string().min(1),
                min: z.number().finite(),
                max: z.number().finite(),
                value: z.number().finite(),
                unit: z.string().optional()
              })
            )
          })
        ),
        automation: z.array(
          z.object({
            parameterId: z.string().min(1),
            parameterName: z.string().min(1),
            points: z.array(z.object({ beat: z.number().finite().min(0), value: z.number().finite() }))
          })
        )
      })
    )
  })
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

app.use((error: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("Unhandled API error", error);
  return res.status(500).json({ error: "Internal server error" });
});

app.listen(4790, () => {
  console.log("Ableton Automation API listening on :4790");
});
