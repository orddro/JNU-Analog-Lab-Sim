import type {
  BreadboardComponent,
  InstrumentConnections,
  MultimeterState,
  OscilloscopeState,
  PcbBoardDefinition,
  PowerSupplyState,
  SignalGenState,
  WorkspaceMode,
} from '../types/lab';
import { SPICE_MODELS } from './spiceModels';

export interface SimulationInput {
  mode: WorkspaceMode;
  breadboardComponents: BreadboardComponent[];
  pcbBoard?: PcbBoardDefinition;
  pcbJumpers: Record<string, boolean>;
  pcbPots: Record<string, number>;
  connections: InstrumentConnections;
  psu: PowerSupplyState;
  awg: SignalGenState;
  osc: OscilloscopeState;
  dmm: MultimeterState;
  enableSafetyChecks?: boolean;
}

export interface ProbeNodes {
  ch1Tip: string | null;
  ch1Gnd: string | null;
  ch2Tip: string | null;
  ch2Gnd: string | null;
  dmmRed: string | null;
  dmmBlack: string | null;
}

export interface SimulationNetlists {
  dcNetlist: string;
  tranNetlist: string;
  ohmNetlist: string | null;
  nodeMap: Record<string, string>;
  gndSpiceNode: string;
  probeNodes: ProbeNodes;
  hasActiveCircuit: boolean;
}

/** All instrument lead ids that may appear in InstrumentConnections. */
const ALL_LEAD_IDS = [
  'psu_ch1_pos',
  'psu_ch1_neg',
  'psu_ch2_pos',
  'psu_ch2_neg',
  'psu_earth',
  'awg_ch1_sig',
  'awg_ch1_gnd',
  'osc_ch1_tip',
  'osc_ch1_gnd',
  'osc_ch2_tip',
  'osc_ch2_gnd',
  'dmm_red',
  'dmm_black',
];

const GROUND_LEAD_IDS = ['osc_ch1_gnd', 'osc_ch2_gnd', 'awg_ch1_gnd'];

const leadAnchor = (leadId: string): string => `@${leadId}`;

/**
 * 830-point breadboard connectivity.
 *   top+/top-/bot+/bot- are the four power rails,
 *   columns 1..63: rows a-e are one strip, rows f-j the other.
 */
export function getBreadboardNetName(holeId: string): string {
  const raw = String(holeId ?? '').trim();
  const low = raw.toLowerCase();
  if (low === 'top+' || low.startsWith('top+:')) return 'bb_top_pos';
  if (low === 'top-' || low.startsWith('top-:')) return 'bb_top_neg';
  if (low === 'bot+' || low.startsWith('bot+:') || low === 'bottom+' || low.startsWith('bottom+:')) return 'bb_bot_pos';
  if (low === 'bot-' || low.startsWith('bot-:') || low === 'bottom-' || low.startsWith('bottom-:')) return 'bb_bot_neg';

  const m = /^(\d+)([a-j])$/i.exec(raw);
  if (m) {
    const col = String(parseInt(m[1], 10));
    const row = m[2].toLowerCase();
    const half = row >= 'a' && row <= 'e' ? 't' : 'b';
    return `bb_col_${col}_${half}`;
  }

  let cleaned = raw.replace(/[^A-Za-z0-9_]/g, '_');
  if (!cleaned) cleaned = 'node';
  if (/^[0-9]/.test(cleaned)) cleaned = `n_${cleaned}`;
  return cleaned;
}

class UnionFind {
  private parent = new Map<string, string>();
  private rank = new Map<string, number>();

  add(x: string): void {
    if (!this.parent.has(x)) {
      this.parent.set(x, x);
      this.rank.set(x, 0);
    }
  }

  find(x: string): string {
    this.add(x);
    let root = x;
    while (this.parent.get(root) !== root) root = this.parent.get(root) as string;
    let cur = x;
    while (this.parent.get(cur) !== cur) {
      const next = this.parent.get(cur) as string;
      this.parent.set(cur, root);
      cur = next;
    }
    return root;
  }

