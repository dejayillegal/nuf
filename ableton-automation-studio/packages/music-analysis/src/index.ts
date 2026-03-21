import type { AbletonProject, Section } from "@aas/shared-types/src/domain";

export interface AnalysisCore {
  sections: Section[];
  energyTimeline: Array<{ bar: number; score: number }>;
  weakAutomationZones: Array<{ startBar: number; endBar: number; reason: string }>;
}

const sectionOrder: Section["type"][] = ["intro", "groove", "buildup", "breakdown", "drop", "transition", "outro"];

export function inferSections(project: AbletonProject): Section[] {
  const bars = project.arrangement.totalBars || 128;
  const chunk = Math.max(8, Math.floor(bars / sectionOrder.length));
  return sectionOrder.map((type, idx) => ({
    id: `${type}-${idx}`,
    type,
    startBar: idx * chunk + 1,
    endBar: idx === sectionOrder.length - 1 ? bars : (idx + 1) * chunk,
    energy: type === "drop" ? 0.95 : type === "buildup" ? 0.75 : type === "breakdown" ? 0.4 : 0.6
  }));
}

export function scoreEnergy(project: AbletonProject, sections: Section[]): Array<{ bar: number; score: number }> {
  const trackFactor = Math.min(1, project.tracks.length / 12);
  return sections.flatMap((section) => {
    const length = Math.max(1, section.endBar - section.startBar + 1);
    return Array.from({ length }, (_, i) => ({
      bar: section.startBar + i,
      score: Number((section.energy * 0.7 + trackFactor * 0.3).toFixed(3))
    }));
  });
}

export function detectWeakAutomation(project: AbletonProject, sections: Section[]): AnalysisCore["weakAutomationZones"] {
  const lanes = project.tracks.reduce((acc, t) => acc + t.automation.length, 0);
  const density = lanes / Math.max(1, project.tracks.length);
  if (density >= 2) return [];
  return sections
    .filter((section) => section.type === "buildup" || section.type === "transition" || section.type === "breakdown")
    .map((section) => ({
      startBar: section.startBar,
      endBar: section.endBar,
      reason: "Low automation density for high-impact section"
    }));
}

export function analyzeProject(project: AbletonProject): AnalysisCore {
  const sections = inferSections(project);
  return {
    sections,
    energyTimeline: scoreEnergy(project, sections),
    weakAutomationZones: detectWeakAutomation(project, sections)
  };
}
