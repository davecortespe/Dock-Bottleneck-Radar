import { useCallback, useEffect, useMemo, useState } from "react";
import type { NodeId } from "../domain/types";
import { createScenarioComparison } from "../simulation/analysis";
import { estimateDockToStockHours } from "../simulation/kpis";
import { exportComparisonCsv } from "../utils/csv";
import { useFps } from "./useFps";
import { useScenarioLibrary } from "./useScenarioLibrary";
import { useSimulatorStore } from "../state/useSimulatorStore";

export function useSimulationController() {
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
    if (!isReady || !isPlaying) return;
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
    (s) => s.id === comparisonScenarioId
  );

  const comparison = useMemo(() => {
    if (!selectedComparisonScenario) return null;
    return createScenarioComparison(params, selectedComparisonScenario.params);
  }, [params, selectedComparisonScenario]);

  const handleSaveScenario = useCallback(() => {
    scenarioLibrary.saveScenario(params);
  }, [scenarioLibrary, params]);

  const handleShowBottleneck = useCallback(() => {
    if (!snapshot) return;
    setFocusNodeId(snapshot.bottleneck.nodeId);
    setFocusRequestId((v) => v + 1);
  }, [snapshot]);

  useEffect(() => {
    if (!snapshot) return;
    const current = estimateDockToStockHours(snapshot, params);
    if (snapshot.simulatedMinutes === 0) {
      setDockToStockWorstHours(current);
      return;
    }
    setDockToStockWorstHours((previous) => {
      const baseline = previous === undefined ? current : previous;
      if (baseline === null || current === null) return null;
      return Math.max(baseline, current);
    });
  }, [snapshot, params]);

  const handleExportComparisonCsv = useCallback(() => {
    if (!comparison || !selectedComparisonScenario) return;
    exportComparisonCsv(comparison, selectedComparisonScenario.name);
  }, [comparison, selectedComparisonScenario]);

  return {
    params,
    snapshot,
    error,
    isPlaying,
    speedMultiplier,
    fps,
    simulatedHours,
    focusNodeId,
    focusRequestId,
    comparisonScenarioId,
    showGhostOverlay,
    comparison,
    dockToStockCurrentHours,
    dockToStockWorstHours:
      dockToStockWorstHours === undefined ? dockToStockCurrentHours : dockToStockWorstHours,

    setPlaying,
    setSpeedMultiplier,
    step,
    reset,
    setParam,
    replaceParams,
    setComparisonScenarioId,
    setShowGhostOverlay,
    handleSaveScenario,
    handleShowBottleneck,
    handleExportComparisonCsv,
    scenarioLibrary
  };
}
