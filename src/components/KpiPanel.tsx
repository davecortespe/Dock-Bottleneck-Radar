import type { SimulationSnapshot } from "../domain/types";
import { formatHours } from "../utils/formatters";
import { InfoTip } from "./InfoTip";

export function KpiPanel({
  snapshot,
  fps,
  onShowBottleneck,
  dockToStockCurrentHours,
  dockToStockWorstHours
}: {
  snapshot: SimulationSnapshot | null;
  fps: number;
  onShowBottleneck: () => void;
  dockToStockCurrentHours: number | null;
  dockToStockWorstHours: number | null;
}) {
  if (!snapshot) {
    return <div className="kpi-strip">Loading KPIs...</div>;
  }

  const { metrics, bottleneck } = snapshot;
  const bottleneckCount = Object.values(snapshot.nodes).filter(
    (node) => node.health === "bottleneck"
  ).length;
  const throughputDelta =
    metrics.actualThroughputPerHour - metrics.requiredThroughputPerHour;
  const brittleness = Math.round(
    Math.max(...Object.values(snapshot.nodes).map((node) => node.utilization)) * 100
  );
  const score = Math.max(
    0,
    Math.round(
      100 -
        bottleneckCount * 12 -
        Math.max(0, metrics.backlogUnits / 12) -
        Math.max(0, (100 - metrics.actualThroughputPerHour / 2) * 0.1)
    )
  );
  const dockToStockTone =
    dockToStockWorstHours === null
      ? "value-danger"
      : dockToStockWorstHours <= 24
        ? "value-good"
        : dockToStockWorstHours <= 30
          ? "value-warning"
          : "value-danger";

  return (
    <div className="kpi-strip">
      <div className="kpi-tile">
        <span className="tile-label tile-label-row">
          <span>FDNV Score</span>
          <InfoTip
            title="FDNV Score"
            content="Composite health score (0-100) that penalizes bottlenecks, backlog, and weak throughput."
          />
        </span>
        <span className="tile-value value-primary">{score}</span>
        <span className="tile-sub">Flexibility Density Node Value</span>
      </div>
      <div className="kpi-tile">
        <span className="tile-label tile-label-row">
          <span>Bottlenecks</span>
          <InfoTip
            title="Bottlenecks"
            content="Count of nodes currently flagged as bottleneck state from utilization and blocking behavior."
          />
        </span>
        <span className="tile-value value-danger">{bottleneckCount}</span>
        <span className="tile-sub">Critical nodes detected</span>
      </div>
      <div className="kpi-tile">
        <span className="tile-label tile-label-row">
          <span>Throughput Delta</span>
          <InfoTip
            title="Throughput Delta"
            content="Difference between actual and required throughput. Positive values mean the system is keeping up."
          />
        </span>
        <span className={`tile-value ${throughputDelta >= 0 ? "value-good" : "value-danger"}`}>
          {throughputDelta >= 0 ? "+" : ""}
          {Math.round(throughputDelta)}
        </span>
        <span className="tile-sub">
          Required {Math.round(metrics.requiredThroughputPerHour)} units/h
        </span>
      </div>
      <div className="kpi-tile tile-wide">
        <span className="tile-label tile-label-row">
          <span>Bottleneck Migration</span>
          <InfoTip
            title="Bottleneck Migration"
            content="Identifies the current worst constraint and where focus should shift as conditions change."
          />
        </span>
        <span className="tile-sub">
          {bottleneck.nodeId} at {Math.round(bottleneck.utilization * 100)}%
          utilization
        </span>
        <button className="kpi-button" onClick={onShowBottleneck}>
          Show Bottleneck
        </button>
      </div>
      <div className="kpi-tile">
        <span className="tile-label tile-label-row">
          <span>Brittleness</span>
          <InfoTip
            title="Brittleness"
            content="Highest utilization across nodes. High brittleness means one disruption can trigger broad congestion."
          />
        </span>
        <span
          className={`tile-value ${brittleness > 95 ? "value-danger" : "value-primary"}`}
        >
          {brittleness}
        </span>
        <span className="tile-sub">{metrics.verdict}</span>
      </div>
      <div className="kpi-tile">
        <span className="tile-label tile-label-row">
          <span>Runtime</span>
          <InfoTip
            title="Runtime"
            content="Live operational summary: backlog size, estimated clear time, and render performance."
          />
        </span>
        <span className="tile-sub">
          Backlog {Math.round(metrics.backlogUnits)} units
        </span>
        <span className="tile-sub">
          Clear in {formatHours(metrics.timeToClearBacklogHours)}
        </span>
        <span className="tile-sub">Render {fps} FPS</span>
      </div>
      <div className="kpi-tile">
        <span className="tile-label tile-label-row">
          <span>Dock-to-Stock Worst Case</span>
          <InfoTip
            title="Dock-to-Stock Worst Case"
            content="Highest forecasted dock-to-stock duration observed in the current run. It will not decrease during the run."
          />
        </span>
        <span className={`tile-value ${dockToStockTone}`}>
          {dockToStockWorstHours === null
            ? "Blocked"
            : `${dockToStockWorstHours.toFixed(1)}h`}
        </span>
        <span className="tile-sub">Target: &lt; 24h</span>
        <span className="tile-sub">
          Current:{" "}
          {dockToStockCurrentHours === null
            ? "Blocked"
            : `${dockToStockCurrentHours.toFixed(1)}h`}
        </span>
      </div>
    </div>
  );
}
