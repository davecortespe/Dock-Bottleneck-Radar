export type NodeId =
  | "dock"
  | "receivingStaging"
  | "receivers"
  | "receivedStaged"
  | "putaway";

export type HealthState = "stable" | "stressed" | "bottleneck";
export type Verdict = "Stable" | "At Risk" | "Overloaded";

export interface SimulationParameters {
  arrivalRatePerHour: number;
  horizonHours: number;
  shiftHours: number;
  overtimeEnabled: boolean;
  dockDoors: number;
  unloadMinutesPerUnit: number;
  receivingStagingCapacity: number;
  receivers: number;
  receiveMinutesPerUnit: number;
  receiverEfficiency: number;
  receivedStagedCapacity: number;
  forklifts: number;
  putawayMinutesPerUnit: number;
}

export interface NodeSnapshot {
  id: NodeId;
  queueUnits: number;
  utilization: number;
  blockedMinutes: number;
  health: HealthState;
  capacityUnits: number | null;
}

export interface SimulationMetrics {
  requiredThroughputPerHour: number;
  actualThroughputPerHour: number;
  backlogUnits: number;
  inSystemStockUnits: number;
  peakQueueUnits: number;
  timeToClearBacklogHours: number | null;
  verdict: Verdict;
}

export interface BottleneckReport {
  nodeId: NodeId;
  utilization: number;
  blockedRatio: number;
  reason: string;
}

export interface SimulationSnapshot {
  simulatedMinutes: number;
  completedUnits: number;
  nodes: Record<NodeId, NodeSnapshot>;
  metrics: SimulationMetrics;
  bottleneck: BottleneckReport;
}

export const DEFAULT_PARAMETERS: SimulationParameters = {
  arrivalRatePerHour: 20,
  horizonHours: 8,
  shiftHours: 8,
  overtimeEnabled: false,
  dockDoors: 3,
  unloadMinutesPerUnit: 10,
  receivingStagingCapacity: 280,
  receivers: 4,
  receiveMinutesPerUnit: 10,
  receiverEfficiency: 1,
  receivedStagedCapacity: 40,
  forklifts: 3,
  putawayMinutesPerUnit: 15
};
