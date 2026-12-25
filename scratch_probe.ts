import { runLabSimulation } from './src/engine/simRunner';
import { BREADBOARD_PRESETS, EXAM_QUESTIONS, PCB_BOARDS } from './src/boards/index';
import { buildSimulationNetlists, type SimulationInput } from './src/engine/netlistBuilder';
import type { MultimeterState, OscilloscopeState, PowerSupplyState, SignalGenState } from './src/types/lab';

const psu0: PowerSupplyState = { powerOn: false, outputOn: false, mode: 'INDEP', ch1Voltage: 12, ch1CurrentLimit: 0.05, ch2Voltage: 12, ch2CurrentLimit: 0.05, ch1MeasuredCurrent: 0, ch2MeasuredCurrent: 0, ch1CC: false, ch2CC: false };
const awg0: SignalGenState = { ch1Enabled: false, waveform: 'SINE', frequency: 1000, amplitudeVpp: 0.01, offset: 0, loadMode: 'HIGHZ' };
const osc0: OscilloscopeState = { running: true, timePerDiv: 0.0002, horizPosDiv: 0, xyMode: false, measureEnabled: true, triggerSource: 'CH1', triggerSlope: 'RISING', triggerLevel: 0, ch1: { enabled: true, coupling: 'DC', voltsPerDiv: 1, positionDiv: 0 }, ch2: { enabled: true, coupling: 'DC', voltsPerDiv: 1, positionDiv: 0 } };
const dmm0: MultimeterState = { mode: 'OFF', reading: null, displayText: '', warning: null };

function mk(qid: number): SimulationInput {
 const q = EXAM_QUESTIONS.find(x => x.id === qid)!;
 const r = q.recommendedSetup;
 const psu = { ...psu0, ...(r.psu ?? {}) } as PowerSupplyState;
 const awg = { ...awg0, ...(r.awg ?? {}) } as SignalGenState;
 const osc = { ...osc0, ...(r.osc ?? {}), ch1: { ...osc0.ch1, ...(r.osc?.ch1 ?? {}) }, ch2: { ...osc0.ch2, ...(r.osc?.ch2 ?? {}) } } as OscilloscopeState;
 if (q.boardMode === 'breadboard') {
   const p = BREADBOARD_PRESETS[q.presetId!];
   return { mode: 'breadboard', breadboardComponents: p.components, pcbJumpers: {}, pcbPots: {}, connections: p.defaultConnections, psu, awg, osc, dmm: { ...dmm0 }, enableSafetyChecks: true };
 }
 const board = PCB_BOARDS[q.boardMode];
 const jumpers: Record<string,boolean> = {}; for (const j of board.jumpers) jumpers[j.id]=j.closed;
 const pots: Record<string,number> = {}; for (const p of board.potentiometers) pots[p.id]=p.wiper;
 const conn: any = { psu_ch1_pos:'GND', psu_ch1_neg:'VCC_NEG', psu_ch2_pos:'VCC_POS', psu_ch2_neg:'GND', psu_earth:null, awg_ch1_sig:null, awg_ch1_gnd:'GND', osc_ch1_tip:null, osc_ch1_gnd:'GND', osc_ch2_tip:null, osc_ch2_gnd:'GND', dmm_red:null, dmm_black:null };
 return { mode: q.boardMode as any, breadboardComponents: [], pcbBoard: board, pcbJumpers: jumpers, pcbPots: pots, connections: conn, psu, awg, osc, dmm: {...dmm0}, enableSafetyChecks: true };
}

async function main(){
 const input = mk(1);
 const nets = buildSimulationNetlists(input);
 console.log('nodeMap keys', Object.keys(nets.nodeMap).slice(0,40));
 console.log('nodeMap 18e', nets.nodeMap['18e'], '14e', nets.nodeMap['14e'], '16e', nets.nodeMap['16e'], 'top+', nets.nodeMap['top+'], 'top-', nets.nodeMap['top-']);
 const res = await runLabSimulation(input);
 console.log('ok', res.ok, res.error, 'alerts', res.alerts);
 console.log('dc sample', Object.entries(res.dcNodes).filter(([k])=> /col_18|col_14|col_16|col_15|top|bb_/.test(k)).slice(0,30));
 console.log('dc all count', Object.keys(res.dcNodes).length, Object.entries(res.dcNodes).slice(0,20));
 console.log('ch1meas', res.ch1Meas, 'ch2', res.ch2Meas);
 console.log('psuI', res.psuCh1Current, res.dmmDisplay);
}
main().catch(e=>{console.error(e); process.exit(1)});
