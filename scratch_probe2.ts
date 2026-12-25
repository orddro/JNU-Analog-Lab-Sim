import { runLabSimulation } from './src/engine/simRunner';
import { BREADBOARD_PRESETS, EXAM_QUESTIONS, PCB_BOARDS } from './src/boards/index';
import { buildSimulationNetlists, type SimulationInput } from './src/engine/netlistBuilder';
import type { MultimeterState, OscilloscopeState, PowerSupplyState, SignalGenState } from './src/types/lab';

const psu0: any = { powerOn: false, outputOn: false, mode: 'INDEP', ch1Voltage: 12, ch1CurrentLimit: 0.05, ch2Voltage: 12, ch2CurrentLimit: 0.05, ch1MeasuredCurrent: 0, ch2MeasuredCurrent: 0, ch1CC: false, ch2CC: false };
const awg0: any = { ch1Enabled: false, waveform: 'SINE', frequency: 1000, amplitudeVpp: 0.01, offset: 0, loadMode: 'HIGHZ' };
const osc0: any = { running: true, timePerDiv: 0.0002, horizPosDiv: 0, xyMode: false, measureEnabled: true, triggerSource: 'CH1', triggerSlope: 'RISING', triggerLevel: 0, ch1: { enabled: true, coupling: 'DC', voltsPerDiv: 1, positionDiv: 0 }, ch2: { enabled: true, coupling: 'DC', voltsPerDiv: 1, positionDiv: 0 } };
const dmm0: MultimeterState = { mode: 'OFF', reading: null, displayText: '', warning: null };

function fromRec(qid: number) {
 const q = EXAM_QUESTIONS.find(x => x.id === qid)!;
 const psu = { ...psu0, ...(q.recommendedSetup.psu ?? {}) };
 const awg = { ...awg0, ...(q.recommendedSetup.awg ?? {}) };
 const ro: any = q.recommendedSetup.osc ?? {};
 const osc = { ...osc0, ...ro, ch1: { ...osc0.ch1, ...(ro.ch1 ?? {}) }, ch2: { ...osc0.ch2, ...(ro.ch2 ?? {}) } };
 return { psu, awg, osc };
}
function baseConn(): any { return { psu_ch1_pos: null, psu_ch1_neg: null, psu_ch2_pos: null, psu_ch2_neg: null, psu_earth: null, awg_ch1_sig: null, awg_ch1_gnd: null, osc_ch1_tip: null, osc_ch1_gnd: null, osc_ch2_tip: null, osc_ch2_gnd: null, dmm_red: null, dmm_black: null }; }
function boardState(qid: number, tweak: any = {}) {
 const q = EXAM_QUESTIONS.find(x => x.id === qid)!;
 const board = PCB_BOARDS[q.boardMode as keyof typeof PCB_BOARDS] as any;
 const jumpers: any = {}; for (const j of board.jumpers) jumpers[j.id] = j.closed;
 const pots: any = {}; for (const p of board.potentiometers) pots[p.id] = p.wiper;
 Object.assign(jumpers, tweak.jumpers ?? {}); Object.assign(pots, tweak.pots ?? {});
 const rec = fromRec(qid);
 const c = baseConn();
 c.psu_ch1_pos = 'GND'; c.psu_ch1_neg = 'VCC_NEG'; c.psu_ch2_pos = 'VCC_POS'; c.psu_ch2_neg = 'GND';
 Object.assign(c, tweak.conn ?? {});
 return { mode: q.boardMode as any, breadboardComponents: [], pcbBoard: board, pcbJumpers: jumpers, pcbPots: pots, connections: c, psu: { ...rec.psu, ...(tweak.psu ?? {}) }, awg: { ...rec.awg, ...(tweak.awg ?? {}) }, osc: rec.osc, dmm: { ...dmm0, ...(tweak.dmm ?? {}) }, enableSafetyChecks: tweak.safety ?? true };
}
function v(res: any, node: string) { return res.dcNodes[node]; }
function label(res: any, node: string) { return res.dcNodes[node]; }

async function go(name: string, input: any) {
 const res = await runLabSimulation(input as SimulationInput);
 const keys = ['VCC_POS','VCC_NEG','V_ref','OUT4','OUT2','Q1C','Q1E','Q1B','Q2C','Q2E','Q2B','Q3E','Q3C','R1_TOP','VCC_IN','Q1B','OUT1'].filter(k=>k in (buildSimulationNetlists(input).nodeMap));
 const nm: any = buildSimulationNetlists(input).nodeMap;
 const vals: any = {}; for (const k of keys) vals[k] = res.dcNodes[nm[k]];
 console.log('\n====', name, 'ok=', res.ok, 'err=', res.error, 'alerts=', res.alerts.map((a:any)=>a.id+':'+a.severity).join(','));
 console.log('ch1', JSON.stringify(res.ch1Meas), 'ch2', JSON.stringify(res.ch2Meas), 'psuI', res.psuCh1Current, res.psuCh2Current);
 console.log('vals', JSON.stringify(vals));
 return res;
}

