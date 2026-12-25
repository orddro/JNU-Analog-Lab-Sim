import { create } from 'zustand';
import type {
  BreadboardComponent,
  InstrumentConnections,
  MultimeterState,
  OscilloscopeState,
  PowerSupplyState,
  ProbeTargetId,
  SafetyAlert,
  SignalGenState,
  SimulationResult,
  WorkspaceMode,
} from '../types/lab';
import { BREADBOARD_PRESETS, EXAM_QUESTIONS, PCB_BOARDS } from '../boards';
import type { SimulationInput } from '../engine/netlistBuilder';
import type { PlacementTool } from '../components/workspace/ComponentPalette';

/* ------------------------------------------------------------------ */
/* Defaults                                                            */
/* ------------------------------------------------------------------ */

export function createEmptyConnections(): InstrumentConnections {
  return {
    psu_ch1_pos: null,
    psu_ch1_neg: null,
    psu_ch2_pos: null,
    psu_ch2_neg: null,
    psu_earth: null,
    awg_ch1_sig: null,
    awg_ch1_gnd: null,
    osc_ch1_tip: null,
    osc_ch1_gnd: null,
    osc_ch2_tip: null,
    osc_ch2_gnd: null,
    dmm_red: null,
    dmm_black: null,
  };
}

export function createDefaultPsu(): PowerSupplyState {
  return {
    powerOn: false,
    outputOn: false,
    mode: 'INDEP',
    ch1Voltage: 12,
    ch1CurrentLimit: 0.05,
    ch2Voltage: 12,
    ch2CurrentLimit: 0.05,
    ch1MeasuredCurrent: 0,
    ch2MeasuredCurrent: 0,
    ch1CC: false,
    ch2CC: false,
  };
}

export function createDefaultAwg(): SignalGenState {
  return {
    ch1Enabled: false,
    waveform: 'SINE',
    frequency: 1000,
    amplitudeVpp: 0.01,
    offset: 0,
    loadMode: 'HIGHZ',
  };
}

export function createDefaultOsc(): OscilloscopeState {
  return {
    running: true,
    timePerDiv: 0.0002,
    horizPosDiv: 0,
    xyMode: false,
    measureEnabled: true,
    cursor: { mode: 'OFF', source: 'CH1', aDiv: 1.5, bDiv: -1.5 },
    triggerSource: 'CH1',
    triggerSlope: 'RISING',
    triggerLevel: 0,
    ch1: { enabled: false, coupling: 'DC', voltsPerDiv: 1, positionDiv: 0 },
    ch2: { enabled: false, coupling: 'DC', voltsPerDiv: 1, positionDiv: 0 },
  };
}

export function createDefaultDmm(): MultimeterState {
  return { mode: 'OFF', reading: null, displayText: '---', warning: null };
}

function cloneComponents(components: BreadboardComponent[]): BreadboardComponent[] {
  return components.map((c) => ({ ...c, pins: [...c.pins] }));
}

/* ------------------------------------------------------------------ */
/* Exam defaults + automatic wiring                                    */
/* ------------------------------------------------------------------ */

export interface ExamInitialState {
  boardMode: WorkspaceMode;
  breadboardComponents: BreadboardComponent[];
  pcbJumpers: Record<string, boolean>;
  pcbPots: Record<string, number>;
  connections: InstrumentConnections;
  psu: PowerSupplyState;
  awg: SignalGenState;
  osc: OscilloscopeState;
  dmm: MultimeterState;
}

/* ------------------------------------------------------------------ */
/* 保存 / 加载接线快照                                                  */
/* ------------------------------------------------------------------ */

export interface LabSnapshot {
  version: 1;
  savedAt: string;
  boardMode: WorkspaceMode;
  currentExamId: number | null;
  breadboardComponents: BreadboardComponent[];
  pcbJumpers: Record<string, boolean>;
  pcbPots: Record<string, number>;
  connections: InstrumentConnections;
  psu: PowerSupplyState;
  awg: SignalGenState;
  osc: OscilloscopeState;
  dmm: MultimeterState;
}

const LAB_SNAPSHOT_BOARD_MODES: WorkspaceMode[] = [
  'breadboard',
  'pcb-exp1',
  'pcb-exp2',
  'pcb-exp6',
  'pcb-exp8',
];

function isSnapshotRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 校验一个未知值是否为可导入的 LabSnapshot（version: 1）。 */
export function isValidLabSnapshot(value: unknown): value is LabSnapshot {
  if (!isSnapshotRecord(value)) return false;
  if (value.version !== 1) return false;
  if (typeof value.savedAt !== 'string') return false;
  if (!LAB_SNAPSHOT_BOARD_MODES.includes(value.boardMode as WorkspaceMode)) return false;
  if (value.currentExamId !== null && !Number.isFinite(value.currentExamId as number)) return false;
  if (!Array.isArray(value.breadboardComponents)) return false;
  for (const comp of value.breadboardComponents) {
    if (
      !isSnapshotRecord(comp) ||
      typeof comp.id !== 'string' ||
      typeof comp.kind !== 'string' ||
      !Array.isArray(comp.pins)
    ) {
      return false;
    }
  }
  if (!isSnapshotRecord(value.pcbJumpers) || !isSnapshotRecord(value.pcbPots)) return false;
  if (!isSnapshotRecord(value.connections)) return false;
  if (
    !isSnapshotRecord(value.psu) ||
    !isSnapshotRecord(value.awg) ||
    !isSnapshotRecord(value.osc) ||
    !isSnapshotRecord(value.dmm)
  ) {
    return false;
  }
  const osc = value.osc;
  if (!isSnapshotRecord(osc.ch1) || !isSnapshotRecord(osc.ch2)) return false;
  return true;
}

/**
 * 给 PCB 题自动连好的基础电源 + 常用输入/示波器探头测试点。
 * 双电源题：psu_ch2_pos→VCC_POS，psu_ch1_neg→VCC_NEG，psu_ch1_pos→GND，psu_ch2_neg→GND。
 * 单电源题：psu_ch1_pos→VCC_IN，psu_ch1_neg→GND1。
 */
export function getExamAutoConnections(examId: number): InstrumentConnections {
  const c = createEmptyConnections();
  const q = EXAM_QUESTIONS.find((item) => item.id === examId);
  if (!q) return c;

  if (q.boardMode === 'breadboard') {
    const preset = q.presetId ? BREADBOARD_PRESETS[q.presetId] : undefined;
    if (preset) Object.assign(c, preset.defaultConnections);
    return c;
  }

  if (q.boardMode === 'pcb-exp6') {
    c.psu_ch1_pos = 'VCC_IN';
    c.psu_ch1_neg = 'GND1';
  } else {
    c.psu_ch2_pos = 'VCC_POS';
    c.psu_ch1_neg = 'VCC_NEG';
    c.psu_ch1_pos = 'GND';
    c.psu_ch2_neg = 'GND';
  }

  switch (q.id) {
    case 3:
      c.awg_ch1_sig = 'IN4';
      c.awg_ch1_gnd = 'GND';
      c.osc_ch1_tip = 'OUT4';
      c.osc_ch1_gnd = 'GND';
      c.osc_ch2_tip = 'IN4';
      c.osc_ch2_gnd = 'GND';
      break;
    case 5:
    case 8:
      c.awg_ch1_sig = 'IN';
      c.awg_ch1_gnd = 'GND';
      c.osc_ch1_tip = 'OUT2';
      c.osc_ch1_gnd = 'GND';
      c.osc_ch2_tip = 'IN';
      c.osc_ch2_gnd = 'GND';
      break;
    case 7:
      c.osc_ch1_tip = 'Q1C';
      c.osc_ch1_gnd = 'GND';
      c.osc_ch2_tip = 'Q1E';
      c.osc_ch2_gnd = 'GND';
      break;
    case 9:
      c.osc_ch1_tip = 'OUT1';
      c.osc_ch1_gnd = 'GND';
      c.osc_ch2_tip = 'Q2C';
      c.osc_ch2_gnd = 'GND';
      break;
    case 10:
      c.awg_ch1_sig = 'IN-1';
      c.awg_ch1_gnd = 'GND';
      c.osc_ch1_tip = 'OUT-1';
      c.osc_ch1_gnd = 'GND';
      c.osc_ch2_tip = 'IN-1';
      c.osc_ch2_gnd = 'GND';
      break;
    default:
      break;
  }

  return c;
}

