import type { SimulationParameters } from "../domain/types";

export type ParamConfig<K extends keyof SimulationParameters = keyof SimulationParameters> = {
  key: K;
  label: string;
  description: string;
  group: "Incoming Flow" | "Capacity";
  min: number;
  max: number;
  step: number;
  precision?: number;
};

export const PARAM_CONFIGS: Array<ParamConfig> = [
  {
    key: "arrivalRatePerHour",
    label: "Arrival Rate (pallets/hr)",
    description:
      "Average pallets arriving per hour during active receiving hours.",
    group: "Incoming Flow",
    min: 0,
    max: 600,
    step: 1
  },
  {
    key: "unloadMinutesPerUnit",
    label: "Avg Service Time (min)",
    description:
      "Average minutes for dock unloading per pallet before it enters staging.",
    group: "Incoming Flow",
    min: 0.2,
    max: 15,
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
    key: "receiverEfficiency",
    label: "Receiver Efficiency Multiplier",
    description:
      "Productivity multiplier for receivers. 1.00 is baseline, >1.00 is faster.",
    group: "Capacity",
    min: 0.2,
    max: 2,
    step: 0.05,
    precision: 2
  },
  {
    key: "putawayMinutesPerUnit",
    label: "Put-away Time (min)",
    description:
      "Average time to complete put-away per pallet after it reaches put-away staging.",
    group: "Capacity",
    min: 0.2,
    max: 30,
    step: 0.1,
    precision: 1
  }
];

export const SPEED_OPTIONS = [1, 2, 5, 10] as const;
