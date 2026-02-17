import type { SimulationParameters, SimulationSnapshot } from "../domain/types";

export type SimulationWorkerRequest =
  | {
      requestId: string;
      type: "init";
      params?: SimulationParameters;
    }
  | {
      requestId: string;
      type: "step";
      steps: number;
    }
  | {
      requestId: string;
      type: "updateParams";
      params: Partial<SimulationParameters>;
    }
  | {
      requestId: string;
      type: "reset";
    }
  | {
      requestId: string;
      type: "snapshot";
    };

export type SimulationWorkerResponse =
  | {
      requestId: string;
      ok: true;
      snapshot: SimulationSnapshot;
    }
  | {
      requestId: string;
      ok: false;
      error: string;
    };

