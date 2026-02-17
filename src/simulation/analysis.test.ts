import { describe, expect, it } from "vitest";
import { createScenarioComparison, simulateScenarioForHorizon } from "./analysis";

describe("scenario analysis helpers", () => {
  it("simulates horizon using parameterized hours", () => {
    const snapshot = simulateScenarioForHorizon({
      arrivalRatePerHour: 120,
      horizonHours: 2,
      shiftHours: 8,
      overtimeEnabled: false,
      dockDoors: 4,
      unloadMinutesPerUnit: 1,
      receivingStagingCapacity: 300,
      receivers: 4,
      receiveMinutesPerUnit: 1,
      receiverEfficiency: 1,
      receivedStagedCapacity: 300,
      forklifts: 4,
      putawayMinutesPerUnit: 1
    });

    expect(snapshot.simulatedMinutes).toBe(120);
  });

  it("returns negative backlog delta when current params improve throughput", () => {
    const baselineParams = {
      arrivalRatePerHour: 220,
      horizonHours: 6,
      shiftHours: 8,
      overtimeEnabled: false,
      dockDoors: 3,
      unloadMinutesPerUnit: 1.8,
      receivingStagingCapacity: 180,
      receivers: 2,
      receiveMinutesPerUnit: 2.2,
      receiverEfficiency: 1,
      receivedStagedCapacity: 180,
      forklifts: 2,
      putawayMinutesPerUnit: 2.2
    };

    const improvedParams = {
      ...baselineParams,
      receivers: 4,
      forklifts: 4,
      receiveMinutesPerUnit: 1.2,
      putawayMinutesPerUnit: 1.2
    };

    const comparison = createScenarioComparison(improvedParams, baselineParams);
    expect(comparison.delta.backlogUnits).toBeLessThan(0);
    expect(comparison.delta.throughputPerHour).toBeGreaterThan(0);
  });
});
