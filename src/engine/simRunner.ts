import { Simulation, type ResultType } from 'eecircuit-engine';
import type { ChannelMeasurements, SimulationResult } from '../types/lab';
import type { SimulationInput, SimulationNetlists } from './netlistBuilder';
import { buildSimulationNetlists } from './netlistBuilder';
import { checkSafety } from './safetyChecker';

// ---------------------------------------------------------------------------
// Single engine instance + serial promise queue.
// eecircuit-engine is a WASM singleton: concurrent runSim calls corrupt it.
// ---------------------------------------------------------------------------
let simInstance: Simulation | null = null;
let simQueue: Promise<void> = Promise.resolve();

function enqueueSimulation<T>(task: (sim: Simulation) => Promise<T>): Promise<T> {
  const run = async (): Promise<T> => {
    if (!simInstance) {
      const sim = new Simulation();
      await sim.start();
      simInstance = sim;
    }
    return task(simInstance);
  };
  const out = simQueue.then(run, run);
  simQueue = out.then(
    () => undefined,
    () => undefined,
  );
  return out;
}

async function runNetlist(netlist: string): Promise<ResultType> {
  return enqueueSimulation(async (sim) => {
    sim.setNetList(netlist);
    return sim.runSim();
  });
}

// ---------------------------------------------------------------------------
// Result parsing helpers
// ---------------------------------------------------------------------------
function columnMap(result: ResultType): Map<string, number[]> {
  const map = new Map<string, number[]>();
  if (result.dataType !== 'real') return map;
  for (let i = 0; i < result.variableNames.length; i++) {
    const d = result.data[i];
    if (d && Array.isArray(d.values)) map.set(result.variableNames[i].toLowerCase(), d.values as number[]);
  }
  return map;
}

function voltageColumn(cols: Map<string, number[]>, nodeName: string | null): number[] | null {
  if (!nodeName) return null;
  if (nodeName === '0') return null; // ground: caller treats as zero
  const key = `v(${nodeName.toLowerCase()})`;
  return cols.get(key) ?? null;
}

function extractDcNodes(result: ResultType): Record<string, number> {
  const out: Record<string, number> = {};
  if (result.dataType !== 'real') return out;
  for (let i = 0; i < result.variableNames.length; i++) {
    const m = /^v\((.+)\)$/i.exec(result.variableNames[i]);
    const d = result.data[i];
    if (m && d && d.values.length > 0) out[m[1]] = d.values[0] as number;
  }
  return out;
}

function readDcVoltage(dcNodes: Record<string, number>, name: string | null): number {
  if (!name) return 0;
  if (Object.prototype.hasOwnProperty.call(dcNodes, name)) return dcNodes[name];
  const lower = name.toLowerCase();
  for (const [k, v] of Object.entries(dcNodes)) {
    if (k.toLowerCase() === lower) return v;
  }
  return 0;
}

function readSourceCurrent(cols: Map<string, number[]>, sourceName: string): number {
  const arr = cols.get(`i(${sourceName.toLowerCase()})`);
  if (!arr || arr.length === 0) return 0;
  const v = Number(arr[0]);
  return Number.isFinite(v) ? Math.abs(v) : 0;
}

// ---------------------------------------------------------------------------
// Measurement helpers
// ---------------------------------------------------------------------------
function emptyMeasurements(): ChannelMeasurements {
  return { vpp: 0, vmax: 0, vmin: 0, vavg: 0, freq: null, period: null };
}

