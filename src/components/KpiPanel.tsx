import { useState, type ReactNode } from "react";
import type { SimulationSnapshot } from "../domain/types";
import { InfoTip } from "./InfoTip";

function formatHours(value: number | null): string {
  if (value === null || !Number.isFinite(value)) {
    return "N/A";
  }
  return `${value.toFixed(2)} h`;
}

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
  const [showBottleneckDetails, setShowBottleneckDetails] = useState(false);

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
      <KpiTile
        label="FDNV Score"
        tip="Composite health score (0-100) that penalizes bottlenecks, backlog, and weak throughput. Lower scores indicate worse system health."
        value={score}
        valueClassName="value-primary"
        sub="Flexibility Density Node Value"
      />
      <KpiTile
        label="Bottlenecks"
        tip="Count of nodes currently flagged as bottleneck state from utilization and blocking behavior."
        value={bottleneckCount}
        valueClassName="value-danger"
        sub="Critical nodes detected"
      />
      <KpiTile
        label="Throughput Delta"
        tip="Difference between actual and required throughput. Positive values mean the system is keeping up."
        value={`${throughputDelta >= 0 ? "+" : ""}${Math.round(throughputDelta)}`}
        valueClassName={throughputDelta >= 0 ? "value-good" : "value-danger"}
        sub={`Required ${Math.round(metrics.requiredThroughputPerHour)} units/h`}
      />
      <KpiTile
        label="In-System Stock"
        tip="Total pallets currently in receiving flow that are not yet put-away (receiving staging + received staged)."
        value={Math.round(metrics.inSystemStockUnits)}
        valueClassName="value-warning"
        sub="Receiving to pre put-away"
      />
      <KpiTile
        label="Bottleneck Migration"
        tip="Identifies the current worst constraint and where focus should shift as conditions change."
        sub={`${bottleneck.nodeId} at ${Math.round(bottleneck.utilization * 100)}% utilization`}
      >
        <div className="kpi-toggle-row">
          <button
            className="kpi-toggle-button"
            onClick={() => setShowBottleneckDetails((value) => !value)}
          >
            {showBottleneckDetails ? "Hide Controls" : "Show Controls"}
          </button>
          {showBottleneckDetails && (
            <button className="kpi-button" onClick={onShowBottleneck}>
              Show Bottleneck
            </button>
          )}
        </div>
      </KpiTile>
      <KpiTile
        label="Brittleness"
        tip="Highest utilization across nodes. High brittleness means one disruption can trigger broad congestion."
        value={brittleness}
        valueClassName={brittleness > 95 ? "value-danger" : "value-primary"}
        sub={metrics.verdict}
      />
      <KpiTile
        label="Runtime"
        tip="Live operational summary: backlog size, estimated clear time, and render performance."
      >
        <div className="kpi-content-stack">
          <span className="tile-sub">Backlog {Math.round(metrics.backlogUnits)} units</span>
          <span className="tile-sub">Clear in {formatHours(metrics.timeToClearBacklogHours)}</span>
          <span className="tile-sub">Render {fps} FPS</span>
        </div>
      </KpiTile>
      <KpiTile
        label="Dock-to-Stock Worst Case"
        tip="Highest forecasted dock-to-stock duration observed in the current run. It will not decrease during the run."
        value={dockToStockWorstHours === null ? "Blocked" : `${dockToStockWorstHours.toFixed(1)}h`}
        valueClassName={dockToStockTone}
      >
        <div className="kpi-content-stack">
          <span className="tile-sub">Target: &lt; 24h</span>
          <span className="tile-sub">
            Current:{" "}
            {dockToStockCurrentHours === null ? "Blocked" : `${dockToStockCurrentHours.toFixed(1)}h`}
          </span>
        </div>
      </KpiTile>
    </div>
  );
}

function KpiTile({
  label,
  tip,
  value,
  valueClassName,
  sub,
  children
}: {
  label: string;
  tip: string;
  value?: ReactNode;
  valueClassName?: string;
  sub?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="kpi-tile">
      <span className="tile-label tile-label-row">
        <span>{label}</span>
        <InfoTip title={label} content={tip} />
      </span>
      {value !== undefined && (
        <span className={`tile-value ${valueClassName ?? ""}`.trim()}>{value}</span>
      )}
      {sub && <span className="tile-sub">{sub}</span>}
      {children}
    </div>
  );
}