async function main(){
 // Q3 exp2
 let s = boardState(3, { conn: { awg_ch1_sig: 'IN4', awg_ch1_gnd: 'GND', osc_ch1_tip: 'IN4', osc_ch1_gnd: 'GND', osc_ch2_tip: 'OUT4', osc_ch2_gnd: 'GND', dmm_red: 'V_ref', dmm_black: 'GND' } });
 console.log('exp2 maps', JSON.stringify(buildSimulationNetlists(s as any).nodeMap).slice(0,2000));
 let r3 = await go('Q3 exp2', s);
 console.log('vrefV', r3.dcNodes[buildSimulationNetlists(s as any).nodeMap['V_ref']], 'out4dc', r3.dcNodes[buildSimulationNetlists(s as any).nodeMap['OUT4']]);

 // Q5 exp6 default
 s = boardState(5, { conn: { awg_ch1_sig: 'IN', awg_ch1_gnd: 'GND', osc_ch1_tip: 'OUT2', osc_ch1_gnd: 'GND', osc_ch2_tip: 'IN', osc_ch2_gnd: 'GND' } });
 const nm5 = buildSimulationNetlists(s as any).nodeMap;
 console.log('exp6 node sample', Object.keys(nm5).join(','));
 let r5 = await go('Q5 exp6', s);
 console.log('R1_TOP', r5.dcNodes[nm5['R1_TOP']], 'Q1C', r5.dcNodes[nm5['Q1C']], 'Q1E', r5.dcNodes[nm5['Q1E']], 'Q2C', r5.dcNodes[nm5['Q2C']], 'Q2E', r5.dcNodes[nm5['Q2E']]);
 console.log('gain', r5.ch1Meas.vpp / s.awg.amplitudeVpp);

 // Q6 loadline
 const q6 = EXAM_QUESTIONS[5]; const p6 = BREADBOARD_PRESETS[q6.presetId!]; const rec6 = fromRec(6);
 let s6: any = { mode:'breadboard', breadboardComponents:p6.components, pcbJumpers:{}, pcbPots:{}, connections:p6.defaultConnections, ...rec6, dmm:dmm0, enableSafetyChecks:true };
 let r6 = await go('Q6 exam6-loadline', s6);
 console.log('gain6', r6.ch1Meas.vpp / rec6.awg.amplitudeVpp, 'vpp6', r6.ch1Meas.vpp);

 // Q7 sweeps
 for (const w of [0, 0.05, 0.1, 0.2, 0.28, 0.5, 0.8, 1]) {
   s = boardState(7, { jumpers: { J_BRIDGE: false }, pots: { PR1: w }, conn: { osc_ch1_tip: 'Q1C', osc_ch1_gnd: 'GND', osc_ch2_tip: 'Q1E', osc_ch2_gnd: 'GND' } });
   const nm7 = buildSimulationNetlists(s as any).nodeMap; const rr = await runLabSimulation(s as any);
   console.log('Q7 w', w, 'ok', rr.ok, 'UCE1', rr.dcNodes[nm7['Q1C']]-rr.dcNodes[nm7['Q1E']], 'Q1C', rr.dcNodes[nm7['Q1C']], 'Q1E', rr.dcNodes[nm7['Q1E']], 'Q1B', rr.dcNodes[nm7['Q1B']]);
 }

 // Q8 ohm
 s = boardState(8, { psu: { powerOn:false, outputOn:false }, dmm: { mode:'OHM' }, conn: { dmm_red:'R9_A', dmm_black:'R9_B' } });
 let r8o = await go('Q8 ohm', s); console.log('dmm', r8o.dmmReading, r8o.dmmDisplay, r8o.dmmWarning);
 // Q8 feedback gain
 s = boardState(8, { jumpers: { J_FB: true }, conn: { awg_ch1_sig: 'IN', awg_ch1_gnd: 'GND', osc_ch1_tip: 'OUT2', osc_ch1_gnd: 'GND', osc_ch2_tip: 'IN', osc_ch2_gnd: 'GND' } });
 let r8 = await go('Q8 feedback', s); console.log('gain8', r8.ch1Meas.vpp / s.awg.amplitudeVpp, 'vpp', r8.ch1Meas.vpp);

 // Q9 exp8
 s = boardState(9, { conn: { osc_ch1_tip: 'Q1C', osc_ch1_gnd: 'GND', osc_ch2_tip: 'Q2C', osc_ch2_gnd: 'GND' } });
 const nm9 = buildSimulationNetlists(s as any).nodeMap;
 let r9 = await go('Q9 exp8', s);
 console.log('Q9 values', r9.dcNodes[nm9['Q1B']], r9.dcNodes[nm9['Q2B']], r9.dcNodes[nm9['Q1C']], r9.dcNodes[nm9['Q2C']], r9.dcNodes[nm9['Q3E']], r9.dcNodes[nm9['VCC_NEG']], r9.dcNodes[nm9['VCC_POS']]);
 console.log('I_R5', (r9.dcNodes[nm9['Q3E']]-r9.dcNodes[nm9['VCC_NEG']])/3000, 'I_R1', (r9.dcNodes[nm9['VCC_POS']]-r9.dcNodes[nm9['Q1C']])/10000, 'I_R2', (r9.dcNodes[nm9['VCC_POS']]-r9.dcNodes[nm9['Q2C']])/10000);

 // Q10 exp1 default
 s = boardState(10, { conn: { osc_ch1_tip: 'OUT-1', osc_ch1_gnd: 'GND', osc_ch2_tip: 'OUT-2', osc_ch2_gnd: 'GND' } });
 const nm10 = buildSimulationNetlists(s as any).nodeMap;
 console.log('exp1 node sample', Object.keys(nm10).join(','));
 let r10 = await go('Q10 exp1 default pots .5167/.5', s);
 for (const k of ['IN-1','OUT-1','IN-2','OUT-2','IN-3A','OUT-3','IN-4A','OUT-4']) console.log(k, r10.dcNodes[nm10[k]]);
 console.log('pots0', s.pcbPots);
}
main().catch(e=>{ console.error(e); process.exit(1); });