  union(a: string, b: string): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra === rb) return;
    const rra = this.rank.get(ra) ?? 0;
    const rrb = this.rank.get(rb) ?? 0;
    if (rra < rrb) this.parent.set(ra, rb);
    else if (rra > rrb) this.parent.set(rb, ra);
    else {
      this.parent.set(rb, ra);
      this.rank.set(ra, rra + 1);
    }
  }

  keys(): string[] {
    return Array.from(this.parent.keys());
  }
}

interface ConnectivityContext {
  uf: UnionFind;
  resolveTarget: (value: string) => string;
  pinKey: (pin: string) => string;
  conflictLeads: string[];
}

/**
 * Build the electrical connectivity union-find from wires / jumpers /
 * instrument leads and apply the supply-reference grounding rules.
 */
function buildConnectivity(input: SimulationInput): ConnectivityContext {
  const uf = new UnionFind();
  uf.add('0');
  for (const lead of ALL_LEAD_IDS) uf.add(leadAnchor(lead));

  const board = input.mode === 'breadboard' ? undefined : input.pcbBoard;
  const testPoints = board?.testPoints ?? [];
  const tpById = new Map<string, (typeof testPoints)[number]>();
  const tpByName = new Map<string, (typeof testPoints)[number]>();
  const tpByLabel = new Map<string, (typeof testPoints)[number]>();
  for (const tp of testPoints) {
    tpById.set(tp.id, tp);
    tpByName.set(tp.nodeName, tp);
    if (tp.label) tpByLabel.set(tp.label, tp);
  }

  const resolveTarget = (value: string): string => {
    const v = String(value ?? '').trim();
    if (input.mode === 'breadboard') return getBreadboardNetName(v);
    const tp = tpById.get(v) ?? tpByName.get(v) ?? tpByLabel.get(v);
    return tp ? tp.nodeName : v;
  };
  const pinKey = (pin: string): string => resolveTarget(pin);

  // Instrument leads -> the board node they are clipped to.
  for (const [leadId, target] of Object.entries(input.connections ?? {})) {
    if (target === null || target === undefined || target === '') continue;
    const key = resolveTarget(target);
    uf.add(key);
    uf.union(leadAnchor(leadId), key);
  }

  // Breadboard components: register all pin nets; wires (and only wires) join them.
  for (const c of input.breadboardComponents ?? []) {
    const pins = (c.pins ?? []).map((p) => pinKey(p));
    for (const p of pins) uf.add(p);
    if (c.kind === 'wire' && pins.length > 1) {
      for (let i = 1; i < pins.length; i++) uf.union(pins[0], pins[i]);
    }
  }

  // PCB test point nets (jumpers are materialized inside board.buildSpiceElements
  // so load/feedback jumpers insert their series resistors instead of dead-shorting).
  if (board) {
    for (const tp of testPoints) uf.add(tp.nodeName);
  }

  // Supply reference: SERIES -> ch1_pos/ch2_neg are the common point (0);
  // INDEP -> ch1_neg is the reference (0).
  if (input.psu.mode === 'SERIES') {
    uf.union(leadAnchor('psu_ch1_pos'), '0');
    uf.union(leadAnchor('psu_ch2_neg'), '0');
  } else {
    uf.union(leadAnchor('psu_ch1_neg'), '0');
  }

  // PCB boards: a test point named GND (or 0) connected by an instrument
  // ground clip joins the SPICE reference node.
  if (board) {
    for (const tp of testPoints) {
      const namedGnd = tp.nodeName.toUpperCase() === 'GND' || tp.nodeName === '0' || tp.label?.toUpperCase() === 'GND';
      if (!namedGnd) continue;
      const touchedByGround = GROUND_LEAD_IDS.some((lead) => {
        const val = input.connections?.[lead];
        if (!val) return false;
        const r = uf.find(leadAnchor(lead));
        return r === uf.find(tp.nodeName) || val === tp.id || val === tp.nodeName;
      });
      if (touchedByGround) uf.union(tp.nodeName, '0');
    }
  }

  // Ground-clip conflict detection must happen before we (conditionally)
  // tie the clip to 0: a clip on a non-reference power terminal is a short.
  const nonGroundPower =
    input.psu.mode === 'SERIES'
      ? ['psu_ch1_neg', 'psu_ch2_pos']
      : ['psu_ch1_pos', 'psu_ch2_pos', 'psu_ch2_neg'];
  const conflictLeads: string[] = [];
  for (const lead of GROUND_LEAD_IDS) {
    if (!input.connections?.[lead]) continue;
    const lr = uf.find(leadAnchor(lead));
    if (nonGroundPower.some((id) => uf.find(leadAnchor(id)) === lr)) conflictLeads.push(lead);
  }

  // If a signal-generator / scope ground clip is used and does not conflict,
  // it is the same earth as the supply reference in the real lab.
  for (const lead of GROUND_LEAD_IDS) {
    if (input.connections?.[lead] && !conflictLeads.includes(lead)) uf.union(leadAnchor(lead), '0');
  }

  return { uf, resolveTarget, pinKey, conflictLeads };
}

