import { EXAM_QUESTIONS, PCB_BOARDS } from './src/boards';
import { buildSimulationNetlists, type SimulationInput } from './src/engine/netlistBuilder';
import { runLabSimulation } from './src/engine/simRunner';
import type { BreadboardComponent } from './src/types/lab';

function sp(v: string): number {
  const m = /^([+-]?[\d.]+)([a-zA-Z]*)$/.exec(v);
  if (!m) return Number(v);
  const n = Number(m[1]);
  const suf = m[2].toLowerCase();
  if (suf === 'k') return n * 1e3;
  if (suf === 'm') return n * 1e-3;
  if (suf === 'u') return n * 1e-6;
  if (suf === 'n') return n * 1e-9;
  if (suf === 'p') return n * 1e-12;
  return n;
}

export function toBreadboardFromSpice(lines: string[]): BreadboardComponent[] {
  const out: BreadboardComponent[] = [];
  let seq = 0;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('*') || line.startsWith('.')) continue;
    const t = line.split(/\s+/);
    const name = t[0];
    const n = t.length;
    if (name.match(/^R/i) && n >= 4) {
      out.push({ id: `p_${seq++}_${name}`, kind: 'resistor', label: name, pins: [t[1], t[2]], value: sp(t[3]) });
    } else if (name.match(/^C/i) && n >= 4) {
      out.push({ id: `p_${seq++}_${name}`, kind: 'capacitor', label: name, pins: [t[1], t[2]], value: sp(t[3]) });
    } else if (name.match(/^Q/i) && n >= 5) {
      const isB = /2N3904[_-]?B/i.test(t[4]) || /2N3904B/i.test(t[4]);
      out.push({ id: `p_${seq++}_${name}`, kind: 'bjt_2n3904', label: isB ? '2N3904B' : t[4], pins: [t[3], t[2], t[1]] });
    } else if (name.match(/^D/i) && n >= 5 && /D1N4735/.test(t[4])) {
      out.push({ id: `p_${seq++}_${name}`, kind: 'zener_6v2', label: t[4], pins: [t[1], t[2]] });
    } else if (name.match(/^D/i) && n >= 5 && /D1N4734/.test(t[4])) {
      out.push({ id: `p_${seq++}_${name}`, kind: 'zener_5v6', label: t[4], pins: [t[1], t[2]] });
    } else if (name.match(/^D/i) && n >= 4) {
      // D_FUSE -> approximate with series resistor, try 50 ohm
      out.push({ id: `p_${seq++}_${name}`, kind: 'resistor', label: name, pins: [t[1], t[2]], value: 50 });
    } else if (name.startsWith('X') && n >= 7) {
      const kind = /LM324/i.test(t[6]) ? 'opamp_lm324' : 'opamp_tl084';
      out.push({ id: `p_${seq++}_${name}`, kind, label: name, pins: [t[1], t[2], t[3], t[4], t[5]] });
    } else {
      console.log('SKIP', line);
    }
  }
  return out;
}

function inputFor(qid: number): SimulationInput {
  const q = EXAM_QUESTIONS.find((x) => x.id === qid)!;
  const b: any = (PCB_BOARDS as any)[q.boardMode];
  const jumpers: Record<string, boolean> = {};
  b.jumpers.forEach((j: any) => (jumpers[j.id] = j.closed));
  const pots: Record<string, number> = {};
  b.potentiometers.forEach((p: any) => (pots[p.id] = p.wiper));
  const rec = q.recommendedSetup as any;
  const osc0: any = { running: true, timePerDiv: 1e-3, horizPosDiv: 0, xyMode: false, measureEnabled: true, triggerSource: 'CH1', triggerSlope: 'RISING', triggerLevel: 0, ch1: { enabled: true, coupling: 'DC', voltsPerDiv: 1, positionDiv: 0 }, ch2: { enabled: true, coupling: 'DC', voltsPerDiv: 1, positionDiv: 0 } };
  const osc = { ...osc0, ...(rec.osc ?? {}), ch1: { ...osc0.ch1, ...(rec.osc?.ch1 ?? {}) }, ch2: { ...osc0.ch2, ...(rec.osc?.ch2 ?? {}) } };
  const psu0: any = { powerOn: false, outputOn: false, mode: 'INDEP', ch1Voltage: 0, ch1CurrentLimit: 1, ch2Voltage: 0, ch2CurrentLimit: 1, ch1MeasuredCurrent: 0, ch2MeasuredCurrent: 0, ch1CC: false, ch2CC: false };
  const awg0: any = { ch1Enabled: false, waveform: 'SINE', frequency: 1000, amplitudeVpp: 1, offset: 0, loadMode: 'HIGHZ' };
  const comps = toBreadboardFromSpice(b.buildSpiceElements({ jumpers, pots }));
  console.log('q', qid, 'comps', comps.length, 'kinds', [...new Set(comps.map((c) => c.kind))]);
  const conn: any = { psu_ch1_pos: 'VCC_IN', psu_ch1_neg: 'GND', psu_ch2_pos: null, psu_ch2_neg: null, psu_earth: null,
    awg_ch1_sig: 'IN', awg_ch1_gnd: 'GND', osc_ch1_tip: 'OUT2', osc_ch1_gnd: 'GND', osc_ch2_tip: 'IN', osc_ch2_gnd: 'GND',
    dmm_red: null, dmm_black: null };
  return {
    mode: q.boardMode, breadboardComponents: comps, pcbBoard: b, pcbJumpers: jumpers, pcbPots: pots,
    connections: conn, psu: { ...psu0, ...(rec.psu ?? {}) }, awg: { ...awg0, ...(rec.awg ?? {}) }, osc,
    dmm: { mode: 'OFF', reading: null, displayText: '', warning: null }, enableSafetyChecks: true,
  };
}

const q = Number(process.argv[2] ?? 5);
const inp = inputFor(q);
const nets = buildSimulationNetlists(inp);
console.log('hasActive', nets.hasActiveCircuit, 'dcNet length', nets.dcNetlist.length, 'contains R1', nets.dcNetlist.includes('R1 '));
const r = await runLabSimulation(inp);
console.log('ok', r.ok, 'err', r.error, 'alerts', r.alerts.map(a => a.id + ':' + a.severity));
console.log('dc count', Object.keys(r.dcNodes).length, 'top', Object.entries(r.dcNodes).slice(0, 40));
console.log('ch1', r.ch1Meas, 'ch2', r.ch2Meas);
