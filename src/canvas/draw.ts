import type { NodeId, SimulationParameters, SimulationSnapshot } from "../domain/types";
import {
  clamp,
  colorsForHealth,
  fillRoundedRect,
  seeded,
  strokeRoundedRect,
  withAlpha
} from "./geometry";
import { configIndicatorForNode, LAYOUT, layoutById, SEGMENTS } from "./layout";
import type { Particle } from "./particles";

export function drawBackground(
  context: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  const gradient = context.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "#061632");
  gradient.addColorStop(1, "#031022");
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);

  context.strokeStyle = "rgba(18, 148, 196, 0.09)";
  context.lineWidth = 1;
  for (let x = 0; x < width; x += 40) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, height);
    context.stroke();
  }
}

export function drawSegments(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  snapshot: SimulationSnapshot,
  params: SimulationParameters
): void {
  for (let index = 0; index < SEGMENTS.length; index += 1) {
    const segment = SEGMENTS[index];
    const from = layoutById(segment.from, width, height, params);
    const to = layoutById(segment.to, width, height, params);
    const utilization = snapshot.nodes[segment.rateDriverNode].utilization;

    context.beginPath();
    context.moveTo(from.centerX, from.centerY);
    context.quadraticCurveTo(
      (from.centerX + to.centerX) / 2,
      (from.centerY + to.centerY) / 2 + segment.arc,
      to.centerX,
      to.centerY
    );
    context.setLineDash([4, 6]);
    context.lineWidth = 4 + utilization * 6;
    context.strokeStyle = withAlpha(segment.color, 0.28 + utilization * 0.4);
    context.stroke();
    context.setLineDash([]);
  }
}

export function drawParticles(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  particles: Particle[],
  params: SimulationParameters
): void {
  for (const particle of particles) {
    const segment = SEGMENTS[particle.segmentIndex];
    const from = layoutById(segment.from, width, height, params);
    const to = layoutById(segment.to, width, height, params);
    const t = particle.t;
    const inv = 1 - t;
    const controlX = (from.centerX + to.centerX) / 2;
    const controlY = (from.centerY + to.centerY) / 2 + segment.arc;

    const x = inv * inv * from.centerX + 2 * inv * t * controlX + t * t * to.centerX;
    const y = inv * inv * from.centerY + 2 * inv * t * controlY + t * t * to.centerY;

    context.beginPath();
    context.fillStyle = withAlpha(segment.color, particle.alpha);
    context.arc(x, y, particle.radius, 0, Math.PI * 2);
    context.fill();
  }
}

export function drawNodes(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  snapshot: SimulationSnapshot,
  timestamp: number,
  focusedNodeId: NodeId | null,
  params: SimulationParameters
): void {
  const pulse = 0.55 + 0.45 * Math.sin(timestamp / 180);
  for (const nodeLayout of LAYOUT) {
    const node = snapshot.nodes[nodeLayout.id];
    const rect = layoutById(nodeLayout.id, width, height, params);
    const colors = colorsForHealth(node.health);
    const isTopBottleneck = snapshot.bottleneck.nodeId === nodeLayout.id;

    context.fillStyle = colors.fill;
    fillRoundedRect(context, rect.x, rect.y, rect.width, rect.height, 12);

    context.lineWidth = isTopBottleneck ? 2.6 + pulse * 2 : 2;
    context.strokeStyle =
      node.health === "bottleneck" ? withAlpha("#dc2626", 0.45 + pulse * 0.4) : colors.border;
    strokeRoundedRect(context, rect.x, rect.y, rect.width, rect.height, 12);
    if (focusedNodeId === nodeLayout.id) {
      context.lineWidth = 3 + pulse * 2;
      context.strokeStyle = withAlpha("#22d3ee", 0.3 + pulse * 0.5);
      strokeRoundedRect(
        context,
        rect.x - 6,
        rect.y - 6,
        rect.width + 12,
        rect.height + 12,
        15
      );
    }

    drawNodeDensity(
      context,
      nodeLayout.id,
      rect,
      Math.round(node.queueUnits),
      colors.dot,
      118
    );

    context.fillStyle = "#dbeafe";
    context.font = "700 13px Segoe UI";
    context.fillText(nodeLayout.label, rect.x + 12, rect.y + 24);

    drawMetricLine(context, rect.x + 12, rect.y + 48, "Queue", `${Math.round(node.queueUnits)}`);
    drawMetricLine(
      context,
      rect.x + 12,
      rect.y + 68,
      "Stuck",
      `${estimateStuckPallets(node.queueUnits, node.utilization)}`
    );
    drawMetricLine(
      context,
      rect.x + 12,
      rect.y + 88,
      "Utilization",
      `${Math.round(node.utilization * 100)}%`
    );

    const indicator = configIndicatorForNode(nodeLayout.id, params);
    if (indicator) {
      drawConfigBadge(context, rect, String(indicator.value), indicator.label);
    }

    context.strokeStyle = "rgba(125, 162, 196, 0.25)";
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(rect.x + 10, rect.y + 102);
    context.lineTo(rect.x + rect.width - 10, rect.y + 102);
    context.stroke();

    const meterY = rect.y + rect.height - 16;
    context.fillStyle = "rgba(148,163,184,0.25)";
    fillRoundedRect(context, rect.x + 10, meterY, rect.width - 20, 7, 4);
    context.fillStyle = colors.border;
    fillRoundedRect(
      context,
      rect.x + 10,
      meterY,
      (rect.width - 20) * Math.min(1, Math.max(0, node.utilization)),
      7,
      4
    );
  }
}

