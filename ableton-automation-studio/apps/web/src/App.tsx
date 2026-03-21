import { useMemo, useState } from "react";
import type { AnalysisResult, AutomationSuggestion } from "@aas/shared-types/src/domain";

export function App(): JSX.Element {
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [selectedSuggestion, setSelectedSuggestion] = useState<AutomationSuggestion | null>(null);

  const grouped = useMemo(() => {
    if (!result) return {} as Record<string, AutomationSuggestion[]>;
    return result.suggestions.reduce<Record<string, AutomationSuggestion[]>>((acc, suggestion) => {
      acc[suggestion.section] = acc[suggestion.section] ?? [];
      acc[suggestion.section].push(suggestion);
      return acc;
    }, {});
  }, [result]);

  return (
    <main>
      <h1>Ableton Automation Intelligence</h1>
      <button type="button" onClick={() => void setResult(null)}>Import .als</button>
      {Object.entries(grouped).map(([section, suggestions]) => (
        <section key={section}>
          <h2>{section}</h2>
          {suggestions.map((s) => (
            <button key={s.id} type="button" onClick={() => setSelectedSuggestion(s)}>
              {s.trackName} • {s.parameterName} • {Math.round(s.confidence * 100)}%
            </button>
          ))}
        </section>
      ))}
      {selectedSuggestion && (
        <aside>
          <h3>{selectedSuggestion.trackName}</h3>
          <p>{selectedSuggestion.reasoning}</p>
        </aside>
      )}
    </main>
  );
}
