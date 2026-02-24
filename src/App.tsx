import type { CSSProperties } from "react";
import { ComparisonPanel } from "./components/ComparisonPanel";
import { ControlPanel } from "./components/ControlPanel";
import { FlowScene } from "./components/FlowScene";
import { KpiPanel } from "./components/KpiPanel";
import { ScenarioPanel } from "./components/ScenarioPanel";
import { useSimulationController } from "./hooks/useSimulationController";

function App() {
  const {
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
    dockToStockWorstHours,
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
  } = useSimulationController();

  const dashboardStyle: CSSProperties = {
    "--left-rail-width": `${leftRailWidth}px`
  } as CSSProperties;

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
          scenarioName={scenarioLibrary.scenarioName}
          onScenarioNameChange={scenarioLibrary.setScenarioName}
          scenarios={scenarioLibrary.scenarios}
          onSaveScenario={handleSaveScenario}
          onLoadScenario={(nextParams) => void replaceParams(nextParams)}
          onDuplicateScenario={scenarioLibrary.duplicateScenario}
          onDeleteScenario={scenarioLibrary.deleteScenario}
          onExportScenarios={scenarioLibrary.exportScenarios}
          onImportScenarios={scenarioLibrary.importScenariosFromFile}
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
          <div className="meta-pill">Scenarios {scenarioLibrary.scenarios.length}</div>
        </div>

        {error && <div className="error-banner">{error}</div>}

        <KpiPanel
          snapshot={snapshot}
          fps={fps}
          onShowBottleneck={handleShowBottleneck}
          dockToStockCurrentHours={dockToStockCurrentHours}
          dockToStockWorstHours={dockToStockWorstHours}
        />

        <ComparisonPanel
          scenarios={scenarioLibrary.scenarios}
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
