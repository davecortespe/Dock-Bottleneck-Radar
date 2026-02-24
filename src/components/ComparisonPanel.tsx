import type { StoredScenario } from "../hooks/useScenarioLibrary";
import type { ScenarioComparison } from "../simulation/analysis";

type Props = {
  scenarios: StoredScenario[];
  selectedScenarioId: string;
  onSelectScenarioId: (scenarioId: string) => void;
  comparison: ScenarioComparison | null;
  showGhostOverlay: boolean;
  onToggleGhostOverlay: (value: boolean) => void;
  onExportCsv: () => void;
};

export function ComparisonPanel({
  scenarios,
  selectedScenarioId,
  onSelectScenarioId,
  comparison,
  showGhostOverlay,
  onToggleGhostOverlay,
  onExportCsv
}: Props) {
  const deltas: Array<{
    label: string;
    value: number | null;
    betterWhenPositive: boolean;
    precision?: number;
  }> = comparison
    ? [
        {
          label: "Throughput Delta (units/h)",
          value: comparison.delta.throughputPerHour,
          betterWhenPositive: true
        },
        {
          label: "Backlog Delta (units)",
          value: comparison.delta.backlogUnits,
          betterWhenPositive: false
        },
        {
          label: "Peak Queue Delta (units)",
          value: comparison.delta.peakQueueUnits,
          betterWhenPositive: false
        },
        {
          label: "Time To Clear Delta (h)",
          value: comparison.delta.timeToClearHours,
          betterWhenPositive: false,
          precision: 2
        }
      ]
    : [];

  return (
    <div className="comparison-panel">
      <div className="comparison-header">
        <h3>Scenario Comparison</h3>
        <button onClick={onExportCsv} disabled={!comparison}>
          Export CSV
        </button>
      </div>

      <div className="comparison-controls">
        <label>
          Compare Current To
          <select
            value={selectedScenarioId}
            onChange={(event) => onSelectScenarioId(event.target.value)}
          >
            <option value="">Select baseline scenario</option>
            {scenarios.map((scenario) => (
              <option key={scenario.id} value={scenario.id}>
                {scenario.name}
              </option>
            ))}
          </select>
        </label>

        <label className="ghost-toggle">
          <input
            type="checkbox"
            checked={showGhostOverlay}
            onChange={(event) => onToggleGhostOverlay(event.target.checked)}
            disabled={!comparison}
          />
          Show Baseline Ghost Overlay
        </label>
      </div>

      {!comparison && (
        <div className="comparison-empty">
          Pick a saved scenario to see throughput/backlog deltas.
        </div>
      )}

      {comparison && (
        <div className="comparison-grid">
          {deltas.map((metric) => (
            <MetricDelta
              key={metric.label}
              label={metric.label}
              value={metric.value}
              betterWhenPositive={metric.betterWhenPositive}
              precision={metric.precision}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function MetricDelta({
  label,
  value,
  betterWhenPositive,
  precision = 1
}: {
  label: string;
  value: number | null;
  betterWhenPositive: boolean;
  precision?: number;
}) {
  if (value === null || !Number.isFinite(value)) {
    return (
      <div className="delta-item">
        <span className="delta-label">{label}</span>
        <span className="delta-value neutral">N/A</span>
      </div>
    );
  }

  const sign = value > 0 ? "+" : "";
  const rounded = value.toFixed(precision);
  const positiveIsGood = betterWhenPositive;
  const isGood = value === 0 ? null : positiveIsGood ? value > 0 : value < 0;
  const toneClass = isGood === null ? "neutral" : isGood ? "good" : "bad";

  return (
    <div className="delta-item">
      <span className="delta-label">{label}</span>
      <span className={`delta-value ${toneClass}`}>
        {sign}
        {rounded}
      </span>
    </div>
  );
}
