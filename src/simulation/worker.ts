/// <reference lib="webworker" />
import { DEFAULT_PARAMETERS } from "../domain/types";
import { InboundSimulationEngine } from "./engine";
import type { SimulationWorkerRequest, SimulationWorkerResponse } from "./workerTypes";

let engine = new InboundSimulationEngine(DEFAULT_PARAMETERS);

self.addEventListener("message", (event: MessageEvent<SimulationWorkerRequest>) => {
  const request = event.data;
  const { requestId } = request;

  try {
    if (request.type === "init") {
      engine = new InboundSimulationEngine(request.params ?? DEFAULT_PARAMETERS);
      postSuccess(requestId, engine.getSnapshot());
      return;
    }

    if (request.type === "step") {
      postSuccess(requestId, engine.step(request.steps));
      return;
    }

    if (request.type === "updateParams") {
      postSuccess(requestId, engine.updateParameters(request.params));
      return;
    }

    if (request.type === "reset") {
      postSuccess(requestId, engine.reset());
      return;
    }

    if (request.type === "snapshot") {
      postSuccess(requestId, engine.getSnapshot());
      return;
    }

    postFailure(requestId, "Unsupported request type.");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown worker error";
    postFailure(requestId, message);
  }
});

function postSuccess(
  requestId: string,
  snapshot: ReturnType<InboundSimulationEngine["getSnapshot"]>
): void {
  const response: SimulationWorkerResponse = { requestId, ok: true, snapshot };
  self.postMessage(response);
}

function postFailure(requestId: string, error: string): void {
  const response: SimulationWorkerResponse = { requestId, ok: false, error };
  self.postMessage(response);
}
