import type { SimulationParameters } from "../domain/types";
import { InfoTip } from "./InfoTip";

type Props = {
  params: SimulationParameters;
  isPlaying: boolean;
  speedMultiplier: number;
  onPlayToggle: () => void;
  onReset: () => void;
  onStep: () => void;
  onSetSpeed: (speed: number) => void;
  onParamChange: <K extends keyof SimulationParameters>(
    key: K,
    value: SimulationParameters[K]
  ) => void;
};

type ParamConfig<K extends keyof SimulationParameters> = {
  key: K;
  label: string;
  description: string;
  group: "Incoming Flow" | "Capacity";
  min: number;
  max: number;
  step: number;
  precision?: number;
};

const PARAMS: Array<ParamConfig<keyof SimulationParameters>> = [
  {
    key: "arrivalRatePerHour",
    label: "Arrival Rate (pallets/hr)",
    description:
      "Average pallets arriving per hour during active receiving hours.",
    group: "Incoming Flow",
    min: 10,
    max: 100,
    step: 1
  },
  {
    key: "unloadMinutesPerUnit",
    label: "Avg Service Time (min)",
    description:
      "Average minutes for dock unloading per pallet before it enters staging.",
    group: "Incoming Flow",
    min: 0.2,
    max: 30,
    step: 0.1,
    precision: 1
  },
  {
    key: "receivingStagingCapacity",
    label: "Staging Capacity",
    description:
      "Maximum pallets that can wait in receiving staging before blocking docks.",
    group: "Incoming Flow",
    min: 10,
    max: 1000,
    step: 5
  },
  {
    key: "dockDoors",
    label: "Doors",
    description: "Number of active dock doors unloading inbound pallets.",
    group: "Capacity",
    min: 0,
    max: 20,
    step: 1
  },
  {
    key: "receivers",
    label: "Receivers",
    description:
      "Headcount assigned to receiving inspection and transfer into staged area.",
    group: "Capacity",
    min: 0,
    max: 50,
    step: 1
  },
  {
    key: "forklifts",
    label: "Put-away Staff",
    description:
      "Forklift capacity handling movement from staged inventory into storage.",
    group: "Capacity",
    min: 0,
    max: 40,
    step: 1
  },
  {
    key: "receivedStagedCapacity",
    label: "Put-away Staging Capacity",
    description:
      "Maximum pallets allowed in the received-staged buffer before put-away blocks upstream.",
    group: "Capacity",
    min: 10,
    max: 1000,
    step: 5
  },
  {
    key: "receiveMinutesPerUnit",
    label: "Receive Time (min)",
    description:
      "Average receiving process time per pallet at receiver stations.",
    group: "Capacity",
    min: 0.2,
    max: 60,
    step: 0.1,
    precision: 1
  },
  {
    key: "putawayMinutesPerUnit",
    label: "Put-away Time (min)",
    description:
      "Average time to complete put-away per pallet after it reaches put-away staging.",
    group: "Capacity",
    min: 0.2,
    max: 40,
    step: 0.1,
    precision: 1
  },
  {
    key: "shiftHours",
    label: "Receiving Hours/Day",
    description:
      "Inbound arrivals stop after this many hours each 24-hour day.",
    group: "Capacity",
    min: 1,
    max: 16,
    step: 1
  },
  {
    key: "horizonHours",
    label: "Simulation Horizon (h)",
    description:
      "Total simulated time window used for forecast and comparison outputs.",
    group: "Capacity",
    min: 1,
    max: 24,
    step: 1
  },
  {
    key: "receiverEfficiency",
    label: "Receiver Efficiency Multiplier",
    description:
      "Productivity multiplier for receivers. 1.00 is baseline, >1.00 is faster.",
    group: "Capacity",
    min: 0.2,
    max: 2,
    step: 0.05,
    precision: 2
  }
];

const SPEEDS = [1, 2, 5, 10];

export function ControlPanel({
  params,
  isPlaying,
  speedMultiplier,
  onPlayToggle,
  onReset,
  onStep,
  onSetSpeed,
  onParamChange
}: Props) {
  const incomingFlow = PARAMS.filter((item) => item.group === "Incoming Flow");
  const capacity = PARAMS.filter((item) => item.group === "Capacity");

  return (
    <div className="control-panel">
      <div className="control-title">
        <h2>Configuration</h2>
        <p>Adjust capacity variables</p>
      </div>
      <div className="sim-controls">
        <button onClick={onPlayToggle}>{isPlaying ? "Pause" : "Play"}</button>
        <button onClick={onReset}>Restart</button>
        <button onClick={onStep}>Step</button>
      </div>

      <div className="speed-controls">
        {SPEEDS.map((speed) => (
          <button
            key={speed}
            className={`speed-chip ${speedMultiplier === speed ? "active" : ""}`}
            onClick={() => onSetSpeed(speed)}
          >
            x{speed}
          </button>
        ))}
      </div>

      <div className="control-toggle">
        <span className="slider-label">
          <span>Overtime Enabled</span>
          <InfoTip
            title="Overtime Enabled"
            content="When off, dock/receiving/put-away processing stops outside Receiving Hours/Day. When on, teams continue clearing backlog after hours."
          />
        </span>
        <label className="toggle-switch">
          <input
            type="checkbox"
            checked={params.overtimeEnabled}
            onChange={(event) => onParamChange("overtimeEnabled", event.target.checked)}
          />
          <span>{params.overtimeEnabled ? "On" : "Off"}</span>
        </label>
      </div>

      <ParamGroup params={params} config={incomingFlow} onParamChange={onParamChange} />
      <ParamGroup params={params} config={capacity} onParamChange={onParamChange} />
    </div>
  );
}

function ParamGroup({
  params,
  config,
  onParamChange
}: {
  params: SimulationParameters;
  config: Array<ParamConfig<keyof SimulationParameters>>;
  onParamChange: <K extends keyof SimulationParameters>(
    key: K,
    value: SimulationParameters[K]
  ) => void;
}) {
  return (
    <div className="control-group">
      <h3>{config[0]?.group ?? "Group"}</h3>
      {config.map((item) => {
        const value = params[item.key] as number;
        return (
          <label className="slider-field" key={item.key}>
            <div className="slider-head">
              <span className="slider-label">
                <span>{item.label}</span>
                <InfoTip title={item.label} content={item.description} />
              </span>
              <span className="slider-value">{formatValue(value, item.precision)}</span>
            </div>
            <input
              type="range"
              min={item.min}
              max={item.max}
              step={item.step}
              value={value}
              onChange={(event) => {
                const nextValue = Number(event.target.value);
                if (Number.isFinite(nextValue)) {
                  onParamChange(item.key, nextValue as never);
                }
              }}
            />
          </label>
        );
      })}
    </div>
  );
}

function formatValue(value: number, precision = 0): string {
  return precision > 0 ? value.toFixed(precision) : `${Math.round(value)}`;
}
