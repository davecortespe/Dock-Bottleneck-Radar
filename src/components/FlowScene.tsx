import { useEffect, useRef, useState } from "react";
import type { NodeId, SimulationParameters, SimulationSnapshot } from "../domain/types";
import { clamp } from "../canvas/geometry";
import { type Camera, clampCamera } from "../canvas/geometry";
import { layoutById, SEGMENTS } from "../canvas/layout";
import { spawnFlowParticles, updateFlowParticles, type Particle } from "../canvas/particles";
import {
  drawBackground,
  drawSegments,
  drawParticles,
  drawNodes,
  drawBacklogQueue,
  drawLoadingScene,
  drawBacklogGraph,
  drawGhostNodes
} from "../canvas/draw";

type Props = {
  snapshot: SimulationSnapshot | null;
  speedMultiplier: number;
  focusNodeId: NodeId | null;
  focusRequestId: number;
  ghostSnapshot: SimulationSnapshot | null;
  showGhostOverlay: boolean;
  params: SimulationParameters;
};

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

  useEffect(() => { snapshotRef.current = snapshot; }, [snapshot]);
  useEffect(() => { speedRef.current = speedMultiplier; }, [speedMultiplier]);
  useEffect(() => { ghostSnapshotRef.current = ghostSnapshot; }, [ghostSnapshot]);
  useEffect(() => { paramsRef.current = params; }, [params]);
  useEffect(() => { showGhostOverlayRef.current = showGhostOverlay; }, [showGhostOverlay]);
  useEffect(() => { showBacklogGraphRef.current = showBacklogGraph; }, [showBacklogGraph]);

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
    const camera: Camera = {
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
        const targetRect = layoutById(focusSignal.nodeId, width, height, paramsRef.current);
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
          drawGhostNodes(context, width, height, ghostSnapshotRef.current, paramsRef.current);
        }
        spawnFlowParticles(sim, dt, speedRef.current, particlesRef.current, spawnAccumulatorRef.current);
        updateFlowParticles(dt, speedRef.current, particlesRef.current);
        drawSegments(context, width, height, sim, paramsRef.current);
        drawParticles(context, width, height, particlesRef.current, paramsRef.current);
        drawNodes(
          context, width, height, sim, timestamp,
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
