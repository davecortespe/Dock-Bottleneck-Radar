import type { NodeId, SimulationParameters } from "../domain/types";
import { clamp, lerp, normalize } from "./geometry";

export type NodeLayout = {
  id: NodeId;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type Segment = {
  from: NodeId;
  to: NodeId;
  color: string;
  rateDriverNode: NodeId;
  arc: number;
};

export type ResolvedRect = {
  x: number;
  y: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
};

export const LAYOUT: NodeLayout[] = [
  {
    id: "dock",
    label: "Dock Queue",
    x: 0.08,
    y: 0.26,
    width: 0.15,
    height: 0.48
  },
  {
    id: "receivingStaging",
    label: "Receiving Staging",
    x: 0.27,
    y: 0.17,
    width: 0.15,
    height: 0.66
  },
  {
    id: "receivers",
    label: "Receivers",
    x: 0.46,
    y: 0.26,
    width: 0.13,
    height: 0.48
  },
  {
    id: "receivedStaged",
    label: "Received Staged",
    x: 0.62,
    y: 0.17,
    width: 0.15,
    height: 0.66
  },
  {
    id: "putaway",
    label: "Put-away",
    x: 0.82,
    y: 0.26,
    width: 0.14,
    height: 0.48
  }
];

export const SEGMENTS: Segment[] = [
  {
    from: "dock",
    to: "receivingStaging",
    color: "#0ea5e9",
    rateDriverNode: "dock",
    arc: -16
  },
  {
    from: "receivingStaging",
    to: "receivers",
    color: "#10b981",
    rateDriverNode: "receivers",
    arc: 14
  },
  {
    from: "receivers",
    to: "receivedStaged",
    color: "#f59e0b",
    rateDriverNode: "receivers",
    arc: -12
  },
  {
    from: "receivedStaged",
    to: "putaway",
    color: "#f97316",
    rateDriverNode: "putaway",
    arc: 16
  }
];

export function layoutById(
  nodeId: NodeId,
  width: number,
  height: number,
  params: SimulationParameters
): ResolvedRect {
  const layout = LAYOUT.find((item) => item.id === nodeId);
  if (!layout) {
    return { x: 0, y: 0, width: 0, height: 0, centerX: 0, centerY: 0 };
  }
  const baseX = width * layout.x;
  const baseY = height * layout.y;
  const baseWidth = width * layout.width;
  const baseHeight = height * layout.height;
  const scale = layoutScaleForNode(nodeId, params);
  const rectWidth = baseWidth * scale.width;
  const rectHeight = baseHeight * scale.height;
  const baseCenterX = baseX + baseWidth / 2;
  const baseBottomY = baseY + baseHeight;
  const x = clamp(baseCenterX - rectWidth / 2, 8, width - rectWidth - 8);
  const y = clamp(baseBottomY - rectHeight, 8, height - rectHeight - 8);
  return {
    x,
    y,
    width: rectWidth,
    height: rectHeight,
    centerX: x + rectWidth / 2,
    centerY: y + rectHeight / 2
  };
}

function layoutScaleForNode(
  nodeId: NodeId,
  params: SimulationParameters
): { width: number; height: number } {
  const ratio = parameterRatioForNode(nodeId, params);
  if (nodeId === "receivingStaging" || nodeId === "receivedStaged") {
    return {
      width: lerp(0.94, 1.1, ratio),
      height: lerp(0.86, 1.18, ratio)
    };
  }
  return {
    width: lerp(0.92, 1.12, ratio),
    height: lerp(0.82, 1.24, ratio)
  };
}

function parameterRatioForNode(nodeId: NodeId, params: SimulationParameters): number {
  if (nodeId === "dock") {
    return normalize(params.dockDoors, 0, 20);
  }
  if (nodeId === "receivingStaging") {
    return normalize(params.receivingStagingCapacity, 10, 1000);
  }
  if (nodeId === "receivers") {
    return normalize(params.receivers, 0, 50);
  }
  if (nodeId === "receivedStaged") {
    return normalize(params.receivedStagedCapacity, 10, 1000);
  }
  return normalize(params.forklifts, 0, 40);
}

export function configIndicatorForNode(
  nodeId: NodeId,
  params: SimulationParameters
): { value: number; label: string } | null {
  if (nodeId === "dock") {
    return { value: params.dockDoors, label: "DOORS" };
  }
  if (nodeId === "receivers") {
    return { value: params.receivers, label: "RECV" };
  }
  if (nodeId === "putaway") {
    return { value: params.forklifts, label: "PUT" };
  }
  return null;
}
