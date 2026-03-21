export type SectionType =
  | "intro"
  | "groove"
  | "buildup"
  | "breakdown"
  | "drop"
  | "transition"
  | "outro";

export interface AutomationPoint {
  beat: number;
  value: number;
}

export interface AutomationLane {
  parameterId: string;
  parameterName: string;
  points: AutomationPoint[];
}

export interface Parameter {
  id: string;
  name: string;
  min: number;
  max: number;
  value: number;
  unit?: string;
}

export interface Device {
  id: string;
  name: string;
  type: string;
  parameters: Parameter[];
}

export interface Clip {
  id: string;
  name: string;
  startBeat: number;
  endBeat: number;
}

export interface Track {
  id: string;
  name: string;
  type: "audio" | "midi" | "return" | "master";
  clips: Clip[];
  devices: Device[];
  automation: AutomationLane[];
}

export interface Section {
  id: string;
  type: SectionType;
  startBar: number;
  endBar: number;
  energy: number;
}

export interface Arrangement {
  tempo: number;
  totalBars: number;
  sections: Section[];
}

export interface AbletonProject {
  id: string;
  name: string;
  version?: string;
  arrangement: Arrangement;
  tracks: Track[];
}

export interface AutomationSuggestion {
  id: string;
  trackName: string;
  deviceName: string;
  parameterName: string;
  section: SectionType;
  curveShape: "ramp-up" | "ramp-down" | "s-curve" | "pulse" | "step";
  startBar: number;
  endBar: number;
  valueStart: number;
  valueEnd: number;
  reasoning: string;
  confidence: number;
}

export interface ManualInstruction {
  suggestionId: string;
  title: string;
  steps: string[];
  producerNotes: string[];
}

export interface AnalysisResult {
  project: AbletonProject;
  energyTimeline: Array<{ bar: number; score: number }>;
  weakAutomationZones: Array<{ startBar: number; endBar: number; reason: string }>;
  suggestions: AutomationSuggestion[];
  manualInstructions: ManualInstruction[];
}