export function buildExamInitialState(examId: number): ExamInitialState {
  const q = EXAM_QUESTIONS.find((item) => item.id === examId) ?? EXAM_QUESTIONS[0];
  const recommended = q.recommendedSetup ?? {};
  const baseOsc = createDefaultOsc();
  const osc: OscilloscopeState = {
    ...baseOsc,
    ...(recommended.osc ?? {}),
    ch1: { ...baseOsc.ch1, ...(recommended.osc?.ch1 ?? {}) },
    ch2: { ...baseOsc.ch2, ...(recommended.osc?.ch2 ?? {}) },
  };
  const psu: PowerSupplyState = { ...createDefaultPsu(), ...(recommended.psu ?? {}) };
  const awg: SignalGenState = { ...createDefaultAwg(), ...(recommended.awg ?? {}) };

  if (q.boardMode === 'breadboard') {
    const preset = q.presetId ? BREADBOARD_PRESETS[q.presetId] : undefined;
    return {
      boardMode: q.boardMode,
      breadboardComponents: preset ? cloneComponents(preset.components) : [],
      pcbJumpers: {},
      pcbPots: {},
      connections: preset
        ? { ...createEmptyConnections(), ...preset.defaultConnections }
        : getExamAutoConnections(examId),
      psu,
      awg,
      osc,
      dmm: createDefaultDmm(),
    };
  }

  const board = PCB_BOARDS[q.boardMode];
  return {
    boardMode: q.boardMode,
    breadboardComponents: [],
    pcbJumpers: Object.fromEntries(board.jumpers.map((j) => [j.id, j.closed])),
    pcbPots: Object.fromEntries(board.potentiometers.map((p) => [p.id, p.wiper])),
    connections: getExamAutoConnections(examId),
    psu,
    awg,
    osc,
    dmm: createDefaultDmm(),
  };
}

/** 供测试等场景直接生成某题的完整 SimulationInput。 */
export function createExamSimulationInput(examId: number): SimulationInput {
  const init = buildExamInitialState(examId);
  return {
    mode: init.boardMode,
    breadboardComponents: cloneComponents(init.breadboardComponents),
    pcbBoard: init.boardMode === 'breadboard' ? undefined : PCB_BOARDS[init.boardMode],
    pcbJumpers: { ...init.pcbJumpers },
    pcbPots: { ...init.pcbPots },
    connections: { ...init.connections },
    psu: { ...init.psu },
    awg: { ...init.awg },
    osc: { ...init.osc, ch1: { ...init.osc.ch1 }, ch2: { ...init.osc.ch2 } },
    dmm: { ...init.dmm },
    enableSafetyChecks: true,
  };
}

/* ------------------------------------------------------------------ */
/* Store types                                                         */
/* ------------------------------------------------------------------ */

export interface LabStore extends ExamInitialState {
  activeLead: ProbeTargetId | null;
  activeTool: PlacementTool;
  selectedCompId: string | null;
  simResult: SimulationResult | null;
  isSimulating: boolean;
  simError: string | null;
  reqId: number;
  alerts: SafetyAlert[];
  psuCh1Current: number;
  psuCh2Current: number;
  dmmReading: number | null;
  dmmDisplay: string;
  dmmWarning: string | null;
  safetyChecksEnabled: boolean;
  currentExamId: number | null;
  examDrawerOpen: boolean;

  setBoardMode: (mode: WorkspaceMode) => void;
  selectExam: (examId: number) => void;
  loadPreset: (presetId: string) => void;
  loadExamPreset: () => void;
  resetExam: () => void;
  clearBoard: () => void;
  toggleExamDrawer: () => void;
  exportSnapshot: () => LabSnapshot;
  importSnapshot: (snapshot: LabSnapshot) => boolean;

  addComponent: (comp: BreadboardComponent) => void;
  updateComponent: (id: string, patch: Partial<BreadboardComponent>) => void;
  deleteComponent: (id: string) => void;
  selectComp: (id: string | null) => void;
  setActiveTool: (tool: PlacementTool) => void;
  setActiveLead: (lead: ProbeTargetId | null) => void;
  attachLeadToNode: (lead: ProbeTargetId, nodeId: string) => void;
  disconnectLead: (lead: ProbeTargetId) => void;

  toggleJumper: (id: string) => void;
  changePot: (id: string, wiper: number) => void;

  updatePsu: (patch: Partial<PowerSupplyState>) => void;
  updateAwg: (patch: Partial<SignalGenState>) => void;
  updateOsc: (patch: Partial<OscilloscopeState>) => void;
  setDmmMode: (mode: MultimeterState['mode']) => void;

  setSafetyChecksEnabled: (enabled: boolean) => void;
  autosetOscilloscope: () => void;
}

