import type { AutomationSuggestion, ManualInstruction } from "@aas/shared-types/src/domain";

export function toManualInstruction(suggestion: AutomationSuggestion): ManualInstruction {
  return {
    suggestionId: suggestion.id,
    title: `${suggestion.trackName} — ${suggestion.parameterName} automation`,
    steps: [
      "Open Arrangement View in Ableton Live.",
      `Select track "${suggestion.trackName}" and locate device "${suggestion.deviceName}".`,
      `Reveal automation lane for parameter "${suggestion.parameterName}".`,
      `From bar ${suggestion.startBar} to ${suggestion.endBar}, draw a ${suggestion.curveShape} from ${suggestion.valueStart} to ${suggestion.valueEnd}.`,
      "Use breakpoint handles so the final quarter creates strongest tension release."
    ],
    producerNotes: [
      "Monitor harshness near peak values; tame resonance if needed.",
      "A/B against previous 8 bars to preserve groove continuity."
    ]
  };
}
