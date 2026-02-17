import { ComparisonPanel } from "./components/ComparisonPanel";
import { ControlPanel } from "./components/ControlPanel";
import { FlowScene } from "./components/FlowScene";
import { KpiPanel } from "./components/KpiPanel";
import { ScenarioPanel } from "./components/ScenarioPanel";
import { useSimulationController } from "./hooks/useSimulationController";

function App() {
  const sim = useSimulationController();

  return (
    <main className="dashboard-shell">
      <aside className="left-rail">
        <ControlPanel
          params={sim.params}
          isPlaying={sim.isPlaying}
          speedMultiplier={sim.speedMultiplier}
          onPlayToggle={() => sim.setPlaying(!sim.isPlaying)}
          onReset={() => void sim.reset()}
          onStep={() => void sim.step()}
          onSetSpeed={sim.setSpeedMultiplier}
          onParamChange={(key, value) => void sim.setParam(key, value)}
        />
        <ScenarioPanel
          scenarioName={sim.scenarioLibrary.scenarioName}
          onScenarioNameChange={sim.scenarioLibrary.setScenarioName}
          scenarios={sim.scenarioLibrary.scenarios}
          onSaveScenario={sim.handleSaveScenario}
          onLoadScenario={(nextParams) => void sim.replaceParams(nextParams)}
          onDuplicateScenario={sim.scenarioLibrary.duplicateScenario}
          onDeleteScenario={sim.scenarioLibrary.deleteScenario}
        />
      </aside>

      <section className="workspace">
        <header className="workspace-header">
          <div>
            <h1>FDNV / Warehouse Receiving</h1>
            <p>Flexibility Density Node Visualizer</p>
          </div>
          <div className="workspace-actions">
            <button className="save-button" onClick={sim.handleSaveScenario}>
              Save Scenario
            </button>
            <div className="live-pill">
              <span className="live-dot" />
              Live Simulation
            </div>
          </div>
        </header>

        <div className="sim-time">
          Sim Time: {sim.simulatedHours.toFixed(2)} h
        </div>

        {sim.error && <div className="error-banner">{sim.error}</div>}

        <KpiPanel
          snapshot={sim.snapshot}
          fps={sim.fps}
          onShowBottleneck={sim.handleShowBottleneck}
          dockToStockCurrentHours={sim.dockToStockCurrentHours}
          dockToStockWorstHours={sim.dockToStockWorstHours}
        />

        <ComparisonPanel
          scenarios={sim.scenarioLibrary.scenarios}
          selectedScenarioId={sim.comparisonScenarioId}
          onSelectScenarioId={sim.setComparisonScenarioId}
          comparison={sim.comparison}
          showGhostOverlay={sim.showGhostOverlay}
          onToggleGhostOverlay={sim.setShowGhostOverlay}
          onExportCsv={sim.handleExportComparisonCsv}
        />

        <FlowScene
          snapshot={sim.snapshot}
          speedMultiplier={sim.speedMultiplier}
          focusNodeId={sim.focusNodeId}
          focusRequestId={sim.focusRequestId}
          ghostSnapshot={sim.comparison?.baseline ?? null}
          showGhostOverlay={sim.showGhostOverlay}
        />
      </section>
    </main>
  );
}

export default App;
