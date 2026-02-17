import type { SimulationParameters, SimulationSnapshot } from "../domain/types";
import type { SimulationWorkerRequest, SimulationWorkerResponse } from "./workerTypes";

type SimulationWorkerPayload =
  | {
      type: "init";
      params?: SimulationParameters;
    }
  | {
      type: "step";
      steps: number;
    }
  | {
      type: "updateParams";
      params: Partial<SimulationParameters>;
    }
  | {
      type: "reset";
    }
  | {
      type: "snapshot";
    };

type PendingRequest = {
  resolve: (snapshot: SimulationSnapshot) => void;
  reject: (error: Error) => void;
};

export class SimulationWorkerClient {
  private worker: Worker;
  private requestCount = 0;
  private pending = new Map<string, PendingRequest>();

  constructor() {
    this.worker = new Worker(new URL("./worker.ts", import.meta.url), {
      type: "module"
    });
    this.worker.addEventListener("message", this.onMessage);
    this.worker.addEventListener("error", this.onError);
  }

  public dispose(): void {
    this.worker.removeEventListener("message", this.onMessage);
    this.worker.removeEventListener("error", this.onError);
    this.worker.terminate();
    this.pending.forEach(({ reject }) => reject(new Error("Worker disposed.")));
    this.pending.clear();
  }

  public init(params?: SimulationParameters): Promise<SimulationSnapshot> {
    return this.send({ type: "init", params });
  }

  public step(steps = 1): Promise<SimulationSnapshot> {
    return this.send({ type: "step", steps });
  }

  public updateParams(
    params: Partial<SimulationParameters>
  ): Promise<SimulationSnapshot> {
    return this.send({ type: "updateParams", params });
  }

  public reset(): Promise<SimulationSnapshot> {
    return this.send({ type: "reset" });
  }

  public snapshot(): Promise<SimulationSnapshot> {
    return this.send({ type: "snapshot" });
  }

  private send(request: SimulationWorkerPayload): Promise<SimulationSnapshot> {
    const requestId = String(this.requestCount++);
    const fullRequest: SimulationWorkerRequest = {
      ...request,
      requestId
    };

    return new Promise<SimulationSnapshot>((resolve, reject) => {
      this.pending.set(requestId, { resolve, reject });
      this.worker.postMessage(fullRequest);
    });
  }

  private onMessage = (event: MessageEvent<SimulationWorkerResponse>): void => {
    const response = event.data;
    const request = this.pending.get(response.requestId);
    if (!request) {
      return;
    }
    this.pending.delete(response.requestId);
    if (response.ok) {
      request.resolve(response.snapshot);
      return;
    }
    request.reject(new Error(response.error));
  };

  private onError = (event: ErrorEvent): void => {
    const message = event.message || "Simulation worker crashed.";
    this.pending.forEach(({ reject }) => reject(new Error(message)));
    this.pending.clear();
  };
}
