import { useMemo, useState } from "react";
import { DEFAULT_PARAMETERS, type SimulationParameters } from "../domain/types";

export type StoredScenario = {
  id: string;
  name: string;
  createdAtIso: string;
  params: SimulationParameters;
};

const SCENARIO_STORAGE_KEY = "warehouse-incoming-scenarios-v1";

export function useScenarioLibrary() {
  const [scenarios, setScenarios] = useState<StoredScenario[]>(() =>
    readScenariosFromStorage()
  );
  const [scenarioName, setScenarioName] = useState("");

  const sortedScenarios = useMemo(
    () =>
      [...scenarios].sort((a, b) => {
        if (a.createdAtIso === b.createdAtIso) {
          return a.name.localeCompare(b.name);
        }
        return a.createdAtIso > b.createdAtIso ? -1 : 1;
      }),
    [scenarios]
  );

  const saveScenario = (
    params: SimulationParameters,
    explicitName?: string
  ): void => {
    const trimmed = (explicitName ?? scenarioName).trim();
    const nextScenario: StoredScenario = {
      id: crypto.randomUUID(),
      name:
        trimmed.length > 0
          ? trimmed
          : `Scenario ${new Date().toLocaleTimeString()}`,
      createdAtIso: new Date().toISOString(),
      params: normalizeParams(params)
    };
    const next = [nextScenario, ...scenarios].slice(0, 50);
    setScenarios(next);
    writeScenariosToStorage(next);
    setScenarioName("");
  };

  const duplicateScenario = (scenarioId: string): void => {
    const scenario = scenarios.find((item) => item.id === scenarioId);
    if (!scenario) {
      return;
    }
    const nextScenario: StoredScenario = {
      ...scenario,
      id: crypto.randomUUID(),
      name: `${scenario.name} (Copy)`,
      createdAtIso: new Date().toISOString()
    };
    const next = [nextScenario, ...scenarios].slice(0, 50);
    setScenarios(next);
    writeScenariosToStorage(next);
  };

  const deleteScenario = (scenarioId: string): void => {
    const next = scenarios.filter((item) => item.id !== scenarioId);
    setScenarios(next);
    writeScenariosToStorage(next);
  };

  return {
    scenarios: sortedScenarios,
    scenarioName,
    setScenarioName,
    saveScenario,
    duplicateScenario,
    deleteScenario
  };
}

function readScenariosFromStorage(): StoredScenario[] {
  try {
    const raw = localStorage.getItem(SCENARIO_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as StoredScenario[];
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(isValidScenario).map((item) => ({
      ...item,
      params: normalizeParams(item.params)
    }));
  } catch {
    return [];
  }
}

function writeScenariosToStorage(scenarios: StoredScenario[]): void {
  localStorage.setItem(SCENARIO_STORAGE_KEY, JSON.stringify(scenarios));
}

function isValidScenario(value: unknown): value is StoredScenario {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Partial<StoredScenario>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.name === "string" &&
    typeof candidate.createdAtIso === "string" &&
    typeof candidate.params === "object" &&
    candidate.params !== null
  );
}

function normalizeParams(
  params: Partial<SimulationParameters> | SimulationParameters
): SimulationParameters {
  return {
    ...DEFAULT_PARAMETERS,
    ...params
  };
}
