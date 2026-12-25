import { runLabSimulation } from './simRunner';
import type { SimulationInput } from './netlistBuilder';
import { PCB_BOARDS } from '../boards';

interface SpiceWorkerRequest {
  id: number | string;
  payload: SimulationInput;
}

self.onmessage = async (ev: MessageEvent<SpiceWorkerRequest>) => {
  const { id, payload } = ev.data;
  try {
    const hydrated: SimulationInput =
      payload.mode !== 'breadboard' && !payload.pcbBoard
        ? { ...payload, pcbBoard: PCB_BOARDS[payload.mode] }
        : payload;
    const result = await runLabSimulation(hydrated);
    self.postMessage({ id, result });
  } catch (error) {
    self.postMessage({
      id,
      result: { ok: false, error: error instanceof Error ? error.message : String(error) },
    });
  }
};
