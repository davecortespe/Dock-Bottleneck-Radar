import { useRef, useState } from "react";
import type { SimulationParameters } from "../domain/types";
import type { StoredScenario } from "../hooks/useScenarioLibrary";

type Props = {
  scenarioName: string;
  onScenarioNameChange: (value: string) => void;
  scenarios: StoredScenario[];
  onSaveScenario: () => void;
  onLoadScenario: (params: SimulationParameters) => void;
  onDuplicateScenario: (scenarioId: string) => void;
  onDeleteScenario: (scenarioId: string) => void;
  onExportScenarios: () => void;
  onImportScenarios: (file: File) => Promise<{ imported: number; skipped: number }>;
};

export function ScenarioPanel({
  scenarioName,
  onScenarioNameChange,
  scenarios,
  onSaveScenario,
  onLoadScenario,
  onDuplicateScenario,
  onDeleteScenario,
  onExportScenarios,
  onImportScenarios
}: Props) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importStatus, setImportStatus] = useState<string>("");

  const openImportPicker = () => {
    fileInputRef.current?.click();
  };

  const handleImportFile = async (file: File) => {
    const result = await onImportScenarios(file);
    if (result.imported === 0 && result.skipped > 0) {
      setImportStatus("Import failed: no valid scenarios found.");
      return;
    }
    if (result.skipped > 0) {
      setImportStatus(`Imported ${result.imported} scenario(s), skipped ${result.skipped}.`);
      return;
    }
    setImportStatus(`Imported ${result.imported} scenario(s).`);
  };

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
      <div className="scenario-actions">
        <button onClick={onExportScenarios}>Export</button>
        <button onClick={openImportPicker}>Open</button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="scenario-file-input"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) {
              return;
            }
            void handleImportFile(file);
            event.currentTarget.value = "";
          }}
        />
      </div>
      {importStatus && <div className="scenario-status">{importStatus}</div>}

      <div className="scenario-list">
        {scenarios.length === 0 && (
          <div className="scenario-empty">No saved scenarios yet.</div>
        )}
        {scenarios.map((scenario) => (
          <div key={scenario.id} className="scenario-item">
            <div className="scenario-meta">
              <div className="scenario-name">{scenario.name}</div>
              <div className="scenario-date">{formatDate(scenario.createdAtIso)}</div>
              <div className="scenario-params">
                ARR {Math.round(scenario.params.arrivalRatePerHour)} | DOORS {scenario.params.dockDoors} | RECV{" "}
                {scenario.params.receivers} | PUT {scenario.params.forklifts}
              </div>
            </div>
            <div className="scenario-buttons">
              <button onClick={() => onLoadScenario(scenario.params)}>Load</button>
              <button onClick={() => onDuplicateScenario(scenario.id)}>Duplicate</button>
              <button onClick={() => onDeleteScenario(scenario.id)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "Unknown date";
  }
  return date.toLocaleString();
}
