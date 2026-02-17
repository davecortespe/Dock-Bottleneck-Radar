import type { ScenarioComparison } from "../simulation/analysis";
import { formatRounded, formatNullable } from "./formatters";

export function exportComparisonCsv(
  comparison: ScenarioComparison,
  baselineName: string
): void {
  const rows = [
    ["metric", "current", "baseline", "delta"],
    [
      "actual_throughput_per_hour",
      formatRounded(comparison.current.metrics.actualThroughputPerHour, 2),
      formatRounded(comparison.baseline.metrics.actualThroughputPerHour, 2),
      formatRounded(comparison.delta.throughputPerHour, 2)
    ],
    [
      "backlog_units",
      formatRounded(comparison.current.metrics.backlogUnits, 2),
      formatRounded(comparison.baseline.metrics.backlogUnits, 2),
      formatRounded(comparison.delta.backlogUnits, 2)
    ],
    [
      "peak_queue_units",
      formatRounded(comparison.current.metrics.peakQueueUnits, 2),
      formatRounded(comparison.baseline.metrics.peakQueueUnits, 2),
      formatRounded(comparison.delta.peakQueueUnits, 2)
    ],
    [
      "time_to_clear_hours",
      formatNullable(comparison.current.metrics.timeToClearBacklogHours),
      formatNullable(comparison.baseline.metrics.timeToClearBacklogHours),
      formatNullable(comparison.delta.timeToClearHours)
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
  link.download = `comparison-${baselineName.replace(/\s+/g, "-").toLowerCase()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
