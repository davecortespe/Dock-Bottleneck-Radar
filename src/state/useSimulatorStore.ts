import { create } from "zustand";
import {
  DEFAULT_PARAMETERS,
  type SimulationParameters,
  type SimulationSnapshot
} from "../domain/types";
import { SimulationWorkerClient } from "../simulation/workerClient";

type SimulatorState = {
  params: SimulationParameters;
  snapshot: SimulationSnapshot | null;
  isReady: boolean;
  isPlaying: boolean;
  speedMultiplier: number;
  error: string | null;
  init: () => Promise<void>;
  setPlaying: (isPlaying: boolean) => void;
  setSpeedMultiplier: (speedMultiplier: number) => void;
  step: () => Promise<void>;
  reset: () => Promise<void>;
  setParam: <K extends keyof SimulationParameters>(
    key: K,
    value: SimulationParameters[K]
  ) => Promise<void>;
  replaceParams: (params: SimulationParameters) => Promise<void>;
};

let client: SimulationWorkerClient | null = null;
let tickInFlight = false;

export const useSimulatorStore = create<SimulatorState>((set, get) => ({
  params: { ...DEFAULT_PARAMETERS },
  snapshot: null,
  isReady: false,
  isPlaying: false,
  speedMultiplier: 1,
  error: null,

  init: async () => {
    if (client) {
      return;
    }
    client = new SimulationWorkerClient();
    try {
      const snapshot = await client.init(get().params);
      set({ snapshot, isReady: true, error: null });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : "Failed to initialize worker."
      });
    }
  },

  setPlaying: (isPlaying: boolean) => {
    set({ isPlaying });
  },

  setSpeedMultiplier: (speedMultiplier: number) => {
    set({ speedMultiplier });
  },

  step: async () => {
    if (!client || tickInFlight) {
      return;
    }
    tickInFlight = true;
    try {
      const speed = get().speedMultiplier;
      const snapshot = await client.step(speed);
      set({ snapshot, error: null });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : "Failed to progress simulation."
      });
    } finally {
      tickInFlight = false;
    }
  },

  reset: async () => {
    if (!client) {
      return;
    }
    try {
      const snapshot = await client.reset();
      set({ snapshot, isPlaying: false, error: null });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : "Failed to reset simulation."
      });
    }
  },

  setParam: async (key, value) => {
    set((state) => ({
      params: {
        ...state.params,
        [key]: value
      }
    }));
    if (!client) {
      return;
    }
    try {
      const snapshot = await client.updateParams({ [key]: value });
      set({ snapshot, error: null });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : "Failed to update parameter."
      });
    }
  },

  replaceParams: async (params) => {
    set({ params });
    if (!client) {
      return;
    }
    try {
      await client.updateParams(params);
      const snapshot = await client.reset();
      set({ snapshot, isPlaying: false, error: null });
    } catch (error) {
      set({
        error:
          error instanceof Error ? error.message : "Failed to apply scenario parameters."
      });
    }
  }
}));
