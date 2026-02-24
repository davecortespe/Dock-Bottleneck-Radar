import {
  DEFAULT_PARAMETERS,
  type BottleneckReport,
  type HealthState,
  type NodeId,
  type SimulationParameters,
  type SimulationSnapshot,
  type Verdict
} from "../domain/types";

interface InternalState {
  simulatedMinutes: number;
  outsideQueueUnits: number;
  receivingStagingUnits: number;
  receivedStagedUnits: number;
  completedUnits: number;
  peakOutsideQueueUnits: number;
  blockedMinutes: Record<NodeId, number>;
  utilization: Record<NodeId, number>;
  recentCompletions: number[];
}

const NODE_ORDER: NodeId[] = [
  "dock",
  "receivingStaging",
  "receivers",
  "receivedStaged",
  "putaway"
];

export class InboundSimulationEngine {
  private params: SimulationParameters;
  private state: InternalState;

  constructor(initialParams: SimulationParameters = DEFAULT_PARAMETERS) {
    this.params = { ...initialParams };
    this.state = this.createInitialState();
  }

  public reset(): SimulationSnapshot {
    this.state = this.createInitialState();
    return this.getSnapshot();
  }

  public updateParameters(
    updates: Partial<SimulationParameters>
  ): SimulationSnapshot {
    this.params = { ...this.params, ...updates };
    return this.getSnapshot();
  }

  public getParameters(): SimulationParameters {
    return { ...this.params };
  }

  public step(steps = 1): SimulationSnapshot {
    const safeSteps = Math.max(1, Math.floor(steps));
    for (let i = 0; i < safeSteps; i += 1) {
      this.tickOneMinute();
    }
    return this.getSnapshot();
  }

  public getSnapshot(): SimulationSnapshot {
    const backlogUnits =
      this.state.outsideQueueUnits +
      this.state.receivingStagingUnits +
      this.state.receivedStagedUnits;
    const inSystemStockUnits =
      this.state.receivingStagingUnits + this.state.receivedStagedUnits;

    const recentSum = this.state.recentCompletions.reduce(
      (sum, value) => sum + value,
      0
    );
    const sampleSize = Math.max(1, this.state.recentCompletions.length);
    const actualThroughputPerHour = (recentSum / sampleSize) * 60;
    const requiredThroughputPerHour = this.params.arrivalRatePerHour;

    const netDrainPerHour = actualThroughputPerHour - requiredThroughputPerHour;
    const timeToClearBacklogHours =
      backlogUnits > 0 && netDrainPerHour > 0 ? backlogUnits / netDrainPerHour : null;

    const verdict = this.computeVerdict(
      requiredThroughputPerHour,
      actualThroughputPerHour,
      backlogUnits
    );

    const bottleneck = this.computeBottleneck();

    const nodes = {
      dock: {
        id: "dock" as const,
        queueUnits: this.state.outsideQueueUnits,
        utilization: this.state.utilization.dock,
        blockedMinutes: this.state.blockedMinutes.dock,
        health: this.healthFromUtilization(
          this.state.utilization.dock,
          this.state.blockedMinutes.dock > 0 && this.state.simulatedMinutes > 0
        ),
        capacityUnits: null
      },
      receivingStaging: {
        id: "receivingStaging" as const,
        queueUnits: this.state.receivingStagingUnits,
        utilization: this.state.utilization.receivingStaging,
        blockedMinutes: this.state.blockedMinutes.receivingStaging,
        health: this.healthFromUtilization(
          this.state.utilization.receivingStaging,
          this.state.utilization.receivingStaging >= 0.99
        ),
        capacityUnits: this.params.receivingStagingCapacity
      },
      receivers: {
        id: "receivers" as const,
        queueUnits: this.state.receivingStagingUnits,
        utilization: this.state.utilization.receivers,
        blockedMinutes: this.state.blockedMinutes.receivers,
        health: this.healthFromUtilization(
          this.state.utilization.receivers,
          this.state.blockedMinutes.receivers > 0 && this.state.simulatedMinutes > 0
        ),
        capacityUnits: null
      },
      receivedStaged: {
        id: "receivedStaged" as const,
        queueUnits: this.state.receivedStagedUnits,
        utilization: this.state.utilization.receivedStaged,
        blockedMinutes: this.state.blockedMinutes.receivedStaged,
        health: this.healthFromUtilization(
          this.state.utilization.receivedStaged,
          this.state.utilization.receivedStaged >= 0.99
        ),
        capacityUnits: this.params.receivedStagedCapacity
      },
      putaway: {
        id: "putaway" as const,
        queueUnits: this.state.receivedStagedUnits,
        utilization: this.state.utilization.putaway,
        blockedMinutes: this.state.blockedMinutes.putaway,
        health: this.healthFromUtilization(
          this.state.utilization.putaway,
          this.state.blockedMinutes.putaway > 0 && this.state.simulatedMinutes > 0
        ),
        capacityUnits: null
      }
    };

    return {
      simulatedMinutes: this.state.simulatedMinutes,
      completedUnits: this.state.completedUnits,
      nodes,
      metrics: {
        requiredThroughputPerHour,
        actualThroughputPerHour,
        backlogUnits,
        inSystemStockUnits,
        peakQueueUnits: this.state.peakOutsideQueueUnits,
        timeToClearBacklogHours,
        verdict
      },
      bottleneck
    };
  }

