import type { NodeId, SimulationSnapshot } from "../domain/types";
import { NODE_LAYOUTS, SEGMENTS, resolveRect } from "./layout";
import { fillRoundedRect, strokeRoundedRect, withAlpha, seeded } from "./helpers";
import type { Particle } from "./particles";

export function drawBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "#061632");
  gradient.addColorStop(1, "#031022");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "rgba(18, 148, 196, 0.09)";
  ctx.lineWidth = 1;
  for (let x = 0; x < width; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
}

export function drawSegments(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  snapshot: SimulationSnapshot
): void {
  for (const segment of SEGMENTS) {
    const from = resolveRect(segment.from, width, height);
    const to = resolveRect(segment.to, width, height);
    const utilization = snapshot.nodes[segment.rateDriverNode].utilization;

    ctx.beginPath();
    ctx.moveTo(from.centerX, from.centerY);
    ctx.quadraticCurveTo(
      (from.centerX + to.centerX) / 2,
      (from.centerY + to.centerY) / 2 + segment.arc,
      to.centerX,
      to.centerY
    );
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 4 + utilization * 6;
    ctx.strokeStyle = withAlpha(segment.color, 0.28 + utilization * 0.4);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

export function drawParticles(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  particles: Particle[]
): void {
  for (const particle of particles) {
    const segment = SEGMENTS[particle.segmentIndex];
    const from = resolveRect(segment.from, width, height);
    const to = resolveRect(segment.to, width, height);
    const t = particle.t;
    const inv = 1 - t;
    const controlX = (from.centerX + to.centerX) / 2;
    const controlY = (from.centerY + to.centerY) / 2 + segment.arc;

    const x = inv * inv * from.centerX + 2 * inv * t * controlX + t * t * to.centerX;
    const y = inv * inv * from.centerY + 2 * inv * t * controlY + t * t * to.centerY;

    ctx.beginPath();
    ctx.fillStyle = withAlpha(segment.color, particle.alpha);
    ctx.arc(x, y, particle.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function colorsForHealth(health: "stable" | "stressed" | "bottleneck"): {
  fill: string;
  border: string;
  dot: string;
} {
  if (health === "stable") {
    return { fill: "rgba(16,185,129,0.12)", border: "#34d399", dot: "#34d399" };
  }
  if (health === "stressed") {
    return { fill: "rgba(245,158,11,0.13)", border: "#f59e0b", dot: "#f59e0b" };
  }
  return { fill: "rgba(244,63,94,0.12)", border: "#fb7185", dot: "#fb7185" };
}

function drawNodeDensity(
  ctx: CanvasRenderingContext2D,
  nodeId: NodeId,
  rect: { x: number; y: number; width: number; height: number },
  queueUnits: number,
  color: string
): void {
  const maxDots = 90;
  const dotCount = Math.min(maxDots, Math.max(0, Math.round(queueUnits / 3)));
  for (let i = 0; i < dotCount; i += 1) {
    const s = (nodeId.length + 13) * (i + 17);
    const xRand = seeded(s + 19);
    const yRand = seeded(s + 73);
    const sizeRand = seeded(s + 101);
    const x = rect.x + 10 + xRand * (rect.width - 20);
    const y = rect.y + 68 + yRand * Math.max(12, rect.height - 92);
    const radius = 1.4 + sizeRand * 2;
    ctx.beginPath();
    ctx.fillStyle = withAlpha(color, 0.36 + sizeRand * 0.5);
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  if (queueUnits > maxDots * 3) {
    const overflow = queueUnits - maxDots * 3;
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "600 12px 'Inter', 'Segoe UI', sans-serif";
    ctx.fillText(`+${Math.round(overflow)}`, rect.x + rect.width - 54, rect.y + rect.height - 24);
  }
}

export function drawNodes(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  snapshot: SimulationSnapshot,
  timestamp: number,
  focusedNodeId: NodeId | null
): void {
  const pulse = 0.55 + 0.45 * Math.sin(timestamp / 180);
  for (const nodeLayout of NODE_LAYOUTS) {
    const node = snapshot.nodes[nodeLayout.id];
    const rect = resolveRect(nodeLayout.id, width, height);
    const colors = colorsForHealth(node.health);
    const isTopBottleneck = snapshot.bottleneck.nodeId === nodeLayout.id;

    ctx.fillStyle = colors.fill;
    fillRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, 12);

    ctx.lineWidth = isTopBottleneck ? 2.6 + pulse * 2 : 2;
    ctx.strokeStyle =
      node.health === "bottleneck" ? withAlpha("#dc2626", 0.45 + pulse * 0.4) : colors.border;
    strokeRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, 12);

    if (focusedNodeId === nodeLayout.id) {
      ctx.lineWidth = 3 + pulse * 2;
      ctx.strokeStyle = withAlpha("#22d3ee", 0.3 + pulse * 0.5);
      strokeRoundedRect(ctx, rect.x - 6, rect.y - 6, rect.width + 12, rect.height + 12, 15);
    }

    drawNodeDensity(ctx, nodeLayout.id, rect, Math.round(node.queueUnits), colors.dot);

    ctx.fillStyle = "#dbeafe";
    ctx.font = "600 13px 'Inter', 'Segoe UI', sans-serif";
    ctx.fillText(nodeLayout.label, rect.x + 10, rect.y + 20);

    ctx.font = "12px 'Inter', 'Segoe UI', sans-serif";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText(`Queue: ${Math.round(node.queueUnits)}`, rect.x + 10, rect.y + 40);
    ctx.fillText(`Utilization: ${Math.round(node.utilization * 100)}%`, rect.x + 10, rect.y + 57);

    const meterY = rect.y + rect.height - 16;
    ctx.fillStyle = "rgba(148,163,184,0.25)";
    fillRoundedRect(ctx, rect.x + 10, meterY, rect.width - 20, 7, 4);
    ctx.fillStyle = colors.border;
    fillRoundedRect(ctx, rect.x + 10, meterY, (rect.width - 20) * Math.min(1, Math.max(0, node.utilization)), 7, 4);
  }
}

export function drawBacklogQueue(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  snapshot: SimulationSnapshot
): void {
  const dock = resolveRect("dock", width, height);
  const backlogUnits = Math.round(snapshot.nodes.dock.queueUnits);
  const visualCount = Math.min(36, Math.max(0, Math.round(backlogUnits / 4)));

  for (let i = 0; i < visualCount; i += 1) {
    const col = i % 12;
    const row = Math.floor(i / 12);
    const x = dock.x - 14 - col * 8;
    const y = dock.y + dock.height - 14 - row * 8;
    const tone = 0.24 + row * 0.14;
    ctx.fillStyle = withAlpha("#fb7185", Math.min(0.88, tone));
    fillRoundedRect(ctx, x, y, 6, 6, 2);
  }

  ctx.fillStyle = "#fda4af";
  ctx.font = "600 12px 'Inter', 'Segoe UI', sans-serif";
  ctx.fillText(`Outside queue: ${backlogUnits}`, dock.x - 115, dock.y - 10);
}

export function drawLoadingScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "600 16px 'Inter', 'Segoe UI', sans-serif";
  ctx.fillText("Loading simulation...", width / 2 - 72, height / 2);
}

export function drawBacklogGraph(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  history: Array<{ minute: number; backlog: number }>
): void {
  if (history.length < 2) return;

  const chartWidth = 270;
  const chartHeight = 120;
  const chartX = width - chartWidth - 14;
  const chartY = 14;
  const maxBacklog = Math.max(1, ...history.map((item) => item.backlog));
  const firstMinute = history[0].minute;
  const lastMinute = history[history.length - 1].minute;
  const spanMinutes = Math.max(1, lastMinute - firstMinute);

  ctx.fillStyle = "rgba(2, 12, 34, 0.88)";
  fillRoundedRect(ctx, chartX, chartY, chartWidth, chartHeight, 10);
  ctx.strokeStyle = "rgba(56,189,248,0.25)";
  ctx.lineWidth = 1;
  strokeRoundedRect(ctx, chartX, chartY, chartWidth, chartHeight, 10);

  ctx.fillStyle = "#dbeafe";
  ctx.font = "600 12px 'Inter', 'Segoe UI', sans-serif";
  ctx.fillText("Backlog Trend", chartX + 10, chartY + 18);

  const plotX = chartX + 10;
  const plotY = chartY + 28;
  const plotWidth = chartWidth - 20;
  const plotHeight = chartHeight - 40;

  ctx.strokeStyle = "rgba(148,163,184,0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(plotX, plotY + plotHeight);
  ctx.lineTo(plotX + plotWidth, plotY + plotHeight);
  ctx.stroke();

  ctx.beginPath();
  for (let index = 0; index < history.length; index += 1) {
    const point = history[index];
    const x = plotX + ((point.minute - firstMinute) / spanMinutes) * plotWidth;
    const y = plotY + (1 - point.backlog / maxBacklog) * plotHeight;
    if (index === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#22d3ee";
  ctx.stroke();

  const latest = history[history.length - 1].backlog;
  ctx.font = "11px 'Inter', 'Segoe UI', sans-serif";
  ctx.fillStyle = "#cbd5e1";
  ctx.fillText(`Now: ${Math.round(latest)} units`, chartX + 10, chartY + chartHeight - 8);
  ctx.fillText(`Peak: ${Math.round(maxBacklog)} units`, chartX + 130, chartY + chartHeight - 8);
}

export function drawGhostNodes(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  snapshot: SimulationSnapshot
): void {
  for (const nodeLayout of NODE_LAYOUTS) {
    const node = snapshot.nodes[nodeLayout.id];
    const rect = resolveRect(nodeLayout.id, width, height);
    const inset = 8;
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(103, 232, 249, 0.45)";
    ctx.setLineDash([5, 6]);
    strokeRoundedRect(ctx, rect.x + inset, rect.y + inset, rect.width - inset * 2, rect.height - inset * 2, 10);
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(103, 232, 249, 0.7)";
    ctx.font = "11px 'Inter', 'Segoe UI', sans-serif";
    ctx.fillText(`Baseline Q: ${Math.round(node.queueUnits)}`, rect.x + 10, rect.y + rect.height - 26);
  }
}
