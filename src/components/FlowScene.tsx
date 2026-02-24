import { useEffect, useRef, useState } from "react";
import type {
  NodeId,
  SimulationParameters,
  SimulationSnapshot
} from "../domain/types";

type Props = {
  snapshot: SimulationSnapshot | null;
  speedMultiplier: number;
  focusNodeId: NodeId | null;
  focusRequestId: number;
  ghostSnapshot: SimulationSnapshot | null;
  showGhostOverlay: boolean;
  params: SimulationParameters;
};

type NodeLayout = {
  id: NodeId;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

type Segment = {
  from: NodeId;
  to: NodeId;
  color: string;
  rateDriverNode: NodeId;
  arc: number;
};

type Particle = {
  segmentIndex: number;
  t: number;
  speed: number;
  radius: number;
  alpha: number;
};

const LAYOUT: NodeLayout[] = [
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

const SEGMENTS: Segment[] = [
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

const MIN_WIDTH = 260;
const MIN_HEIGHT = 260;
const MAX_HEIGHT = 340;
const MAX_HISTORY_POINTS = 480;

export function FlowScene({
  snapshot,
  speedMultiplier,
  focusNodeId,
  focusRequestId,
  ghostSnapshot,
  showGhostOverlay,
  params
}: Props) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const snapshotRef = useRef<SimulationSnapshot | null>(snapshot);
  const speedRef = useRef(speedMultiplier);
  const particlesRef = useRef<Particle[]>([]);
  const spawnAccumulatorRef = useRef<number[]>(SEGMENTS.map(() => 0));
  const focusSignalRef = useRef<{ nodeId: NodeId; requestId: number } | null>(null);
  const backlogHistoryRef = useRef<Array<{ minute: number; backlog: number }>>([]);
  const lastHistoryMinuteRef = useRef<number>(-1);
  const ghostSnapshotRef = useRef<SimulationSnapshot | null>(ghostSnapshot);
  const paramsRef = useRef<SimulationParameters>(params);
  const [showBacklogGraph, setShowBacklogGraph] = useState(true);
  const showBacklogGraphRef = useRef(showBacklogGraph);
  const showGhostOverlayRef = useRef(showGhostOverlay);

  useEffect(() => {
    snapshotRef.current = snapshot;
  }, [snapshot]);

  useEffect(() => {
    speedRef.current = speedMultiplier;
  }, [speedMultiplier]);

  useEffect(() => {
    ghostSnapshotRef.current = ghostSnapshot;
  }, [ghostSnapshot]);

  useEffect(() => {
    paramsRef.current = params;
  }, [params]);

  useEffect(() => {
    showGhostOverlayRef.current = showGhostOverlay;
  }, [showGhostOverlay]);

  useEffect(() => {
    showBacklogGraphRef.current = showBacklogGraph;
  }, [showBacklogGraph]);

  useEffect(() => {
    if (focusNodeId) {
      focusSignalRef.current = { nodeId: focusNodeId, requestId: focusRequestId };
    }
  }, [focusNodeId, focusRequestId]);

  useEffect(() => {
    if (!snapshot) {
      return;
    }
    if (snapshot.simulatedMinutes === lastHistoryMinuteRef.current) {
      return;
    }
    lastHistoryMinuteRef.current = snapshot.simulatedMinutes;
    backlogHistoryRef.current.push({
      minute: snapshot.simulatedMinutes,
      backlog: snapshot.metrics.backlogUnits
    });
    if (backlogHistoryRef.current.length > MAX_HISTORY_POINTS) {
      backlogHistoryRef.current.splice(
        0,
        backlogHistoryRef.current.length - MAX_HISTORY_POINTS
      );
    }
  }, [snapshot]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const card = cardRef.current;
    if (!canvas || !card) {
      return;
    }

    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }

    let width = MIN_WIDTH;
    let height = MIN_HEIGHT;
    let animationFrameId = 0;
    let lastTimestamp = performance.now();
    let lastHandledFocusRequest = -1;
    const camera = {
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      targetScale: 1,
      targetOffsetX: 0,
      targetOffsetY: 0,
      holdUntilMs: 0
    };
    let focusedNodeId: NodeId | null = null;
    let focusedNodeUntilMs = 0;

    const resizeCanvas = () => {
      const bounds = card.getBoundingClientRect();
      width = Math.max(MIN_WIDTH, Math.round(bounds.width - 24));
      const viewportBound = Math.round(window.innerHeight * 0.42);
      height = clamp(Math.round(Math.min(width * 0.5, viewportBound)), MIN_HEIGHT, MAX_HEIGHT);
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();
    const resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(card);

    const loop = (timestamp: number) => {
      const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
      lastTimestamp = timestamp;
      const sim = snapshotRef.current;
      const focusSignal = focusSignalRef.current;

      if (focusSignal && focusSignal.requestId !== lastHandledFocusRequest) {
        lastHandledFocusRequest = focusSignal.requestId;
        const targetRect = layoutById(
          focusSignal.nodeId,
          width,
          height,
          paramsRef.current
        );
        camera.targetScale = 1.28;
        camera.targetOffsetX = width / 2 - targetRect.centerX * camera.targetScale;
        camera.targetOffsetY = height / 2 - targetRect.centerY * camera.targetScale;
        clampCamera(width, height, camera);
        camera.holdUntilMs = timestamp + 2600;
        focusedNodeId = focusSignal.nodeId;
        focusedNodeUntilMs = timestamp + 3000;
      }

      if (timestamp > camera.holdUntilMs) {
        camera.targetScale = 1;
        camera.targetOffsetX = 0;
        camera.targetOffsetY = 0;
      }

      camera.scale += (camera.targetScale - camera.scale) * 0.1;
      camera.offsetX += (camera.targetOffsetX - camera.offsetX) * 0.13;
      camera.offsetY += (camera.targetOffsetY - camera.offsetY) * 0.13;
      clampCamera(width, height, camera);

      drawBackground(context, width, height);

      if (sim) {
        context.save();
        context.translate(camera.offsetX, camera.offsetY);
        context.scale(camera.scale, camera.scale);
        if (showGhostOverlayRef.current && ghostSnapshotRef.current) {
          drawGhostNodes(
            context,
            width,
            height,
            ghostSnapshotRef.current,
            paramsRef.current
          );
        }
        spawnFlowParticles(
          sim,
          dt,
          speedRef.current,
          particlesRef.current,
          spawnAccumulatorRef.current
        );
        updateFlowParticles(dt, speedRef.current, particlesRef.current);
        drawSegments(context, width, height, sim, paramsRef.current);
        drawParticles(context, width, height, particlesRef.current, paramsRef.current);
        drawNodes(
          context,
          width,
          height,
          sim,
          timestamp,
          focusedNodeUntilMs > timestamp ? focusedNodeId : null,
          paramsRef.current
        );
        drawBacklogQueue(context, width, height, sim, paramsRef.current);
        context.restore();
        if (showBacklogGraphRef.current) {
          drawBacklogGraph(context, width, height, backlogHistoryRef.current);
        }
      } else {
        drawLoadingScene(context, width, height);
      }

      animationFrameId = requestAnimationFrame(loop);
    };

    animationFrameId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
    };
  }, []);

  return (
    <div className="flow-scene-card" ref={cardRef}>
      <div className="scene-header">
        <h2>Inbound Pressure Map</h2>
        <div className="scene-toolbar">
          <button
            className="scene-button"
            onClick={() => setShowBacklogGraph((value) => !value)}
          >
            {showBacklogGraph ? "Hide Backlog Graph" : "Show Backlog Graph"}
          </button>
          <div className="scene-legend">
            <span className="legend-item legend-stable">Stable</span>
            <span className="legend-item legend-stressed">Stressed</span>
            <span className="legend-item legend-bottleneck">Bottleneck</span>
          </div>
        </div>
      </div>
      <canvas ref={canvasRef} className="flow-canvas" />
    </div>
  );
}

