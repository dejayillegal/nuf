import { useMemo, useState } from "react";
import type { AbletonProject, AnalysisResult, AutomationSuggestion } from "@aas/shared-types/src/domain";

const sampleProject: AbletonProject = {
  id: "sample-project",
  name: "Sample Track",
  arrangement: { tempo: 130, totalBars: 64, sections: [] },
  tracks: [
    {
      id: "track-1",
      name: "Lead Bus",
      type: "audio",
      clips: [{ id: "clip-1", name: "Lead loop", startBeat: 0, endBeat: 64 }],
      devices: [
        {
          id: "device-1",
          name: "Auto Filter",
          type: "Filter",
          parameters: [{ id: "param-1", name: "Frequency", min: 20, max: 18000, value: 1000 }]
        }
      ],
      automation: []
    }
  ]
};

export function App(): JSX.Element {
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [selectedSuggestion, setSelectedSuggestion] = useState<AutomationSuggestion | null>(null);
  const [input, setInput] = useState<string>(JSON.stringify(sampleProject, null, 2));
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const grouped = useMemo(() => {
    if (!result) return {} as Record<string, AutomationSuggestion[]>;
    return result.suggestions.reduce<Record<string, AutomationSuggestion[]>>((acc, suggestion) => {
      acc[suggestion.section] = acc[suggestion.section] ?? [];
      acc[suggestion.section].push(suggestion);
      return acc;
    }, {});
  }, [result]);

  async function analyzeProjectJson(): Promise<void> {
    setError(null);
    setIsLoading(true);

    try {
      const project = JSON.parse(input) as AbletonProject;
      const response = await fetch("/v1/projects/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ project })
      });

      if (!response.ok) {
        const body = (await response.json()) as { error?: unknown };
        throw new Error(`Analyze failed (${response.status}): ${JSON.stringify(body.error ?? "unknown")}`);
      }

      const body = (await response.json()) as AnalysisResult;
      setResult(body);
      setSelectedSuggestion(body.suggestions[0] ?? null);
    } catch (err) {
      setResult(null);
      setSelectedSuggestion(null);
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main>
      <h1>Ableton Automation Intelligence</h1>
      <p>Paste an AbletonProject JSON payload and run production API analysis.</p>
      <textarea
        aria-label="Ableton project JSON"
        rows={20}
        cols={100}
        value={input}
        onChange={(event) => setInput(event.target.value)}
      />
      <div>
        <button type="button" onClick={() => void analyzeProjectJson()} disabled={isLoading}>
          {isLoading ? "Analyzing..." : "Analyze JSON"}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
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
