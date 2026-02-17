import type { SimulationParameters, SimulationSnapshot } from "../domain/types";
import { InboundSimulationEngine } from "./engine";

export type ScenarioComparison = {
  current: SimulationSnapshot;
  baseline: SimulationSnapshot;
  delta: {
    throughputPerHour: number;
    backlogUnits: number;
    peakQueueUnits: number;
    timeToClearHours: number | null;
  };
};

export function simulateScenarioForHorizon(
  params: SimulationParameters
): SimulationSnapshot {
  const engine = new InboundSimulationEngine(params);
  const minutes = Math.max(1, Math.round(params.horizonHours * 60));
  return engine.step(minutes);
}

export function createScenarioComparison(
  currentParams: SimulationParameters,
  baselineParams: SimulationParameters
): ScenarioComparison {
  const current = simulateScenarioForHorizon(currentParams);
  const baseline = simulateScenarioForHorizon(baselineParams);

  return {
    current,
    baseline,
    delta: {
      throughputPerHour:
        current.metrics.actualThroughputPerHour -
        baseline.metrics.actualThroughputPerHour,
      backlogUnits: current.metrics.backlogUnits - baseline.metrics.backlogUnits,
      peakQueueUnits:
        current.metrics.peakQueueUnits - baseline.metrics.peakQueueUnits,
      timeToClearHours: subtractNullable(
        current.metrics.timeToClearBacklogHours,
        baseline.metrics.timeToClearBacklogHours
      )
    }
  };
}

function subtractNullable(a: number | null, b: number | null): number | null {
  if (a === null || b === null) {
    return null;
  }
  return a - b;
}