  private createInitialState(): InternalState {
    return {
      simulatedMinutes: 0,
      outsideQueueUnits: 0,
      receivingStagingUnits: 0,
      receivedStagedUnits: 0,
      completedUnits: 0,
      peakOutsideQueueUnits: 0,
      blockedMinutes: {
        dock: 0,
        receivingStaging: 0,
        receivers: 0,
        receivedStaged: 0,
        putaway: 0
      },
      utilization: {
        dock: 0,
        receivingStaging: 0,
        receivers: 0,
        receivedStaged: 0,
        putaway: 0
      },
      recentCompletions: []
    };
  }

  private tickOneMinute(): void {
    const minuteArrivals = this.arrivalRateForCurrentMinute();
    this.state.outsideQueueUnits += minuteArrivals;
    const workEnabledThisMinute =
      this.params.overtimeEnabled || this.isWithinReceivingHours();

    const dockRatePerMinute =
      workEnabledThisMinute && this.params.unloadMinutesPerUnit > 0
        ? this.params.dockDoors / this.params.unloadMinutesPerUnit
        : 0;
    const receiverRatePerMinute =
      workEnabledThisMinute && this.params.receiveMinutesPerUnit > 0
        ? (this.params.receivers * this.params.receiverEfficiency) /
          this.params.receiveMinutesPerUnit
        : 0;
    const putawayRatePerMinute =
      workEnabledThisMinute && this.params.putawayMinutesPerUnit > 0
        ? this.params.forklifts / this.params.putawayMinutesPerUnit
        : 0;

    const outsideDemand = this.state.outsideQueueUnits;
    const receivingDemand = this.state.receivingStagingUnits;
    const putawayDemand = this.state.receivedStagedUnits;

    const receivingRoom = Math.max(
      0,
      this.params.receivingStagingCapacity - this.state.receivingStagingUnits
    );
    const unloadedUnits = Math.min(
      this.state.outsideQueueUnits,
      dockRatePerMinute,
      receivingRoom
    );
    this.state.outsideQueueUnits -= unloadedUnits;
    this.state.receivingStagingUnits += unloadedUnits;

    const stagedRoom = Math.max(
      0,
      this.params.receivedStagedCapacity - this.state.receivedStagedUnits
    );
    const receivedUnits = Math.min(
      this.state.receivingStagingUnits,
      receiverRatePerMinute,
      stagedRoom
    );
    this.state.receivingStagingUnits -= receivedUnits;
    this.state.receivedStagedUnits += receivedUnits;

    const putawayUnits = Math.min(
      this.state.receivedStagedUnits,
      putawayRatePerMinute
    );
    this.state.receivedStagedUnits -= putawayUnits;
    this.state.completedUnits += putawayUnits;

    this.state.recentCompletions.push(putawayUnits);
    if (this.state.recentCompletions.length > 60) {
      this.state.recentCompletions.shift();
    }

    this.state.utilization.dock = this.utilizationFromDemandRate(
      outsideDemand,
      dockRatePerMinute
    );
    this.state.utilization.receivers = this.utilizationFromDemandRate(
      receivingDemand,
      receiverRatePerMinute
    );
    this.state.utilization.putaway = this.utilizationFromDemandRate(
      putawayDemand,
      putawayRatePerMinute
    );
    this.state.utilization.receivingStaging =
      this.params.receivingStagingCapacity > 0
        ? this.state.receivingStagingUnits / this.params.receivingStagingCapacity
        : 0;
    this.state.utilization.receivedStaged =
      this.params.receivedStagedCapacity > 0
        ? this.state.receivedStagedUnits / this.params.receivedStagedCapacity
        : 0;

    this.incrementBlocked("dock", outsideDemand > 0 && receivingRoom <= 0);
    this.incrementBlocked(
      "receivingStaging",
      this.state.utilization.receivingStaging >= 0.999 && this.state.outsideQueueUnits > 0
    );
    this.incrementBlocked("receivers", receivingDemand > 0 && stagedRoom <= 0);
    this.incrementBlocked(
      "receivedStaged",
      this.state.utilization.receivedStaged >= 0.999 &&
        this.state.receivingStagingUnits > 0
    );
    this.incrementBlocked("putaway", putawayDemand > 0 && putawayRatePerMinute <= 0);

    this.state.peakOutsideQueueUnits = Math.max(
      this.state.peakOutsideQueueUnits,
      this.state.outsideQueueUnits
    );
    this.state.simulatedMinutes += 1;
  }

