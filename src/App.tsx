import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent
} from "react";
import { ComparisonPanel } from "./components/ComparisonPanel";
import { ControlPanel } from "./components/ControlPanel";
import { FlowScene } from "./components/FlowScene";
import { KpiPanel } from "./components/KpiPanel";
import { ScenarioPanel } from "./components/ScenarioPanel";
import type { NodeId } from "./domain/types";
import { useFps } from "./hooks/useFps";
import { useScenarioLibrary } from "./hooks/useScenarioLibrary";
import { createScenarioComparison } from "./simulation/analysis";
import { estimateDockToStockHours } from "./simulation/kpis";
import { useSimulatorStore } from "./state/useSimulatorStore";

const DEFAULT_LEFT_RAIL_WIDTH = 320;
const MIN_LEFT_RAIL_WIDTH = 280;
const MAX_LEFT_RAIL_WIDTH = 540;

function App() {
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
  const {
    scenarios,
    scenarioName,
    setScenarioName,
    saveScenario,
    duplicateScenario,
    deleteScenario,
    exportScenarios,
    importScenariosFromFile
  } = useScenarioLibrary();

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

  const selectedComparisonScenario = scenarios.find(
    (scenario) => scenario.id === comparisonScenarioId
  );

  const comparison = useMemo(() => {
    if (!selectedComparisonScenario) {
      return null;
    }
    return createScenarioComparison(params, selectedComparisonScenario.params);
  }, [params, selectedComparisonScenario]);

  const handleSaveScenario = () => {
    saveScenario(params);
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

  const dashboardStyle: CSSProperties = {
    "--left-rail-width": `${leftRailWidth}px`
  } as CSSProperties;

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

    const csv = rows.map((row) => row.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `comparison-${selectedComparisonScenario.name.replace(/\s+/g, "-").toLowerCase()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <main className="dashboard-shell" style={dashboardStyle}>
      <aside className="left-rail">
        <ControlPanel
          params={params}
          isPlaying={isPlaying}
          speedMultiplier={speedMultiplier}
          onPlayToggle={() => setPlaying(!isPlaying)}
          onReset={() => void reset()}
          onStep={() => void step()}
          onSetSpeed={setSpeedMultiplier}
          onParamChange={(key, value) => void setParam(key, value)}
        />
        <ScenarioPanel
          scenarioName={scenarioName}
          onScenarioNameChange={setScenarioName}
          scenarios={scenarios}
          onSaveScenario={handleSaveScenario}
          onLoadScenario={(nextParams) => void replaceParams(nextParams)}
          onDuplicateScenario={duplicateScenario}
          onDeleteScenario={deleteScenario}
          onExportScenarios={exportScenarios}
          onImportScenarios={importScenariosFromFile}
        />
      </aside>
      <button
        type="button"
        className="rail-resize-handle"
        onPointerDown={handleResizePointerDown}
        aria-label="Resize configuration panel"
        title="Drag to resize configuration panel"
      />

      <section className="workspace">
        <header className="workspace-header">
          <div className="workspace-brand">
            <p className="workspace-eyebrow">LeanStorming's Inbound Operations Cockpit</p>
            <h1>Dock Bottleneck Radar</h1>
            <p>Designed for receiving flow stress testing and what-if planning.</p>
          </div>
          <div className="workspace-actions">
            <button className="save-button" onClick={handleSaveScenario}>
              Save Scenario
            </button>
            <div className="live-pill">
              <span className="live-dot" />
              Live Simulation
            </div>
          </div>
        </header>

        <div className="workspace-meta">
          <div className="sim-time">Sim Time: {simulatedHours.toFixed(2)} h</div>
          <div className="meta-pill">Speed x{speedMultiplier}</div>
          <div className="meta-pill">Scenarios {scenarios.length}</div>
        </div>

        {error && <div className="error-banner">{error}</div>}

        <KpiPanel
          snapshot={snapshot}
          fps={fps}
          onShowBottleneck={handleShowBottleneck}
          dockToStockCurrentHours={dockToStockCurrentHours}
          dockToStockWorstHours={
            dockToStockWorstHours === undefined
              ? dockToStockCurrentHours
              : dockToStockWorstHours
          }
        />

        <ComparisonPanel
          scenarios={scenarios}
          selectedScenarioId={comparisonScenarioId}
          onSelectScenarioId={setComparisonScenarioId}
          comparison={comparison}
          showGhostOverlay={showGhostOverlay}
          onToggleGhostOverlay={setShowGhostOverlay}
          onExportCsv={handleExportComparisonCsv}
        />

        <FlowScene
          snapshot={snapshot}
          speedMultiplier={speedMultiplier}
          focusNodeId={focusNodeId}
          focusRequestId={focusRequestId}
          ghostSnapshot={comparison?.baseline ?? null}
          showGhostOverlay={showGhostOverlay}
          params={params}
        />
      </section>
    </main>
  );
}

export default App;

function round(value: number, precision: number): string {
  return value.toFixed(precision);
}

function nullable(value: number | null): string {
  if (value === null || !Number.isFinite(value)) {
    return "";
  }
  return value.toFixed(2);
}