function drawConfigBadge(
  context: CanvasRenderingContext2D,
  rect: { x: number; y: number; width: number; height: number },
  value: string,
  label: string
): void {
  const badgeWidth = Math.max(52, 24 + value.length * 14);
  const badgeHeight = 30;
  const badgeX = rect.x + rect.width - badgeWidth - 9;
  const badgeY = rect.y + 8;

  context.fillStyle = "rgba(6, 44, 76, 0.92)";
  fillRoundedRect(context, badgeX, badgeY, badgeWidth, badgeHeight, 7);
  context.lineWidth = 1.4;
  context.strokeStyle = "rgba(34, 211, 238, 0.8)";
  strokeRoundedRect(context, badgeX, badgeY, badgeWidth, badgeHeight, 7);

  context.fillStyle = "#67e8f9";
  context.font = "700 19px Segoe UI";
  context.fillText(value, badgeX + 10, badgeY + 21);

  context.font = "700 8px Segoe UI";
  context.fillStyle = "#9fb7d9";
  context.textAlign = "right";
  context.fillText(label, badgeX + badgeWidth - 6, badgeY + 11);
  context.textAlign = "left";
}

function drawNodeDensity(
  context: CanvasRenderingContext2D,
  nodeId: NodeId,
  rect: { x: number; y: number; width: number; height: number },
  queueUnits: number,
  color: string,
  topInset: number
): void {
  const maxDots = 90;
  const dotCount = Math.min(maxDots, Math.max(0, Math.round(queueUnits / 3)));
  const availableHeight = Math.max(8, rect.height - topInset - 26);
  for (let i = 0; i < dotCount; i += 1) {
    const seed = (nodeId.length + 13) * (i + 17);
    const xRand = seeded(seed + 19);
    const yRand = seeded(seed + 73);
    const sizeRand = seeded(seed + 101);
    const x = rect.x + 10 + xRand * (rect.width - 20);
    const y = rect.y + topInset + yRand * availableHeight;
    const radius = 1.4 + sizeRand * 2;
    context.beginPath();
    context.fillStyle = withAlpha(color, 0.36 + sizeRand * 0.5);
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  if (queueUnits > maxDots * 3) {
    const overflow = queueUnits - maxDots * 3;
    context.fillStyle = "#e2e8f0";
    context.font = "600 12px Segoe UI";
    context.fillText(`+${Math.round(overflow)}`, rect.x + rect.width - 54, rect.y + rect.height - 24);
  }
}

function drawMetricLine(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  value: string
): void {
  context.fillStyle = "rgba(8, 25, 48, 0.7)";
  fillRoundedRect(context, x - 2, y - 13, 102, 18, 4);

  context.font = "600 11px Segoe UI";
  context.fillStyle = "#8fa9c8";
  context.fillText(`${label}:`, x + 4, y);

  context.font = "700 11px Segoe UI";
  context.fillStyle = "#dbeafe";
  context.fillText(value, x + 62, y);
}

function estimateStuckPallets(queueUnits: number, utilization: number): number {
  if (queueUnits <= 0 || utilization <= 0.72) {
    return 0;
  }
  const pressure = clamp((utilization - 0.72) / 0.28, 0, 1);
  return Math.max(0, Math.round(queueUnits * pressure));
}

export function drawBacklogQueue(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  snapshot: SimulationSnapshot,
  params: SimulationParameters
): void {
  const dock = layoutById("dock", width, height, params);
  const backlogUnits = Math.round(snapshot.nodes.dock.queueUnits);
  const visualCount = Math.min(36, Math.max(0, Math.round(backlogUnits / 4)));

  for (let i = 0; i < visualCount; i += 1) {
    const col = i % 12;
    const row = Math.floor(i / 12);
    const x = dock.x - 14 - col * 8;
    const y = dock.y + dock.height - 14 - row * 8;
    const tone = 0.24 + row * 0.14;
    context.fillStyle = withAlpha("#fb7185", Math.min(0.88, tone));
    fillRoundedRect(context, x, y, 6, 6, 2);
  }

  context.fillStyle = "#fda4af";
  context.font = "600 12px Segoe UI";
  context.fillText(`Outside queue: ${backlogUnits}`, dock.x - 115, dock.y - 10);
}

export function drawLoadingScene(
  context: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  context.fillStyle = "#cbd5e1";
  context.font = "600 16px Segoe UI";
  context.fillText("Loading simulation...", width / 2 - 72, height / 2);
}

export function drawBacklogGraph(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  history: Array<{ minute: number; backlog: number }>
): void {
  if (history.length < 2) {
    return;
  }

  const compact = width < 520;
  const chartWidth = compact
    ? Math.max(160, Math.min(210, width * 0.44))
    : Math.max(220, Math.min(320, width * 0.24));
  const chartHeight = compact ? 50 : 56;
  const chartX = width - chartWidth - 14;
  const chartY = 8;
  const maxBacklog = Math.max(1, ...history.map((item) => item.backlog));
  const firstMinute = history[0].minute;
  const lastMinute = history[history.length - 1].minute;
  const spanMinutes = Math.max(1, lastMinute - firstMinute);

  context.fillStyle = "rgba(2, 12, 34, 0.96)";
  fillRoundedRect(context, chartX, chartY, chartWidth, chartHeight, 10);
  context.strokeStyle = "rgba(56,189,248,0.34)";
  context.lineWidth = 1;
  strokeRoundedRect(context, chartX, chartY, chartWidth, chartHeight, 10);

  context.fillStyle = "#dbeafe";
  context.font = compact ? "700 10px Segoe UI" : "700 11px Segoe UI";
  context.fillText("Backlog Trend", chartX + 10, chartY + 16);

  const plotX = chartX + 10;
  const plotY = chartY + 20;
  const plotWidth = chartWidth - 20;
  const plotHeight = 18;

  context.strokeStyle = "rgba(148,163,184,0.35)";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(plotX, plotY + plotHeight);
  context.lineTo(plotX + plotWidth, plotY + plotHeight);
  context.stroke();

  context.beginPath();
  for (let index = 0; index < history.length; index += 1) {
    const point = history[index];
    const x = plotX + ((point.minute - firstMinute) / spanMinutes) * plotWidth;
    const y = plotY + (1 - point.backlog / maxBacklog) * plotHeight;
    if (index === 0) {
      context.moveTo(x, y);
    } else {
      context.lineTo(x, y);
    }
  }
  context.lineWidth = 2.2;
  context.strokeStyle = "#22d3ee";
  context.stroke();

  const latest = history[history.length - 1].backlog;
  context.font = compact ? "600 9px Segoe UI" : "600 10px Segoe UI";
  context.fillStyle = "#cbd5e1";
  context.fillText(
    `Now: ${Math.round(latest)} units`,
    chartX + 10,
    chartY + chartHeight - 8
  );
  context.textAlign = "right";
  context.fillText(`Peak: ${Math.round(maxBacklog)} units`, chartX + chartWidth - 10, chartY + chartHeight - 8);
  context.textAlign = "left";
}

export function drawGhostNodes(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  snapshot: SimulationSnapshot,
  params: SimulationParameters
): void {
  for (const nodeLayout of LAYOUT) {
    const node = snapshot.nodes[nodeLayout.id];
    const rect = layoutById(nodeLayout.id, width, height, params);
    const inset = 8;
    context.lineWidth = 1.5;
    context.strokeStyle = "rgba(103, 232, 249, 0.45)";
    context.setLineDash([5, 6]);
    strokeRoundedRect(
      context,
      rect.x + inset,
      rect.y + inset,
      rect.width - inset * 2,
      rect.height - inset * 2,
      10
    );
    context.setLineDash([]);
    context.fillStyle = "rgba(103, 232, 249, 0.7)";
    context.font = "11px Segoe UI";
    context.fillText(
      `Baseline Q: ${Math.round(node.queueUnits)}`,
      rect.x + 10,
      rect.y + rect.height - 26
    );
  }
}