  private arrivalRateForCurrentMinute(): number {
    if (!this.isWithinReceivingHours()) {
      return 0;
    }
    return this.params.arrivalRatePerHour / 60;
  }

  private isWithinReceivingHours(): boolean {
    const minutesPerDay = 24 * 60;
    const activeMinutesPerDay = Math.max(
      0,
      Math.min(minutesPerDay, Math.round(this.params.shiftHours * 60))
    );
    const minuteOfDay = this.state.simulatedMinutes % minutesPerDay;
    return minuteOfDay < activeMinutesPerDay;
  }

  private utilizationFromDemandRate(demand: number, ratePerMinute: number): number {
    if (ratePerMinute <= 0) {
      return demand > 0 ? 1 : 0;
    }
    return Math.min(1, demand / ratePerMinute);
  }

  private healthFromUtilization(utilization: number, blocked: boolean): HealthState {
    if (blocked || utilization > 0.95) {
      return "bottleneck";
    }
    if (utilization >= 0.8) {
      return "stressed";
    }
    return "stable";
  }

  private incrementBlocked(nodeId: NodeId, isBlocked: boolean): void {
    if (isBlocked) {
      this.state.blockedMinutes[nodeId] += 1;
    }
  }

  private computeVerdict(
    requiredThroughputPerHour: number,
    actualThroughputPerHour: number,
    backlogUnits: number
  ): Verdict {
    if (
      actualThroughputPerHour >= requiredThroughputPerHour &&
      backlogUnits < requiredThroughputPerHour * 0.5
    ) {
      return "Stable";
    }
    if (actualThroughputPerHour >= requiredThroughputPerHour * 0.9) {
      return "At Risk";
    }
    return "Overloaded";
  }

  private computeBottleneck(): BottleneckReport {
    let selectedNode: NodeId = NODE_ORDER[0];
    let selectedScore = -1;

    for (const nodeId of NODE_ORDER) {
      const utilization = this.state.utilization[nodeId];
      const blockedRatio =
        this.state.simulatedMinutes > 0
          ? this.state.blockedMinutes[nodeId] / this.state.simulatedMinutes
          : 0;
      const score = utilization * 0.7 + blockedRatio * 0.3;
      if (score > selectedScore) {
        selectedScore = score;
        selectedNode = nodeId;
      }
    }

    const utilization = this.state.utilization[selectedNode];
    const blockedRatio =
      this.state.simulatedMinutes > 0
        ? this.state.blockedMinutes[selectedNode] / this.state.simulatedMinutes
        : 0;

    let reason = "Capacity is near saturation.";
    if (blockedRatio > 0.2) {
      reason = "Sustained blocking is causing upstream queues.";
    } else if (utilization > 0.95) {
      reason = "Utilization is above 95% and near hard limit.";
    }

    return {
      nodeId: selectedNode,
      utilization,
      blockedRatio,
      reason
    };
  }
}
