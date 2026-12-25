import { runLabSimulation } from './src/engine/simRunner';
import { EXAM_QUESTIONS, PCB_BOARDS } from './src/boards/index';
import { buildSimulationNetlists } from './src/engine/netlistBuilder';

const psu0:any={powerOn:false,outputOn:false,mode:'INDEP',ch1Voltage:12,ch1CurrentLimit:0.05,ch2Voltage:12,ch2CurrentLimit:0.05,ch1MeasuredCurrent:0,ch2MeasuredCurrent:0,ch1CC:false,ch2CC:false};
const awg0:any={ch1Enabled:false,waveform:'SINE',frequency:1000,amplitudeVpp:0.01,offset:0,loadMode:'HIGHZ'};
const osc0:any={running:true,timePerDiv:0.0002,horizPosDiv:0,xyMode:false,measureEnabled:true,triggerSource:'CH1',triggerSlope:'RISING',triggerLevel:0,ch1:{enabled:true,coupling:'DC',voltsPerDiv:1,positionDiv:0},ch2:{enabled:true,coupling:'DC',voltsPerDiv:1,positionDiv:0}};
function st(qid:number, conn:any, opt:any={}) { const q=EXAM_QUESTIONS.find(x=>x.id===qid)!; const b:any=(PCB_BOARDS as any)[q.boardMode]; const j:any={}; b.jumpers.forEach((x:any)=>j[x.id]=x.closed); const p:any={}; b.potentiometers.forEach((x:any)=>p[x.id]=x.wiper); const ro:any=q.recommendedSetup.osc||{}; const osc={...osc0,...ro,ch1:{...osc0.ch1,...ro.ch1},ch2:{...osc0.ch2,...ro.ch2}}; return {mode:q.boardMode,breadboardComponents:[],pcbBoard:b,pcbJumpers:j,pcbPots:p,connections:conn,psu:{...psu0,...q.recommendedSetup.psu},awg:{...awg0,...q.recommendedSetup.awg},osc,dmm:{mode:'OFF',reading:null,displayText:'',warning:null},enableSafetyChecks:true,...opt}; }
function emptyConn(){return {psu_ch1_pos:null,psu_ch1_neg:null,psu_ch2_pos:null,psu_ch2_neg:null,psu_earth:null,awg_ch1_sig:null,awg_ch1_gnd:null,osc_ch1_tip:null,osc_ch1_gnd:null,osc_ch2_tip:null,osc_ch2_gnd:null,dmm_red:null,dmm_black:null} as any;}
(async()=>{
 let c=emptyConn(); Object.assign(c,{psu_ch1_pos:'GND',psu_ch1_neg:'VCC_NEG',psu_ch2_pos:'VCC_POS',psu_ch2_neg:'GND'});
 let s=st(3,c); let n=buildSimulationNetlists(s as any); let r=await runLabSimulation(s as any);
 console.log('Q3 no dmm ok',r.ok,r.error,'alerts',r.alerts.map(a=>a.id)); console.log(Object.entries(r.dcNodes).sort((a,b)=>Number(a[1])-Number(b[1])).slice(-20)); console.log('v_ref direct', r.dcNodes['v_ref']); console.log('dcnet has R14?', n.dcNetlist.includes('R14'));
 console.log('NODEMAP v_ref', n.nodeMap['V_ref']);

 let c9=emptyConn(); Object.assign(c9,{psu_ch1_pos:'GND',psu_ch1_neg:'VCC_NEG',psu_ch2_pos:'VCC_POS',psu_ch2_neg:'GND'});
 let s9=st(9,c9); let r9=await runLabSimulation(s9 as any); console.log('Q9 no probes ok',r9.ok,r9.error,'alerts',r9.alerts.map(a=>a.id)); console.log('dc len',Object.keys(r9.dcNodes).length); console.log(Object.entries(r9.dcNodes).slice(0,100)); console.log('netlen', buildSimulationNetlists(s9 as any).dcNetlist.length, buildSimulationNetlists(s9 as any).dcNetlist.slice(0,2500));
})();