/** Rising-edge (mid-level) average period of a sampled waveform. */
export function measureChannel(time: number[], wave: number[]): ChannelMeasurements {
  const n = Math.min(time.length, wave.length);
  if (n === 0) return emptyMeasurements();

  let vmax = -Infinity;
  let vmin = Infinity;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const v = wave[i];
    if (v > vmax) vmax = v;
    if (v < vmin) vmin = v;
    sum += v;
  }
  const vavg = sum / n;
  const vpp = vmax - vmin;

  if (!Number.isFinite(vpp) || vpp < 1e-4) {
    return { vpp: Number.isFinite(vpp) ? vpp : 0, vmax, vmin, vavg, freq: null, period: null };
  }

  const mid = (vmax + vmin) / 2;
  const crossings: number[] = [];
  for (let i = 1; i < n; i++) {
    const a = wave[i - 1];
    const b = wave[i];
    if (a <= mid && b > mid) {
      const dy = b - a;
      const frac = dy !== 0 ? (mid - a) / dy : 0;
      const t0 = time[i - 1];
      const t1 = time[i];
      crossings.push(t0 + frac * (t1 - t0));
    }
  }

  let period: number | null = null;
  let freq: number | null = null;
  if (crossings.length >= 2) {
    let total = 0;
    for (let i = 1; i < crossings.length; i++) total += crossings[i] - crossings[i - 1];
    period = total / (crossings.length - 1);
    if (period > 0 && Number.isFinite(period)) freq = 1 / period;
    else period = null;
  }

  return { vpp, vmax, vmin, vavg, freq, period };
}

function applyCoupling(values: number[], coupling: 'DC' | 'AC' | 'GND'): number[] {
  if (coupling === 'GND') return values.map(() => 0);
  if (coupling === 'AC') {
    let sum = 0;
    for (const v of values) sum += v;
    const mean = values.length ? sum / values.length : 0;
    return values.map((v) => v - mean);
  }
  return values.slice();
}

function probeWave(
  cols: Map<string, number[]>,
  time: number[],
  tipName: string | null,
  gndName: string | null,
): number[] {
  const tip = voltageColumn(cols, tipName);
  const gnd = voltageColumn(cols, gndName);
  const out = new Array<number>(time.length);
  for (let i = 0; i < time.length; i++) {
    const tv = tip ? (tip[i] ?? 0) : 0;
    const gv = gnd ? (gnd[i] ?? 0) : 0;
    out[i] = tv - gv;
  }
  return out;
}

// ---------------------------------------------------------------------------
// DMM formatting
// ---------------------------------------------------------------------------
export function formatVoltage(volts: number): string {
  const sign = volts < 0 ? '-' : '+';
  return `${sign}${Math.abs(volts).toFixed(3)} V`;
}

export function formatResistance(ohms: number | null): string {
  if (ohms === null || !Number.isFinite(ohms) || ohms >= 1e8) return 'OL';
  if (ohms >= 999.5e3) return `${(ohms / 1e6).toFixed(2)} MΩ`;
  if (ohms >= 999.5) return `${(ohms / 1e3).toFixed(2)} kΩ`;
  return `${ohms.toFixed(2)} Ω`;
}

// ---------------------------------------------------------------------------
// Result factories
// ---------------------------------------------------------------------------
function emptyResult(): SimulationResult {
  return {
    ok: true,
    timestamp: Date.now(),
    dcNodes: {},
    time: [],
    ch1Wave: [],
    ch2Wave: [],
    ch1Meas: emptyMeasurements(),
    ch2Meas: emptyMeasurements(),
    psuCh1Current: 0,
    psuCh2Current: 0,
    dmmReading: null,
    dmmDisplay: '',
    dmmWarning: null,
    alerts: [],
  };
}

function safetyStopResult(
  input: SimulationInput,
  alerts: SimulationResult['alerts'],
): SimulationResult {
  const firstError = alerts.find((a) => a.severity === 'error');
  const message = firstError ? firstError.message : '安全检查未通过';
  const dmmOhm = input.dmm.mode === 'OHM';
  return {
    ...emptyResult(),
    ok: false,
    error: message,
    dmmReading: null,
    dmmDisplay: dmmOhm ? 'ERR' : '',
    dmmWarning: dmmOhm ? message : null,
    alerts,
    timestamp: Date.now(),
  };
}

