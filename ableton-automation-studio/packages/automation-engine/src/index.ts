import type { AbletonProject, AutomationSuggestion, Section } from "@aas/shared-types/src/domain";

function hasDevice(project: AbletonProject, name: string): boolean {
  return project.tracks.some((track) => track.devices.some((d) => d.name.toLowerCase().includes(name.toLowerCase())));
}

function createSuggestion(partial: Omit<AutomationSuggestion, "id">): AutomationSuggestion {
  return { ...partial, id: crypto.randomUUID() };
}

export function generateSuggestions(project: AbletonProject, sections: Section[]): AutomationSuggestion[] {
  const suggestions: AutomationSuggestion[] = [];

  const buildup = sections.find((s) => s.type === "buildup");
  if (buildup && hasDevice(project, "Auto Filter")) {
    suggestions.push(createSuggestion({
      trackName: "Lead Bus",
      deviceName: "Auto Filter",
      parameterName: "Frequency",
      section: "buildup",
      curveShape: "ramp-up",
      startBar: buildup.startBar,
      endBar: buildup.endBar,
      valueStart: 180,
      valueEnd: 7800,
      reasoning: "Buildup benefits from progressive high-frequency reveal.",
      confidence: 0.89
    }));
  }

  const breakdown = sections.find((s) => s.type === "breakdown");
  if (breakdown) {
    suggestions.push(createSuggestion({
      trackName: "Pads",
      deviceName: "Return A Reverb",
      parameterName: "Send",
      section: "breakdown",
      curveShape: "ramp-up",
      startBar: breakdown.startBar,
      endBar: breakdown.endBar,
      valueStart: 0.12,
      valueEnd: 0.48,
      reasoning: "Increase space and depth in breakdown to contrast upcoming drop.",
      confidence: 0.84
    }));
  }

  const transition = sections.find((s) => s.type === "transition");
  if (transition) {
    suggestions.push(createSuggestion({
      trackName: "Kick",
      deviceName: "Utility",
      parameterName: "Gain",
      section: "transition",
      curveShape: "step",
      startBar: Math.max(transition.startBar, transition.endBar - 2),
      endBar: transition.endBar,
      valueStart: 0,
      valueEnd: -70,
      reasoning: "Brief kick mute before drop amplifies impact recovery.",
      confidence: 0.86
    }));
  }

  return suggestions.filter((item, idx, arr) => arr.findIndex((a) => a.trackName + a.parameterName + a.startBar === item.trackName + item.parameterName + item.startBar) === idx);
}