/** Leads whose ground clip would short a non-reference supply rail. */
export function getGroundShortLeads(input: SimulationInput): string[] {
  return buildConnectivity(input).conflictLeads;
}

function sanitizeNodeName(raw: string): string {
  let s = String(raw ?? '').replace(/[^A-Za-z0-9_]/g, '_');
  if (!s) s = 'node';
  if (/^[0-9]/.test(s)) s = `n_${s}`;
  return s;
}

function safeElementId(id: string): string {
  return String(id ?? 'x').replace(/[^A-Za-z0-9_]/g, '_') || 'x';
}

function fmt(value: number | undefined, fallback = 0): string {
  const v = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return String(v);
}

function buildNodeNames(uf: UnionFind): { rootNames: Map<string, string>; names: string[] } {
  const groups = new Map<string, string[]>();
  for (const k of uf.keys()) {
    const r = uf.find(k);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r)!.push(k);
  }
  const rootZero = uf.find('0');
  const rootNames = new Map<string, string>();
  const used = new Set<string>(['0']);
  const all: string[] = [];

  for (const [root, members] of groups) {
    if (root === rootZero) {
      rootNames.set(root, '0');
      continue;
    }
    const anchors = members
      .filter((k) => k.startsWith('@'))
      .map((k) => k.slice(1))
      .filter((s) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(s));
    const ordinary = members.filter((k) => !k.startsWith('@'));
    const candidates = (anchors.length ? anchors : ordinary).slice().sort((a, b) => {
      if (a.length !== b.length) return a.length - b.length;
      return a < b ? -1 : a > b ? 1 : 0;
    });
    const base = sanitizeNodeName(candidates[0] ?? 'node');
    let name = base;
    let i = 2;
    while (used.has(name)) name = `${base}_${i++}`;
    used.add(name);
    rootNames.set(root, name);
    all.push(name);
  }
  return { rootNames, names: all };
}

/**
 * Build all simulation netlists for the current workspace state.
 */
