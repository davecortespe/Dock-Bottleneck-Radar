import type { NodeId } from "../domain/types";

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

export const NODE_LAYOUTS: NodeLayout[] = [
  { id: "dock", label: "Dock Queue", x: 0.08, y: 0.26, width: 0.15, height: 0.48 },
  { id: "receivingStaging", label: "Receiving Staging", x: 0.27, y: 0.17, width: 0.15, height: 0.66 },
  { id: "receivers", label: "Receivers", x: 0.46, y: 0.26, width: 0.13, height: 0.48 },
  { id: "receivedStaged", label: "Received Staged", x: 0.62, y: 0.17, width: 0.15, height: 0.66 },
  { id: "putaway", label: "Put-away", x: 0.82, y: 0.26, width: 0.14, height: 0.48 }
];

export const SEGMENTS: Segment[] = [
  { from: "dock", to: "receivingStaging", color: "#0ea5e9", rateDriverNode: "dock", arc: -16 },
  { from: "receivingStaging", to: "receivers", color: "#10b981", rateDriverNode: "receivers", arc: 14 },
  { from: "receivers", to: "receivedStaged", color: "#f59e0b", rateDriverNode: "receivers", arc: -12 },
  { from: "receivedStaged", to: "putaway", color: "#8b5cf6", rateDriverNode: "putaway", arc: 16 }
];

export function resolveRect(nodeId: NodeId, width: number, height: number): ResolvedRect {
  const layout = NODE_LAYOUTS.find((item) => item.id === nodeId);
  if (!layout) {
    return { x: 0, y: 0, width: 0, height: 0, centerX: 0, centerY: 0 };
  }
  const x = width * layout.x;
  const y = height * layout.y;
  const rectWidth = width * layout.width;
  const rectHeight = height * layout.height;
  return {
    x,
    y,
    width: rectWidth,
    height: rectHeight,
    centerX: x + rectWidth / 2,
    centerY: y + rectHeight / 2
  };
}
