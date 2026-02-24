import { describe, expect, it } from "vitest";
import { InboundSimulationEngine } from "./engine";
import { estimateDockToStockHours } from "./kpis";
import type { SimulationSnapshot } from "../domain/types";

describe("estimateDockToStockHours", () => {
  it("returns a positive forecast for active capacity", () => {
    const params = {
      arrivalRatePerHour: 180,
      horizonHours: 8,
      shiftHours: 8,
      overtimeEnabled: false,
      dockDoors: 3,
      unloadMinutesPerUnit: 1.5,
      receivingStagingCapacity: 280,
      receivers: 3,
      receiveMinutesPerUnit: 1.8,
      receiverEfficiency: 1,
      receivedStagedCapacity: 240,
      forklifts: 3,
      putawayMinutesPerUnit: 1.6
    };
    const engine = new InboundSimulationEngine(params);
    const snapshot = engine.step(120);
    const forecast = estimateDockToStockHours(snapshot, params);
    expect(forecast).not.toBeNull();
    expect((forecast as number) > 0).toBe(true);
  });

  it("returns null when a required stage has zero capacity", () => {
    const params = {
      arrivalRatePerHour: 180,
      horizonHours: 8,
      shiftHours: 8,
      overtimeEnabled: false,
      dockDoors: 0,
      unloadMinutesPerUnit: 1.5,
      receivingStagingCapacity: 280,
      receivers: 3,
      receiveMinutesPerUnit: 1.8,
      receiverEfficiency: 1,
      receivedStagedCapacity: 240,
      forklifts: 3,
      putawayMinutesPerUnit: 1.6
    };
    const engine = new InboundSimulationEngine(params);
    const snapshot = engine.step(30);
    expect(estimateDockToStockHours(snapshot, params)).toBeNull();
  });

  it("increases forecast after shift close for same backlog when overtime is off", () => {
    const params = {
      arrivalRatePerHour: 180,
      horizonHours: 8,
      shiftHours: 8,
      overtimeEnabled: false,
      dockDoors: 2,
      unloadMinutesPerUnit: 1,
      receivingStagingCapacity: 280,
      receivers: 2,
      receiveMinutesPerUnit: 1,
      receiverEfficiency: 1,
      receivedStagedCapacity: 240,
      forklifts: 2,
      putawayMinutesPerUnit: 1
    };

    const openShiftSnapshot = mockSnapshot(120, 120, 0, 0);
    const offShiftSnapshot = mockSnapshot(600, 120, 0, 0);
    const openShift = estimateDockToStockHours(openShiftSnapshot, params);
    const offShift = estimateDockToStockHours(offShiftSnapshot, params);

    expect(openShift).not.toBeNull();
    expect(offShift).not.toBeNull();
    expect((offShift as number) - (openShift as number)).toBeGreaterThan(10);
  });
});

function mockSnapshot(
  simulatedMinutes: number,
  dockQueue: number,
  receivingQueue: number,
  putawayQueue: number
): SimulationSnapshot {
  return {
    simulatedMinutes,
    completedUnits: 0,
    nodes: {
      dock: {
        id: "dock",
        queueUnits: dockQueue,
        utilization: 0,
        blockedMinutes: 0,
        health: "stable",
        capacityUnits: null
      },
      receivingStaging: {
        id: "receivingStaging",
        queueUnits: receivingQueue,
        utilization: 0,
        blockedMinutes: 0,
        health: "stable",
        capacityUnits: 0
      },
      receivers: {
        id: "receivers",
        queueUnits: receivingQueue,
        utilization: 0,
        blockedMinutes: 0,
        health: "stable",
        capacityUnits: null
      },
      receivedStaged: {
        id: "receivedStaged",
        queueUnits: putawayQueue,
        utilization: 0,
        blockedMinutes: 0,
        health: "stable",
        capacityUnits: 0
      },
      putaway: {
        id: "putaway",
        queueUnits: putawayQueue,
        utilization: 0,
        blockedMinutes: 0,
        health: "stable",
        capacityUnits: null
      }
    },
    metrics: {
      requiredThroughputPerHour: 0,
      actualThroughputPerHour: 0,
      backlogUnits: dockQueue + receivingQueue + putawayQueue,
      inSystemStockUnits: receivingQueue + putawayQueue,
      peakQueueUnits: 0,
      timeToClearBacklogHours: null,
      verdict: "Stable"
    },
    bottleneck: {
      nodeId: "dock",
      utilization: 0,
      blockedRatio: 0,
      reason: ""
    }
  };
}
