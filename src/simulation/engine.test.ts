import { describe, expect, it } from "vitest";
import { InboundSimulationEngine } from "./engine";

describe("InboundSimulationEngine", () => {
  it("builds backlog when arrival rate exceeds effective throughput", () => {
    const engine = new InboundSimulationEngine({
      arrivalRatePerHour: 300,
      horizonHours: 8,
      shiftHours: 8,
      overtimeEnabled: false,
      dockDoors: 2,
      unloadMinutesPerUnit: 2,
      receivingStagingCapacity: 200,
      receivers: 2,
      receiveMinutesPerUnit: 2,
      receiverEfficiency: 1,
      receivedStagedCapacity: 180,
      forklifts: 2,
      putawayMinutesPerUnit: 2
    });

    const snapshot = engine.step(180);
    expect(snapshot.metrics.backlogUnits).toBeGreaterThan(0);
    expect(snapshot.metrics.verdict).toBe("Overloaded");
  });

  it("remains stable when all stages can process above arrivals", () => {
    const engine = new InboundSimulationEngine({
      arrivalRatePerHour: 90,
      horizonHours: 8,
      shiftHours: 8,
      overtimeEnabled: false,
      dockDoors: 4,
      unloadMinutesPerUnit: 1,
      receivingStagingCapacity: 300,
      receivers: 6,
      receiveMinutesPerUnit: 1,
      receiverEfficiency: 1.1,
      receivedStagedCapacity: 300,
      forklifts: 5,
      putawayMinutesPerUnit: 1
    });

    const snapshot = engine.step(180);
    expect(snapshot.metrics.backlogUnits).toBeLessThan(10);
    expect(snapshot.metrics.verdict).toBe("Stable");
  });

  it("identifies receivers as bottleneck when receive stage is constrained", () => {
    const engine = new InboundSimulationEngine({
      arrivalRatePerHour: 220,
      horizonHours: 8,
      shiftHours: 8,
      overtimeEnabled: false,
      dockDoors: 8,
      unloadMinutesPerUnit: 0.8,
      receivingStagingCapacity: 500,
      receivers: 1,
      receiveMinutesPerUnit: 3,
      receiverEfficiency: 1,
      receivedStagedCapacity: 500,
      forklifts: 8,
      putawayMinutesPerUnit: 0.8
    });

    const snapshot = engine.step(120);
    expect(snapshot.bottleneck.nodeId).toBe("receivers");
  });

  it("stops arrivals after shift hours are reached within each day", () => {
    const engine = new InboundSimulationEngine({
      arrivalRatePerHour: 60,
      horizonHours: 8,
      shiftHours: 1,
      overtimeEnabled: false,
      dockDoors: 0,
      unloadMinutesPerUnit: 1,
      receivingStagingCapacity: 300,
      receivers: 0,
      receiveMinutesPerUnit: 1,
      receiverEfficiency: 1,
      receivedStagedCapacity: 300,
      forklifts: 0,
      putawayMinutesPerUnit: 1
    });

    const snapshot = engine.step(120);
    expect(Math.round(snapshot.nodes.dock.queueUnits)).toBe(60);
  });

  it("continues processing after shift when overtime is enabled", () => {
    const engine = new InboundSimulationEngine({
      arrivalRatePerHour: 120,
      horizonHours: 8,
      shiftHours: 1,
      overtimeEnabled: true,
      dockDoors: 2,
      unloadMinutesPerUnit: 1,
      receivingStagingCapacity: 300,
      receivers: 2,
      receiveMinutesPerUnit: 1,
      receiverEfficiency: 1,
      receivedStagedCapacity: 300,
      forklifts: 2,
      putawayMinutesPerUnit: 1
    });

    const snapshot = engine.step(120);
    expect(snapshot.completedUnits).toBeGreaterThan(100);
  });
});
