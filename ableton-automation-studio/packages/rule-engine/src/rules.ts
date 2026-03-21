export interface SuggestionRule {
  id: string;
  description: string;
  tags: string[];
}

export const technoRules: SuggestionRule[] = [
  { id: "buildup-filter-sweep", description: "If buildup lacks sweep, suggest Auto Filter frequency ramp.", tags: ["buildup", "filter"] },
  { id: "breakdown-reverb-space", description: "If breakdown spatial movement is low, raise reverb send over section.", tags: ["breakdown", "space"] },
  { id: "predrop-kick-mute", description: "Mute or low-end strip kick in final transition bars before drop.", tags: ["drop", "impact"] },
  { id: "loop-evolution", description: "For repetitive loops add subtle saturator/utility movement every 8 bars.", tags: ["texture", "evolution"] }
];
