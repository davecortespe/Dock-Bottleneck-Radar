import type { SimulationParameters } from "../domain/types";
import { PARAM_CONFIGS, SPEED_OPTIONS, type ParamConfig } from "../config/simulatorParams";
import { formatParamValue } from "../utils/formatters";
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
  const incomingFlow = PARAM_CONFIGS.filter((item) => item.group === "Incoming Flow");
  const capacity = PARAM_CONFIGS.filter((item) => item.group === "Capacity");

  return (
    <div className="control-panel">
      <div className="control-title">
        <h2>Configuration</h2>
        <p>Adjust capacity variables</p>
      </div>
      <div className="sim-controls">
        <button className={isPlaying ? "btn-active" : ""} onClick={onPlayToggle}>
          {isPlaying ? "Pause" : "Play"}
        </button>
        <button onClick={onReset}>Restart</button>
        <button onClick={onStep}>Step</button>
      </div>

      <div className="speed-controls">
        {SPEED_OPTIONS.map((speed) => (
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
  config: Array<ParamConfig>;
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
              <span className="slider-value">
                {formatParamValue(value, item.precision)}
              </span>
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
