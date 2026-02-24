import { useMemo, useState } from "react";
import { DEFAULT_PARAMETERS, type SimulationParameters } from "../domain/types";

export type StoredScenario = {
  id: string;
  name: string;
  createdAtIso: string;
  params: SimulationParameters;
};

const SCENARIO_STORAGE_KEY = "warehouse-incoming-scenarios-v1";
const SCENARIO_EXPORT_KIND = "warehouse-incoming-scenarios";
const SCENARIO_EXPORT_VERSION = 1;

type ScenarioExportPayload = {
  kind: typeof SCENARIO_EXPORT_KIND;
  version: number;
  exportedAtIso: string;
  scenarios: StoredScenario[];
};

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
      params: cloneSimulationParameters(normalizeParams(params))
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

  const exportScenarios = (): void => {
    const payload: ScenarioExportPayload = {
      kind: SCENARIO_EXPORT_KIND,
      version: SCENARIO_EXPORT_VERSION,
      exportedAtIso: new Date().toISOString(),
      scenarios
    };
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `warehouse-scenarios-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const importScenariosFromFile = async (
    file: File
  ): Promise<{ imported: number; skipped: number }> => {
    const text = await file.text();
    const { importedScenarios, skipped } = parseScenarioImportText(text);
    if (importedScenarios.length === 0) {
      return { imported: 0, skipped };
    }

    const existingIds = new Set(scenarios.map((item) => item.id));
    const mergedIncoming = importedScenarios.map((item) => {
      if (!existingIds.has(item.id)) {
        existingIds.add(item.id);
        return item;
      }
      return {
        ...item,
        id: crypto.randomUUID()
      };
    });
    const next = [...mergedIncoming, ...scenarios].slice(0, 50);
    setScenarios(next);
    writeScenariosToStorage(next);
    return { imported: mergedIncoming.length, skipped };
  };

  return {
    scenarios: sortedScenarios,
    scenarioName,
    setScenarioName,
    saveScenario,
    duplicateScenario,
    deleteScenario,
    exportScenarios,
    importScenariosFromFile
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

function cloneSimulationParameters(
  params: SimulationParameters
): SimulationParameters {
  return {
    arrivalRatePerHour: params.arrivalRatePerHour,
    horizonHours: params.horizonHours,
    shiftHours: params.shiftHours,
    overtimeEnabled: params.overtimeEnabled,
    dockDoors: params.dockDoors,
    unloadMinutesPerUnit: params.unloadMinutesPerUnit,
    receivingStagingCapacity: params.receivingStagingCapacity,
    receivers: params.receivers,
    receiveMinutesPerUnit: params.receiveMinutesPerUnit,
    receiverEfficiency: params.receiverEfficiency,
    receivedStagedCapacity: params.receivedStagedCapacity,
    forklifts: params.forklifts,
    putawayMinutesPerUnit: params.putawayMinutesPerUnit
  };
}

export function parseScenarioImportText(
  text: string
): { importedScenarios: StoredScenario[]; skipped: number } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { importedScenarios: [], skipped: 1 };
  }

  let candidates: unknown[] = [];
  if (Array.isArray(parsed)) {
    candidates = parsed;
  } else if (
    typeof parsed === "object" &&
    parsed !== null &&
    Array.isArray((parsed as { scenarios?: unknown[] }).scenarios)
  ) {
    candidates = (parsed as { scenarios: unknown[] }).scenarios;
  } else {
    return { importedScenarios: [], skipped: 1 };
  }

  const importedScenarios: StoredScenario[] = [];
  let skipped = 0;
  for (let index = 0; index < candidates.length; index += 1) {
    const candidate = candidates[index];
    const normalized = normalizeImportedScenario(candidate, index);
    if (normalized) {
      importedScenarios.push(normalized);
    } else {
      skipped += 1;
    }
  }

  return { importedScenarios, skipped };
}

function normalizeImportedScenario(
  value: unknown,
  index: number
): StoredScenario | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const candidate = value as Partial<StoredScenario>;
  if (typeof candidate.params !== "object" || candidate.params === null) {
    return null;
  }

  const createdAtIso =
    typeof candidate.createdAtIso === "string" &&
    Number.isFinite(new Date(candidate.createdAtIso).getTime())
      ? candidate.createdAtIso
      : new Date().toISOString();

  return {
    id:
      typeof candidate.id === "string" && candidate.id.length > 0
        ? candidate.id
        : crypto.randomUUID(),
    name:
      typeof candidate.name === "string" && candidate.name.trim().length > 0
        ? candidate.name.trim()
        : `Imported Scenario ${index + 1}`,
    createdAtIso,
    params: normalizeParams(candidate.params)
  };
}
