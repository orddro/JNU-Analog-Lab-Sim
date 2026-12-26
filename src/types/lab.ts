export type WorkspaceMode =
  | 'breadboard'
  | 'pcb-exp1'
  | 'pcb-exp2'
  | 'pcb-exp6'
  | 'pcb-exp8';

export type ComponentKind =
  | 'resistor'
  | 'potentiometer'
  | 'capacitor'
  | 'electrolytic'
  | 'bjt_2n3904'
  | 'opamp_lm324'
  | 'opamp_tl084'
  | 'zener_5v6'
  | 'zener_6v2'
  | 'wire';

export interface BreadboardComponent {
  id: string;
  kind: ComponentKind;
  label: string;
  /** Pin hole IDs on 830-tie breadboard, e.g. ['14e', '16e', '18e'] or ['top+', '10a'] */
  pins: string[];
  /** Primary numeric value: Ohms for R/Pot, Farads for C */
  value?: number;
  /** Potentiometer wiper ratio 0..1 */
  wiper?: number;
  /** Wire color hex */
  color?: string;
}

export interface PcbTestPoint {
  id: string;
  label: string;
  nodeName: string;
  x: number; // percentage 0..100
  y: number; // percentage 0..100
  kind: 'power' | 'gnd' | 'input' | 'output' | 'test';
  description?: string;
}

export interface PcbJumper {
  id: string;
  label: string;
  description: string;
  closed: boolean;
  x: number;
  y: number;
  nodeA: string;
  nodeB: string;
}

export interface PcbPotentiometer {
  id: string;
  label: string;
  description: string;
  resistance: number; // total ohms
  wiper: number; // 0..1
  x: number;
  y: number;
}

export interface PcbVisualResistor {
  ref: string;
  x1: number; // percentage 0..100
  y1: number;
  x2: number;
  y2: number;
  /** SPICE node name at pad 1 (clickable for DMM / probe measurement) */
  nodeA: string;
  /** SPICE node name at pad 2 (clickable for DMM / probe measurement) */
  nodeB: string;
  resistance?: number;
  isFuse?: boolean;
  labelPos?: 'left' | 'right' | 'top' | 'bottom';
}

export interface PcbVisualCapacitor {
  ref: string;
  x: number;
  y: number;
  kind: 'electrolytic' | 'film';
  labelPos?: 'left' | 'right' | 'top' | 'bottom';
}

export interface PcbVisualTransistor {
  ref: string;
  x: number;
  y: number;
  labelPos?: 'left' | 'right' | 'top' | 'bottom';
}