// ---------------------------------------------------------------------------
// Main entry
// ---------------------------------------------------------------------------
export async function runLabSimulation(input: SimulationInput): Promise<SimulationResult> {
  const timestamp = Date.now();
  let nets: SimulationNetlists;
  try {
    nets = buildSimulationNetlists(input);
  } catch (err) {
    return { ...emptyResult(), ok: false, error: `网表构建失败：${err instanceof Error ? err.message : String(err)}`, timestamp };
  }

  const safetyOn = input.enableSafetyChecks !== false;
  const preAlerts = safetyOn ? checkSafety(input, {}) : [];
  if (preAlerts.some((a) => a.severity === 'error')) {
    return { ...safetyStopResult(input, preAlerts), timestamp };
  }

  let opResult: ResultType;
  try {
    opResult = await runNetlist(nets.dcNetlist);
  } catch (err) {
    return {
      ...emptyResult(),
      ok: false,
      error: `直流工作点仿真失败：${err instanceof Error ? err.message : String(err)}`,
      alerts: preAlerts,
      timestamp,
    };
  }

  const cols = columnMap(opResult);
  const dcNodes = extractDcNodes(opResult);
  const alerts = safetyOn ? checkSafety(input, dcNodes) : [];
  const psuCh1Current = readSourceCurrent(cols, 'vpsu1');
  const psuCh2Current = readSourceCurrent(cols, 'vpsu2');

  let dmmReading: number | null = null;
  let dmmDisplay = '';
  let dmmWarning: string | null = null;

  if (input.dmm.mode === 'DCV') {
    const v = readDcVoltage(dcNodes, nets.probeNodes.dmmRed) - readDcVoltage(dcNodes, nets.probeNodes.dmmBlack);
    dmmReading = v;
    dmmDisplay = formatVoltage(v);
  } else if (input.dmm.mode === 'OHM') {
    const psuLive = !!(input.psu.powerOn && input.psu.outputOn);
    if (psuLive) {
      dmmDisplay = 'ERR';
      dmmWarning = '禁止带电测电阻！请先关闭龙威直流电源输出或总开关。';
    } else if (!nets.ohmNetlist) {
      dmmDisplay = 'OL';
    } else {
      try {
        const ohmResult = await runNetlist(nets.ohmNetlist);
        const ohmCols = columnMap(ohmResult);
        const iArr = ohmCols.get('i(v_dmm_test)');
        const current = iArr && iArr.length ? Math.abs(iArr[0]) : 0;
        if (!Number.isFinite(current) || current < 1e-14) {
          dmmReading = null;
          dmmDisplay = 'OL';
        } else {
          const ohms = 0.1 / current;
          if (!Number.isFinite(ohms) || ohms >= 1e8) {
            dmmReading = null;
            dmmDisplay = 'OL';
          } else {
            dmmReading = ohms;
            dmmDisplay = formatResistance(ohms);
          }
        }
      } catch {
        dmmReading = null;
        dmmDisplay = 'OL';
      }
    }
  }

  let time: number[] = [];
  let ch1Wave: number[] = [];
  let ch2Wave: number[] = [];
  let ch1Meas = emptyMeasurements();
  let ch2Meas = emptyMeasurements();

  if (input.osc.running && (input.osc.ch1.enabled || input.osc.ch2.enabled)) {
    try {
      const tranResult = await runNetlist(nets.tranNetlist);
      const tcols = columnMap(tranResult);
      const timeArr = tcols.get('time') ?? [];
      time = timeArr.slice();
      const raw1 = probeWave(tcols, time, nets.probeNodes.ch1Tip, nets.probeNodes.ch1Gnd);
      const raw2 = probeWave(tcols, time, nets.probeNodes.ch2Tip, nets.probeNodes.ch2Gnd);
      ch1Wave = applyCoupling(raw1, input.osc.ch1.coupling);
      ch2Wave = applyCoupling(raw2, input.osc.ch2.coupling);
      ch1Meas = measureChannel(time, ch1Wave);
      ch2Meas = measureChannel(time, ch2Wave);
    } catch (err) {
      return {
        ...emptyResult(),
        ok: false,
        error: `瞬态仿真失败：${err instanceof Error ? err.message : String(err)}`,
        dcNodes,
        psuCh1Current,
        psuCh2Current,
        dmmReading,
        dmmDisplay,
        dmmWarning,
        alerts,
        timestamp,
      };
    }
  }

  return {
    ok: true,
    timestamp,
    dcNodes,
    time,
    ch1Wave,
    ch2Wave,
    ch1Meas,
    ch2Meas,
    psuCh1Current,
    psuCh2Current,
    dmmReading,
    dmmDisplay,
    dmmWarning,
    alerts,
  };
}

export default runLabSimulation;