function drawBackground(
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

function drawSegments(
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

function drawParticles(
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

function drawNodes(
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

    drawMetricLine(
      context,
      rect.x + 12,
      rect.y + 48,
      "Queue",
      `${Math.round(node.queueUnits)}`
    );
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

    const configIndicator = configIndicatorForNode(nodeLayout.id, params);
    if (configIndicator) {
      drawConfigBadge(
        context,
        rect,
        String(configIndicator.value),
        configIndicator.label
      );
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

function configIndicatorForNode(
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

function drawBacklogQueue(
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

function drawLoadingScene(
  context: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  context.fillStyle = "#cbd5e1";
  context.font = "600 16px Segoe UI";
  context.fillText("Loading simulation...", width / 2 - 72, height / 2);
}

function drawBacklogGraph(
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

function drawGhostNodes(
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

function spawnFlowParticles(
  snapshot: SimulationSnapshot,
  dt: number,
  speedMultiplier: number,
  particles: Particle[],
  spawnAccumulator: number[]
): void {
  const speedFactor = Math.max(0.6, Math.min(4, speedMultiplier));
  const maxParticles = 1000;

  for (let segmentIndex = 0; segmentIndex < SEGMENTS.length; segmentIndex += 1) {
    const segment = SEGMENTS[segmentIndex];
    const utilization = snapshot.nodes[segment.rateDriverNode].utilization;
    const spawnPerSecond = 2 + utilization * 20;
    spawnAccumulator[segmentIndex] += spawnPerSecond * dt * speedFactor;

    while (spawnAccumulator[segmentIndex] >= 1 && particles.length < maxParticles) {
      spawnAccumulator[segmentIndex] -= 1;
      particles.push({
        segmentIndex,
        t: 0,
        speed: 0.2 + seeded(particles.length * 7 + segmentIndex * 11) * 0.33,
        radius: 1.8 + seeded(particles.length * 13 + segmentIndex * 17) * 1.8,
        alpha: 0.55 + seeded(particles.length * 19 + segmentIndex * 29) * 0.45
      });
    }
  }
}

function updateFlowParticles(
  dt: number,
  speedMultiplier: number,
  particles: Particle[]
): void {
  const speedFactor = Math.max(0.6, Math.min(4, speedMultiplier));
  for (let index = particles.length - 1; index >= 0; index -= 1) {
    const particle = particles[index];
    particle.t += particle.speed * dt * speedFactor;
    if (particle.t >= 1) {
      particles.splice(index, 1);
    }
  }
}

function layoutById(
  nodeId: NodeId,
  width: number,
  height: number,
  params: SimulationParameters
): { x: number; y: number; width: number; height: number; centerX: number; centerY: number } {
  const layout = LAYOUT.find((item) => item.id === nodeId);
  if (!layout) {
    return {
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      centerX: 0,
      centerY: 0
    };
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

function normalize(value: number, min: number, max: number): number {
  if (max <= min) {
    return 0;
  }
  return clamp((value - min) / (max - min), 0, 1);
}

function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * t;
}

function colorsForHealth(health: "stable" | "stressed" | "bottleneck"): {
  fill: string;
  border: string;
  dot: string;
} {
  if (health === "stable") {
    return {
      fill: "rgba(16,185,129,0.12)",
      border: "#34d399",
      dot: "#34d399"
    };
  }
  if (health === "stressed") {
    return {
      fill: "rgba(245,158,11,0.13)",
      border: "#f59e0b",
      dot: "#f59e0b"
    };
  }
  return {
    fill: "rgba(244,63,94,0.12)",
    border: "#fb7185",
    dot: "#fb7185"
  };
}

function seeded(input: number): number {
  const x = Math.sin(input * 91.17) * 10000;
  return x - Math.floor(x);
}

function withAlpha(color: string, alpha: number): string {
  const safeAlpha = Math.max(0, Math.min(1, alpha));
  if (color.startsWith("#") && (color.length === 7 || color.length === 4)) {
    const expanded =
      color.length === 4
        ? `#${color[1]}${color[1]}${color[2]}${color[2]}${color[3]}${color[3]}`
        : color;
    const red = Number.parseInt(expanded.slice(1, 3), 16);
    const green = Number.parseInt(expanded.slice(3, 5), 16);
    const blue = Number.parseInt(expanded.slice(5, 7), 16);
    return `rgba(${red}, ${green}, ${blue}, ${safeAlpha.toFixed(3)})`;
  }
  return color;
}

function clampCamera(
  width: number,
  height: number,
  camera: {
    scale: number;
    offsetX: number;
    offsetY: number;
    targetScale: number;
    targetOffsetX: number;
    targetOffsetY: number;
  }
): void {
  const maxScale = Math.max(1, camera.scale);
  const targetMaxScale = Math.max(1, camera.targetScale);
  const maxOffsetX = 0;
  const maxOffsetY = 0;
  const minOffsetX = width - width * maxScale;
  const minOffsetY = height - height * maxScale;
  const minTargetOffsetX = width - width * targetMaxScale;
  const minTargetOffsetY = height - height * targetMaxScale;

  camera.offsetX = clamp(camera.offsetX, minOffsetX, maxOffsetX);
  camera.offsetY = clamp(camera.offsetY, minOffsetY, maxOffsetY);
  camera.targetOffsetX = clamp(camera.targetOffsetX, minTargetOffsetX, maxOffsetX);
  camera.targetOffsetY = clamp(camera.targetOffsetY, minTargetOffsetY, maxOffsetY);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function fillRoundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  const r = Math.max(0, Math.min(radius, Math.min(width, height) / 2));
  context.beginPath();
  context.moveTo(x + r, y);
  context.lineTo(x + width - r, y);
  context.quadraticCurveTo(x + width, y, x + width, y + r);
  context.lineTo(x + width, y + height - r);
  context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  context.lineTo(x + r, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - r);
  context.lineTo(x, y + r);
  context.quadraticCurveTo(x, y, x + r, y);
  context.closePath();
  context.fill();
}

function strokeRoundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  const r = Math.max(0, Math.min(radius, Math.min(width, height) / 2));
  context.beginPath();
  context.moveTo(x + r, y);
  context.lineTo(x + width - r, y);
  context.quadraticCurveTo(x + width, y, x + width, y + r);
  context.lineTo(x + width, y + height - r);
  context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  context.lineTo(x + r, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - r);
  context.lineTo(x, y + r);
  context.quadraticCurveTo(x, y, x + r, y);
  context.closePath();
  context.stroke();
}
