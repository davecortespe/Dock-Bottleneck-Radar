import type { SimulationParameters } from "../domain/types";
import type { StoredScenario } from "../hooks/useScenarioLibrary";
import { formatDate } from "../utils/formatters";

type Props = {
  scenarioName: string;
  onScenarioNameChange: (value: string) => void;
  scenarios: StoredScenario[];
  onSaveScenario: () => void;
  onLoadScenario: (params: SimulationParameters) => void;
  onDuplicateScenario: (scenarioId: string) => void;
  onDeleteScenario: (scenarioId: string) => void;
};

export function ScenarioPanel({
  scenarioName,
  onScenarioNameChange,
  scenarios,
  onSaveScenario,
  onLoadScenario,
  onDuplicateScenario,
  onDeleteScenario
}: Props) {
  return (
    <div className="scenario-panel">
      <h3>Scenarios</h3>
      <div className="scenario-actions">
        <input
          type="text"
          placeholder="Scenario name"
          value={scenarioName}
          onChange={(event) => onScenarioNameChange(event.target.value)}
        />
        <button onClick={onSaveScenario}>Save</button>
      </div>

      <div className="scenario-list">
        {scenarios.length === 0 && (
          <div className="scenario-empty">No saved scenarios yet.</div>
        )}
        {scenarios.map((scenario) => (
          <div key={scenario.id} className="scenario-item">
            <div className="scenario-meta">
              <div className="scenario-name">{scenario.name}</div>
              <div className="scenario-date">
                {formatDate(scenario.createdAtIso)}
              </div>
            </div>
            <div className="scenario-buttons">
              <button onClick={() => onLoadScenario(scenario.params)}>
                Load
              </button>
              <button onClick={() => onDuplicateScenario(scenario.id)}>
                Duplicate
              </button>
              <button onClick={() => onDeleteScenario(scenario.id)}>
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