export function buildSimulationNetlists(input: SimulationInput): SimulationNetlists {
  const conn = buildConnectivity(input);
  const { uf } = conn;
  const { rootNames, names: groupNames } = buildNodeNames(uf);
  const finalName = (key: string): string => rootNames.get(uf.find(key)) ?? sanitizeNodeName(key);

  // ---------- node map / probe nodes ----------
  const nodeMap: Record<string, string> = {};
  for (const k of uf.keys()) {
    const pub = k.startsWith('@') ? k.slice(1) : k;
    nodeMap[pub] = finalName(k);
  }
  for (const c of input.breadboardComponents ?? []) {
    for (const p of c.pins ?? []) nodeMap[p] = finalName(conn.pinKey(p));
  }
  for (const [, v] of Object.entries(input.connections ?? {})) {
    if (v !== null && v !== undefined && v !== '') nodeMap[v] = finalName(conn.resolveTarget(v));
  }
  const board = input.mode === 'breadboard' ? undefined : input.pcbBoard;
  for (const tp of board?.testPoints ?? []) {
    nodeMap[tp.id] = finalName(tp.nodeName);
    nodeMap[tp.nodeName] = finalName(tp.nodeName);
    if (tp.label) nodeMap[tp.label] = finalName(tp.nodeName);
  }

  const probeOf = (lead: string): string | null => {
    const v = input.connections?.[lead];
    if (v === null || v === undefined || v === '') return null;
    return finalName(conn.resolveTarget(v));
  };
  const probeNodes: ProbeNodes = {
    ch1Tip: probeOf('osc_ch1_tip'),
    ch1Gnd: probeOf('osc_ch1_gnd'),
    ch2Tip: probeOf('osc_ch2_tip'),
    ch2Gnd: probeOf('osc_ch2_gnd'),
    dmmRed: probeOf('dmm_red'),
    dmmBlack: probeOf('dmm_black'),
  };

  // ---------- core circuit elements (breadboard components) ----------
  const coreElements: string[] = [];
  const extraTopNodes = new Set<string>();

  // Count endpoints per net so an op-amp unit is only instantiated when
  // its output pin actually reaches another element / lead.
  const endpointSets = new Map<string, Set<string>>();
  const addEndpoint = (key: string, tag: string): void => {
    const r = uf.find(key);
    if (!endpointSets.has(r)) endpointSets.set(r, new Set());
    endpointSets.get(r)!.add(tag);
  };
  for (const c of input.breadboardComponents ?? []) {
    (c.pins ?? []).forEach((p, i) => addEndpoint(conn.pinKey(p), `c:${c.id}:${i}`));
  }
  for (const [lead, v] of Object.entries(input.connections ?? {})) {
    if (v !== null && v !== undefined && v !== '') addEndpoint(conn.resolveTarget(v), `l:${lead}`);
  }
  const outputIsConnected = (pin: string): boolean => {
    const set = endpointSets.get(uf.find(conn.pinKey(pin)));
    return !!set && set.size > 1;
  };

  for (const c of input.breadboardComponents ?? []) {
    if (c.kind === 'wire') continue;
    const id = safeElementId(c.id);
    const p = (c.pins ?? []).map((x) => finalName(conn.pinKey(x)));

    switch (c.kind) {
      case 'resistor': {
        if (p.length >= 2) coreElements.push(`R_${id} ${p[0]} ${p[1]} ${fmt(c.value, 1000)}`);
        break;
      }
      case 'potentiometer': {
        if (p.length >= 3) {
          const total = typeof c.value === 'number' && Number.isFinite(c.value) ? c.value : 10000;
          const w = Math.min(1, Math.max(0, typeof c.wiper === 'number' ? c.wiper : 0.5));
          const rA = Math.max(1, total * w);
          const rB = Math.max(1, total * (1 - w));
          coreElements.push(`R_${id}_a ${p[0]} ${p[1]} ${fmt(rA, 1)}`);
          coreElements.push(`R_${id}_b ${p[1]} ${p[2]} ${fmt(rB, 1)}`);
        }
        break;
      }
      case 'capacitor':
      case 'electrolytic': {
        if (p.length >= 2) coreElements.push(`C_${id} ${p[0]} ${p[1]} ${fmt(c.value, 1e-6)}`);
        break;
      }
      case 'bjt_2n3904': {
        // pins are [E, B, C] (TO-92, flat face towards you, left to right E-B-C)
        // SPICE BJT order is C B E.
        if (p.length >= 3) {
          const model = /(?:^|[_-])b$/i.test(c.id) || /2N3904B/i.test(c.label ?? '') ? 'Q2N3904_B' : 'Q2N3904';
          coreElements.push(`Q_${id} ${p[2]} ${p[1]} ${p[0]} ${model}`);
        }
        break;
      }
      case 'zener_5v6':
      case 'zener_6v2': {
        if (p.length >= 2) {
          const model = c.kind === 'zener_5v6' ? 'D1N4734A' : 'D1N4735A';
          coreElements.push(`D_${id} ${p[0]} ${p[1]} ${model}`);
        }
        break;
      }
      case 'opamp_lm324':
      case 'opamp_tl084': {
        const model = c.kind === 'opamp_lm324' ? 'LM324_UNIT' : 'TL084_UNIT';
        if (p.length >= 14) {
          const vcc = p[3];
          const vee = p[10];
          const units = [
            { n: 1, inp: p[2], inm: p[1], out: p[0] },
            { n: 2, inp: p[4], inm: p[5], out: p[6] },
            { n: 3, inp: p[9], inm: p[8], out: p[7] },
            { n: 4, inp: p[11], inm: p[12], out: p[13] },
          ];
          for (const u of units) {
            if (outputIsConnected(c.pins[u.n === 1 ? 0 : u.n === 2 ? 6 : u.n === 3 ? 7 : 13])) {
              coreElements.push(`X_${id}_u${u.n} ${u.inp} ${u.inm} ${vcc} ${vee} ${u.out} ${model}`);
            }
          }
        } else if (p.length >= 5) {
          // Simplified 5-pin format: [inp, inm, vcc, vee, out]
          if (outputIsConnected(c.pins[4])) {
            coreElements.push(`X_${id}_u1 ${p[0]} ${p[1]} ${p[2]} ${p[3]} ${p[4]} ${model}`);
          }
        }
        break;
      }
      default:
        break;
    }
  }

  // ---------- PCB board elements ----------
  if (board?.buildSpiceElements) {
    const jumperState: Record<string, boolean> = {};
    for (const j of board.jumpers ?? []) {
      jumperState[j.id] = input.pcbJumpers?.[j.id] ?? j.closed;
    }
    const potState: Record<string, number> = {};
    for (const p of board.potentiometers ?? []) {
      potState[p.id] = input.pcbPots?.[p.id] ?? p.wiper;
    }
    const rawLines = board.buildSpiceElements({ jumpers: jumperState, pots: potState });
    const mapPcbNode = (tok: string): string => {
      const t = tok.trim();
      if (!t || t === '0' || t.toUpperCase() === 'GND') return '0';
      const resolved = conn.resolveTarget(t);
      const mapped = rootNames.get(uf.find(resolved));
      if (mapped) return mapped;
      const clean = sanitizeNodeName(resolved);
      if (clean !== '0') extraTopNodes.add(clean);
      return clean;
    };
    for (const raw of rawLines) {
      const line = raw.trim();
      if (!line || line.startsWith('*')) continue;
      if (line.startsWith('.')) {
        coreElements.push(line);
        continue;
      }
      const tokens = line.split(/\s+/);
      if (tokens.length < 4) {
        coreElements.push(line);
        continue;
      }
      const prefix = tokens[0][0].toUpperCase();
      let nodeCount = 2;
      if (prefix === 'Q') nodeCount = 3;
      else if (prefix === 'M' || prefix === 'E' || prefix === 'G') nodeCount = 4;
      else if (prefix === 'X') nodeCount = tokens.length - 2;
      const rewritten = [tokens[0]];
      for (let i = 1; i < tokens.length; i++) {
        if (i <= nodeCount) rewritten.push(mapPcbNode(tokens[i]));
        else rewritten.push(tokens[i]);
      }
      coreElements.push(rewritten.join(' '));
    }
  }

  const hasLM324 = (input.breadboardComponents ?? []).some((c) => c.kind === 'opamp_lm324');
  const hasExternalSignal = !!input.awg?.ch1Enabled;

  // ---------- power supply and signal generator ----------
  const sourceElements: string[] = [];
  const psu = input.psu;
  const psuLive = !!(psu.powerOn && psu.outputOn);
  if (psuLive) {
    if (psu.mode === 'SERIES') {
      sourceElements.push(`Vpsu2 ${finalName(leadAnchor('psu_ch2_pos'))} 0 DC ${fmt(psu.ch2Voltage, 0)}`);
      sourceElements.push(`Vpsu1 0 ${finalName(leadAnchor('psu_ch1_neg'))} DC ${fmt(psu.ch1Voltage, 0)}`);
    } else {
      sourceElements.push(
        `Vpsu1 ${finalName(leadAnchor('psu_ch1_pos'))} ${finalName(leadAnchor('psu_ch1_neg'))} DC ${fmt(psu.ch1Voltage, 0)}`,
      );
      sourceElements.push(
        `Vpsu2 ${finalName(leadAnchor('psu_ch2_pos'))} ${finalName(leadAnchor('psu_ch2_neg'))} DC ${fmt(psu.ch2Voltage, 0)}`,
      );
    }
  } else {
    for (const term of ['psu_ch1_pos', 'psu_ch1_neg', 'psu_ch2_pos', 'psu_ch2_neg']) {
      const nn = finalName(leadAnchor(term));
      if (nn !== '0') sourceElements.push(`R_psu_leak_${term} ${nn} 0 100Meg`);
    }
  }

  if (input.awg?.ch1Enabled) {
    const gnd = finalName(leadAnchor('awg_ch1_gnd'));
    const sig = finalName(leadAnchor('awg_ch1_sig'));
    const freq = Math.max(1e-9, Number.isFinite(input.awg.frequency) ? input.awg.frequency : 1000);
    const ampPeak = (Number.isFinite(input.awg.amplitudeVpp) ? input.awg.amplitudeVpp : 1) / 2;
    const offset = Number.isFinite(input.awg.offset) ? input.awg.offset : 0;
    const rs = input.awg.loadMode === '50OHM' ? 50 : 1;
    let waveExpr: string;
    if (input.awg.waveform === 'SQUARE') {
      const period = 1 / freq;
      const tr = period * 0.005;
      const pw = period * 0.495;
      waveExpr = `PULSE(${offset - ampPeak} ${offset + ampPeak} 0 ${tr} ${tr} ${pw} ${period})`;
    } else {
      waveExpr = `SIN(${offset} ${ampPeak} ${freq})`;
    }
    const drv = '__awg1_drv';
    extraTopNodes.add(drv);
    sourceElements.push(`V_awg1 ${drv} ${gnd} ${waveExpr}`);
    sourceElements.push(`R_awg1 ${sig} ${drv} ${rs}`);
  }

  // ---------- gmin: one 1G resistor from every non-ground node to 0 ----------
  const gminElements: string[] = [];
  const allTopNames = new Set<string>(groupNames.filter((n) => n !== '0'));
  for (const n of extraTopNodes) allTopNames.add(n);
  for (const n of allTopNames) gminElements.push(`R_gmin_${n} ${n} 0 1G`);

  // ---------- analysis commands ----------
  const span = Math.max(1e-9, (input.osc?.timePerDiv || 1e-3) * 10);
  let tStart = 0;
  let tStop = span;
  const tStep = span / 360;
  const needsKick = hasLM324 && !hasExternalSignal;
  if (needsKick) {
    tStart = span * 0.5;
    tStop = tStart + span;
  }
  const tranExtras: string[] = [];
  if (needsKick) {
    const candidates = Array.from(allTopNames)
      .filter((n) => !/^(psu_|awg_|__awg)/.test(n) && !/^psu_ch/.test(n))
      .sort();
    for (let i = 0; i < Math.min(2, candidates.length); i++) {
      tranExtras.push(`.ic V(${candidates[i]}) = ${i % 2 === 0 ? '0.01' : '-0.01'}`);
    }
  }
  const tranCommand = needsKick
    ? `.tran ${tStep} ${tStop} ${tStart} uic`
    : `.tran ${tStep} ${tStop} ${tStart}`;

  const assemble = (title: string, body: string[], analyses: string[]): string => {
    const lines = [title, SPICE_MODELS.trim(), ...body, ...analyses, '.end'];
    return lines.join('\n') + '\n';
  };

  const mainBody = [...coreElements, ...sourceElements, ...gminElements];
  const dcNetlist = assemble('Analog Lab Sim - DC Operating Point', mainBody, ['.op']);
  const tranNetlist = assemble('Analog Lab Sim - Transient Analysis', mainBody, [...tranExtras, tranCommand]);

  // ---------- ohmmeter netlist ----------
  let ohmNetlist: string | null = null;
  const dmm = input.dmm;
  const wantOhm = dmm.mode === 'OHM' && (!psu.powerOn || !psu.outputOn);
  if (wantOhm && probeNodes.dmmRed && probeNodes.dmmBlack && probeNodes.dmmRed !== probeNodes.dmmBlack) {
    const ohmBody = [
      ...coreElements,
      ...gminElements,
      `V_dmm_test ${probeNodes.dmmRed} ${probeNodes.dmmBlack} DC 0.1`,
    ];
    ohmNetlist = assemble('Analog Lab Sim - Ohmmeter', ohmBody, ['.op']);
  }

  const hasActiveCircuit =
    (input.breadboardComponents ?? []).some((c) => c.kind !== 'wire') || (board?.buildSpiceElements ? true : false);

  return {
    dcNetlist,
    tranNetlist,
    ohmNetlist,
    nodeMap,
    gndSpiceNode: '0',
    probeNodes,
    hasActiveCircuit,
  };
}

export default buildSimulationNetlists;
