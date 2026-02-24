import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type PointerEvent as ReactPointerEvent
} from "react";
import type { NodeId } from "../domain/types";
import { useFps } from "./useFps";
import { useScenarioLibrary } from "./useScenarioLibrary";
import { createScenarioComparison } from "../simulation/analysis";
import { estimateDockToStockHours } from "../simulation/kpis";
import { useSimulatorStore } from "../state/useSimulatorStore";
import { round, nullable } from "../utils/format";
import { downloadCsv } from "../utils/csv";

const DEFAULT_LEFT_RAIL_WIDTH = 320;
const MIN_LEFT_RAIL_WIDTH = 280;
const MAX_LEFT_RAIL_WIDTH = 540;

export function useSimulationController() {
  const [leftRailWidth, setLeftRailWidth] = useState(DEFAULT_LEFT_RAIL_WIDTH);
  const [focusNodeId, setFocusNodeId] = useState<NodeId | null>(null);
  const [focusRequestId, setFocusRequestId] = useState(0);
  const [comparisonScenarioId, setComparisonScenarioId] = useState("");
  const [showGhostOverlay, setShowGhostOverlay] = useState(false);
  const [dockToStockWorstHours, setDockToStockWorstHours] = useState<
    number | null | undefined
  >(undefined);
  const fps = useFps();

  const {
    params,
    snapshot,
    isReady,
    isPlaying,
    speedMultiplier,
    error,
    init,
    setPlaying,
    setSpeedMultiplier,
    step,
    reset,
    setParam,
    replaceParams
  } = useSimulatorStore();

  const scenarioLibrary = useScenarioLibrary();

  useEffect(() => {
    void init();
  }, [init]);

  useEffect(() => {
    if (!isReady || !isPlaying) {
      return;
    }
    const handle = window.setInterval(() => {
      void step();
    }, 250);
    return () => window.clearInterval(handle);
  }, [isReady, isPlaying, speedMultiplier, step]);

  const simulatedMinutes = snapshot?.simulatedMinutes ?? 0;
  const simulatedHours = simulatedMinutes / 60;
  const dockToStockCurrentHours =
    snapshot === null ? null : estimateDockToStockHours(snapshot, params);

  const selectedComparisonScenario = scenarioLibrary.scenarios.find(
    (scenario) => scenario.id === comparisonScenarioId
  );

  const comparison = useMemo(() => {
    if (!selectedComparisonScenario) {
      return null;
    }
    return createScenarioComparison(params, selectedComparisonScenario.params);
  }, [params, selectedComparisonScenario]);

  const handleSaveScenario = () => {
    scenarioLibrary.saveScenario(params);
  };

  const clampLeftRailWidth = useCallback((value: number): number => {
    const windowBound = Math.floor(window.innerWidth * 0.62);
    const maxWidth = Math.max(MIN_LEFT_RAIL_WIDTH, Math.min(MAX_LEFT_RAIL_WIDTH, windowBound));
    return Math.max(MIN_LEFT_RAIL_WIDTH, Math.min(maxWidth, value));
  }, []);

  const handleResizePointerDown = (
    event: ReactPointerEvent<HTMLButtonElement>
  ): void => {
    if (window.matchMedia("(max-width: 1024px)").matches) {
      return;
    }
    const pointerId = event.pointerId;
    const handle = event.currentTarget;
    const startX = event.clientX;
    const startWidth = leftRailWidth;
    event.preventDefault();
    handle.setPointerCapture(pointerId);

    const previousCursor = document.body.style.cursor;
    const previousUserSelect = document.body.style.userSelect;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    const onPointerMove = (moveEvent: PointerEvent) => {
      const delta = moveEvent.clientX - startX;
      setLeftRailWidth(clampLeftRailWidth(startWidth + delta));
    };

    const stop = () => {
      document.body.style.cursor = previousCursor;
      document.body.style.userSelect = previousUserSelect;
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      if (handle.hasPointerCapture(pointerId)) {
        handle.releasePointerCapture(pointerId);
      }
    };

    const onPointerUp = () => {
      stop();
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
  };

  const handleShowBottleneck = () => {
    if (!snapshot) {
      return;
    }
    setFocusNodeId(snapshot.bottleneck.nodeId);
    setFocusRequestId((value) => value + 1);
  };

  useEffect(() => {
    if (!snapshot) {
      return;
    }
    const current = estimateDockToStockHours(snapshot, params);
    if (snapshot.simulatedMinutes === 0) {
      setDockToStockWorstHours(current);
      return;
    }
    setDockToStockWorstHours((previous) => {
      const baseline = previous === undefined ? current : previous;
      if (baseline === null || current === null) {
        return null;
      }
      return Math.max(baseline, current);
    });
  }, [snapshot, params]);

  useEffect(() => {
    const handleResize = () => {
      setLeftRailWidth((current) => clampLeftRailWidth(current));
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [clampLeftRailWidth]);

  const handleExportComparisonCsv = () => {
    if (!comparison || !selectedComparisonScenario) {
      return;
    }
    const rows = [
      ["metric", "current", "baseline", "delta"],
      [
        "actual_throughput_per_hour",
        round(comparison.current.metrics.actualThroughputPerHour, 2),
        round(comparison.baseline.metrics.actualThroughputPerHour, 2),
        round(comparison.delta.throughputPerHour, 2)
      ],
      [
        "backlog_units",
        round(comparison.current.metrics.backlogUnits, 2),
        round(comparison.baseline.metrics.backlogUnits, 2),
        round(comparison.delta.backlogUnits, 2)
      ],
      [
        "peak_queue_units",
        round(comparison.current.metrics.peakQueueUnits, 2),
        round(comparison.baseline.metrics.peakQueueUnits, 2),
        round(comparison.delta.peakQueueUnits, 2)
      ],
      [
        "time_to_clear_hours",
        nullable(comparison.current.metrics.timeToClearBacklogHours),
        nullable(comparison.baseline.metrics.timeToClearBacklogHours),
        nullable(comparison.delta.timeToClearHours)
      ],
      [
        "verdict",
        comparison.current.metrics.verdict,
        comparison.baseline.metrics.verdict,
        ""
      ]
    ];

    downloadCsv(
      rows,
      `comparison-${selectedComparisonScenario.name.replace(/\s+/g, "-").toLowerCase()}.csv`
    );
  };

  return {
    params,
    snapshot,
    isPlaying,
    speedMultiplier,
    error,
    fps,
    simulatedHours,
    leftRailWidth,
    focusNodeId,
    focusRequestId,
    comparisonScenarioId,
    showGhostOverlay,
    comparison,
    dockToStockCurrentHours,
    dockToStockWorstHours:
      dockToStockWorstHours === undefined
        ? dockToStockCurrentHours
        : dockToStockWorstHours,
    scenarioLibrary,
    setPlaying,
    setSpeedMultiplier,
    step,
    reset,
    setParam,
    replaceParams,
    setComparisonScenarioId,
    setShowGhostOverlay,
    handleSaveScenario,
    handleResizePointerDown,
    handleShowBottleneck,
    handleExportComparisonCsv
  };
}
