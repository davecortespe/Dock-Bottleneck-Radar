import { useEffect, useMemo, useState } from "react";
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

function App() {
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
    deleteScenario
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
    <main className="dashboard-shell">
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
        />
      </aside>

      <section className="workspace">
        <header className="workspace-header">
          <div>
            <h1>FDNV / Warehouse Receiving</h1>
            <p>Flexibility Density Node Visualizer</p>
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

        <div className="sim-time">Sim Time: {simulatedHours.toFixed(2)} h</div>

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