export interface PcbVisualIc {
  ref: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PcbVisualLed {
  ref: string;
  x: number;
  y: number;
  color: 'green' | 'red';
}

export interface PcbVisualOpAmpSymbol {
  x: number;
  y: number;
  /** Default points right; true points left */
  flip?: boolean;
  /** Whether '+' input is on top (default false: '-' on top, '+' on bottom) */
  plusTop?: boolean;
  label?: string;
}

export interface PcbVisualLayout {
  boardTitleCn: string;
  boardSubtitleEn: string;
  aspectRatio: string;
  /** White silkscreen schematic polylines in 0..1000 x 0..1000 SVG coordinate space */
  traces: string[];
  resistors: PcbVisualResistor[];
  capacitors?: PcbVisualCapacitor[];
  transistors?: PcbVisualTransistor[];
  ics?: PcbVisualIc[];
  leds?: PcbVisualLed[];
  opAmpSymbols?: PcbVisualOpAmpSymbol[];
  sectionLabels?: Array<{ text: string; x: number; y: number }>;
}

export interface PcbBoardDefinition {
  id: Exclude<WorkspaceMode, 'breadboard'>;
  title: string;
  subtitle: string;
  examQuestions: number[];
  boardColor: string;
  icLabel?: string;
  testPoints: PcbTestPoint[];
  jumpers: PcbJumper[];
  potentiometers: PcbPotentiometer[];
  /** Optional photorealistic schematic-style PCB visual layout with clickable resistor pads */
  visualLayout?: PcbVisualLayout;
  /** Passive resistors readable by DMM in Ohm mode (key: "nodeA|nodeB" or component ref) */
  measurableResistors: Array<{
    ref: string;
    nodeA: string;
    nodeB: string;
    resistance: number;
    label: string;
  }>;
  /** Generates SPICE sub-netlist body given current jumper/pot states and external connections */
  buildSpiceElements: (state: {
    jumpers: Record<string, boolean>;
    pots: Record<string, number>;
  }) => string[];
}

export type ProbeTargetId =
  | 'psu_ch1_pos'
  | 'psu_ch1_neg'
  | 'psu_ch2_pos'
  | 'psu_ch2_neg'
  | 'psu_earth'
  | 'awg_ch1_sig'
  | 'awg_ch1_gnd'
  | 'osc_ch1_tip'
  | 'osc_ch1_gnd'
  | 'osc_ch2_tip'
  | 'osc_ch2_gnd'
  | 'dmm_red'
  | 'dmm_black';

export interface InstrumentConnections {
  /** Maps instrument lead ID to board node ID (breadboard hole ID or PCB testPoint ID) */
  [leadId: string]: string | null;
}

export interface PowerSupplyState {
  powerOn: boolean;
  outputOn: boolean;
  mode: 'INDEP' | 'SERIES';
  ch1Voltage: number; // 0..30V
  ch1CurrentLimit: number; // 0.05..3A
  ch2Voltage: number; // 0..30V
  ch2CurrentLimit: number; // 0.05..3A
  /** Measured values from simulation */
  ch1MeasuredCurrent: number;
  ch2MeasuredCurrent: number;
  ch1CC: boolean;
  ch2CC: boolean;
}

export interface SignalGenState {
  ch1Enabled: boolean;
  waveform: 'SINE' | 'SQUARE';
  frequency: number; // Hz, 1 .. 5e6
  amplitudeVpp: number; // Vpp, 0.001 .. 10
  offset: number; // V, -5 .. 5
  loadMode: 'HIGHZ' | '50OHM';
}

export interface OscChannelState {
  enabled: boolean;
  coupling: 'DC' | 'AC' | 'GND';
  voltsPerDiv: number; // 0.002 .. 5
  positionDiv: number; // -4 .. 4
}

export interface OscCursorState {
  mode: 'OFF' | 'VOLTAGE' | 'TIME';
  source: 'CH1' | 'CH2';
  /** Cursor A position in grid divisions (-4..4 for VOLTAGE, -5..5 for TIME) */
  aDiv: number;
  /** Cursor B position in grid divisions (-4..4 for VOLTAGE, -5..5 for TIME) */
  bDiv: number;
}

export interface OscilloscopeState {
  running: boolean;
  timePerDiv: number; // 200e-9 .. 10e-3
  horizPosDiv: number; // -5 .. 5
  xyMode: boolean;
  measureEnabled: boolean;
  triggerSource: 'CH1' | 'CH2';
  triggerSlope: 'RISING' | 'FALLING';
  triggerLevel: number; // Volts
  ch1: OscChannelState;
  ch2: OscChannelState;
  cursor?: OscCursorState;
}

export interface MultimeterState {
  mode: 'OFF' | 'DCV' | 'OHM';
  reading: number | null; // Volts or Ohms, null for OL/open
  displayText: string;
  warning?: string | null;
}

export interface SafetyAlert {
  id: string;
  severity: 'error' | 'warning' | 'info';
  title: string;
  message: string;
}

export interface ChannelMeasurements {
  vpp: number;
  vmax: number;
  vmin: number;
  vavg: number;
  freq: number | null;
  period: number | null;
}

export interface SimulationResult {
  ok: boolean;
  error?: string;
  timestamp: number;
  /** DC operating point node voltages keyed by SPICE node name */
  dcNodes: Record<string, number>;
  /** Transient time axis (seconds) */
  time: number[];
  /** CH1 waveform (Volts, already relative to probe GND) */
  ch1Wave: number[];
  /** CH2 waveform (Volts, already relative to probe GND) */
  ch2Wave: number[];
  ch1Meas: ChannelMeasurements;
  ch2Meas: ChannelMeasurements;
  psuCh1Current: number;
  psuCh2Current: number;
  dmmReading: number | null;
  dmmDisplay: string;
  dmmWarning: string | null;
  alerts: SafetyAlert[];
}

export interface ExamQuestionSpec {
  id: number;
  title: string;
  boardMode: WorkspaceMode;
  presetId?: string;
  summary: string;
  targets: string[];
  tips: string[];
  recommendedSetup: {
    psu?: Partial<PowerSupplyState>;
    awg?: Partial<SignalGenState>;
    osc?: Partial<OscilloscopeState>;
  };
}