/* ------------------------------------------------------------------ */
/* Simulation plumbing: 80ms debounce + request ids                    */
/* ------------------------------------------------------------------ */

let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let worker: Worker | null = null;
let reqSeq = 0;

function buildSimulationInput(state: LabStore): SimulationInput {
  // Note: omit pcbBoard here because it contains buildSpiceElements() function
  // which cannot be structured-cloned across Worker.postMessage. spiceWorker
  // hydrates pcbBoard from PCB_BOARDS[mode].
  return {
    mode: state.boardMode,
    breadboardComponents: cloneComponents(state.breadboardComponents),
    pcbBoard: undefined,
    pcbJumpers: { ...state.pcbJumpers },
    pcbPots: { ...state.pcbPots },
    connections: { ...state.connections },
    psu: { ...state.psu },
    awg: { ...state.awg },
    osc: { ...state.osc, ch1: { ...state.osc.ch1 }, ch2: { ...state.osc.ch2 } },
    dmm: { ...state.dmm },
    enableSafetyChecks: state.safetyChecksEnabled,
  };
}

function applySimulationResult(result: SimulationResult): void {
  const state = useLabStore.getState();
  const alerts = Array.isArray(result.alerts) ? result.alerts : [];
  const psuCh1Current = Number.isFinite(result.psuCh1Current) ? result.psuCh1Current : 0;
  const psuCh2Current = Number.isFinite(result.psuCh2Current) ? result.psuCh2Current : 0;
  const limit1 = Math.max(0.001, state.psu.ch1CurrentLimit);
  const limit2 = Math.max(0.001, state.psu.ch2CurrentLimit);

  useLabStore.setState({
    simResult: result,
    isSimulating: false,
    simError: result.ok ? null : result.error ?? '仿真失败',
    alerts,
    psuCh1Current,
    psuCh2Current,
    dmmReading: result.dmmReading ?? null,
    dmmDisplay: result.dmmDisplay ?? '',
    dmmWarning: result.dmmWarning ?? null,
    psu: {
      ...state.psu,
      ch1MeasuredCurrent: psuCh1Current,
      ch2MeasuredCurrent: psuCh2Current,
      ch1CC: state.psu.outputOn && Math.abs(psuCh1Current) >= limit1,
      ch2CC: state.psu.outputOn && Math.abs(psuCh2Current) >= limit2,
    },
    dmm: {
      ...state.dmm,
      reading: result.dmmReading ?? null,
      displayText: result.dmmDisplay ?? '',
      warning: result.dmmWarning ?? null,
    },
  });
}

function ensureWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null;
  if (!worker) {
    worker = new Worker(new URL('../engine/spiceWorker.ts', import.meta.url), { type: 'module' });
    worker.addEventListener('message', (event: MessageEvent) => {
      const data = event.data as { id?: number; result?: SimulationResult } | undefined;
      if (!data || data.id !== useLabStore.getState().reqId) return; // 丢弃过期请求的结果
      if (data.result) applySimulationResult(data.result);
    });
    worker.addEventListener('error', (event: ErrorEvent) => {
      useLabStore.setState({ isSimulating: false, simError: event.message || '仿真 Worker 发生错误' });
    });
  }
  return worker;
}

function requestSimulation(): void {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    const state = useLabStore.getState();
    const reqId = ++reqSeq;
    useLabStore.setState({ reqId, isSimulating: true, simError: null });
    const w = ensureWorker();
    if (!w) return;
    try {
      w.postMessage({ id: reqId, payload: buildSimulationInput(state) });
    } catch (error) {
      useLabStore.setState({
        isSimulating: false,
        simError: error instanceof Error ? error.message : String(error),
      });
    }
  }, 80);
}

/* ------------------------------------------------------------------ */
/* Oscilloscope autoset helpers                                        */
/* ------------------------------------------------------------------ */

const VOLTS_DIV_STEPS = [0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5];
const TIME_DIV_STEPS = [
  200e-9, 500e-9, 1e-6, 2e-6, 5e-6, 10e-6, 20e-6, 50e-6, 100e-6, 200e-6, 500e-6,
  1e-3, 2e-3, 5e-3, 10e-3,
];

function pickStep(value: number, steps: number[]): number {
  for (const step of steps) {
    if (step >= value) return step;
  }
  return steps[steps.length - 1];
}

/* ------------------------------------------------------------------ */
/* Store                                                               */
/* ------------------------------------------------------------------ */

const firstExam = buildExamInitialState(1);

export const useLabStore = create<LabStore>()((set, get) => ({
  ...firstExam,
  activeLead: null,
  activeTool: { type: 'wire', color: '#f59e0b' },
  selectedCompId: null,
  simResult: null,
  isSimulating: false,
  simError: null,
  reqId: 0,
  alerts: [],
  psuCh1Current: 0,
  psuCh2Current: 0,
  dmmReading: null,
  dmmDisplay: '---',
  dmmWarning: null,
  safetyChecksEnabled: true,
  currentExamId: 1,
  examDrawerOpen: true,

  setBoardMode: (mode) => {
    if (get().boardMode === mode) return;
    const first = EXAM_QUESTIONS.find((q) => q.boardMode === mode);
    if (first) get().selectExam(first.id);
  },

  selectExam: (examId) => {
    const q = EXAM_QUESTIONS.find((item) => item.id === examId);
    if (!q) return;
    const init = buildExamInitialState(examId);
    set({
      ...init,
      currentExamId: examId,
      selectedCompId: null,
      activeLead: null,
      activeTool: { type: 'wire', color: '#f59e0b' },
      simResult: null,
      isSimulating: false,
      simError: null,
      alerts: [],
      psuCh1Current: 0,
      psuCh2Current: 0,
      dmmReading: null,
      dmmDisplay: init.dmm.displayText,
      dmmWarning: null,
    });
    requestSimulation();
  },

  loadPreset: (presetId) => {
    const preset = BREADBOARD_PRESETS[presetId];
    if (!preset) return;
    set((state) => ({
      ...state,
      boardMode: 'breadboard',
      breadboardComponents: cloneComponents(preset.components),
      connections: { ...createEmptyConnections(), ...preset.defaultConnections },
      selectedCompId: null,
      activeLead: null,
      activeTool: { type: 'wire', color: '#f59e0b' },
    }));
    requestSimulation();
  },

  loadExamPreset: () => {
    const id = get().currentExamId;
    if (id == null) return;
    const q = EXAM_QUESTIONS.find((item) => item.id === id);
    if (q?.presetId) get().loadPreset(q.presetId);
  },

  resetExam: () => {
    const id = get().currentExamId;
    if (id != null) get().selectExam(id);
  },

  clearBoard: () => {
    set((state) => ({
      ...state,
      breadboardComponents: [],
      connections: createEmptyConnections(),
      selectedCompId: null,
      activeLead: null,
      activeTool: { type: 'wire', color: '#f59e0b' },
    }));
    requestSimulation();
  },

  toggleExamDrawer: () => set((state) => ({ examDrawerOpen: !state.examDrawerOpen })),

  exportSnapshot: () => {
    const s = get();
    return {
      version: 1,
      savedAt: new Date().toISOString(),
      boardMode: s.boardMode,
      currentExamId: s.currentExamId,
      breadboardComponents: cloneComponents(s.breadboardComponents),
      pcbJumpers: { ...s.pcbJumpers },
      pcbPots: { ...s.pcbPots },
      connections: { ...s.connections },
      psu: { ...s.psu },
      awg: { ...s.awg },
      osc: {
        ...s.osc,
        ch1: { ...s.osc.ch1 },
        ch2: { ...s.osc.ch2 },
        cursor: s.osc.cursor ? { ...s.osc.cursor } : undefined,
      },
      dmm: { ...s.dmm },
    };
  },

  importSnapshot: (snapshot) => {
    if (!isValidLabSnapshot(snapshot)) return false;
    const defaultOsc = createDefaultOsc();
    set({
      boardMode: snapshot.boardMode,
      currentExamId: snapshot.currentExamId,
      breadboardComponents: cloneComponents(snapshot.breadboardComponents),
      pcbJumpers: { ...snapshot.pcbJumpers },
      pcbPots: { ...snapshot.pcbPots },
      connections: { ...snapshot.connections },
      psu: { ...snapshot.psu },
      awg: { ...snapshot.awg },
      osc: {
        ...defaultOsc,
        ...snapshot.osc,
        ch1: { ...defaultOsc.ch1, ...snapshot.osc.ch1 },
        ch2: { ...defaultOsc.ch2, ...snapshot.osc.ch2 },
        cursor: snapshot.osc.cursor ? { ...snapshot.osc.cursor } : defaultOsc.cursor,
      },
      dmm: { ...snapshot.dmm },
      selectedCompId: null,
      activeLead: null,
      activeTool: { type: 'wire', color: '#f59e0b' },
      simResult: null,
      isSimulating: false,
      simError: null,
      alerts: [],
      psuCh1Current: snapshot.psu.ch1MeasuredCurrent ?? 0,
      psuCh2Current: snapshot.psu.ch2MeasuredCurrent ?? 0,
      dmmReading: snapshot.dmm.reading ?? null,
      dmmDisplay: snapshot.dmm.displayText ?? '---',
      dmmWarning: snapshot.dmm.warning ?? null,
    });
    requestSimulation();
    return true;
  },

  addComponent: (comp) => {
    set((state) => ({ breadboardComponents: [...state.breadboardComponents, comp] }));
    requestSimulation();
  },
  updateComponent: (id, patch) => {
    set((state) => ({
      breadboardComponents: state.breadboardComponents.map((c) =>
        c.id === id ? { ...c, ...patch, pins: patch.pins ? [...patch.pins] : c.pins } : c,
      ),
    }));
    requestSimulation();
  },
  deleteComponent: (id) => {
    set((state) => ({
      breadboardComponents: state.breadboardComponents.filter((c) => c.id !== id),
      selectedCompId: state.selectedCompId === id ? null : state.selectedCompId,
    }));
    requestSimulation();
  },
  selectComp: (id) => set({ selectedCompId: id }),
  setActiveTool: (tool) => set({ activeTool: tool, activeLead: null }),
  setActiveLead: (lead) => set((state) => ({ activeLead: state.activeLead === lead ? null : lead })),
  attachLeadToNode: (lead, nodeId) => {
    set((state) => ({
      connections: { ...state.connections, [lead]: nodeId },
      activeLead: null,
    }));
    requestSimulation();
  },
  disconnectLead: (lead) => {
    set((state) => ({ connections: { ...state.connections, [lead]: null } }));
    requestSimulation();
  },

  toggleJumper: (id) => {
    set((state) => ({ pcbJumpers: { ...state.pcbJumpers, [id]: !state.pcbJumpers[id] } }));
    requestSimulation();
  },
  changePot: (id, wiper) => {
    set((state) => ({ pcbPots: { ...state.pcbPots, [id]: Math.max(0, Math.min(1, wiper)) } }));
    requestSimulation();
  },

  updatePsu: (patch) => {
    set((state) => ({ psu: { ...state.psu, ...patch } }));
    requestSimulation();
  },
  updateAwg: (patch) => {
    set((state) => ({ awg: { ...state.awg, ...patch } }));
    requestSimulation();
  },
  updateOsc: (patch) => {
    set((state) => {
      const prevCursor = state.osc.cursor ?? createDefaultOsc().cursor!;
      return {
        osc: {
          ...state.osc,
          ...patch,
          cursor: patch.cursor ? { ...prevCursor, ...patch.cursor } : prevCursor,
        },
      };
    });
    requestSimulation();
  },
  setDmmMode: (mode) => {
    set((state) => ({
      dmm: {
        ...state.dmm,
        mode,
        reading: null,
        displayText: mode === 'OFF' ? '---' : '',
        warning: null,
      },
    }));
    requestSimulation();
  },

  setSafetyChecksEnabled: (enabled) => {
    set({ safetyChecksEnabled: enabled });
    requestSimulation();
  },

  autosetOscilloscope: () => {
    const sim = get().simResult;
    if (!sim) return;
    const osc = get().osc;
    const v1 = sim.ch1Meas?.vpp > 0 ? pickStep(sim.ch1Meas.vpp / 5, VOLTS_DIV_STEPS) : osc.ch1.voltsPerDiv;
    const v2 = sim.ch2Meas?.vpp > 0 ? pickStep(sim.ch2Meas.vpp / 5, VOLTS_DIV_STEPS) : osc.ch2.voltsPerDiv;
    const freq = sim.ch1Meas?.freq ?? sim.ch2Meas?.freq ?? null;
    const timePerDiv = freq && freq > 0 ? pickStep(1 / (freq * 5), TIME_DIV_STEPS) : osc.timePerDiv;
    set({
      osc: {
        ...osc,
        timePerDiv,
        horizPosDiv: 0,
        ch1: { ...osc.ch1, voltsPerDiv: v1, positionDiv: 0 },
        ch2: { ...osc.ch2, voltsPerDiv: v2, positionDiv: 0 },
      },
    });
  },
}));

export default useLabStore;
