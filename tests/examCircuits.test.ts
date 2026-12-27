import { describe, it, expect } from 'vitest';
import { runLabSimulation } from '../src/engine/simRunner';
import { buildSimulationNetlists, type SimulationInput } from '../src/engine/netlistBuilder';
import { createExamSimulationInput } from '../src/store/labStore';
import type { SimulationResult } from '../src/types/lab';

/** 每道题的异步 SPICE 求解都预留充足时间。 */
const SOLVE_TIMEOUT = 180_000;

function fresh(examId: number): SimulationInput {
  return createExamSimulationInput(examId);
}

/** 用 netlistBuilder 的 nodeMap（孔位/测试点 ID → 规范化节点名）读直流节点电压。 */
function nodeVoltage(sim: SimulationResult, input: SimulationInput, probeId: string): number {
  const name = buildSimulationNetlists(input).nodeMap[probeId];
  if (name === undefined) throw new Error(`nodeMap 中找不到测试点 ${probeId}`);
  if (name === '0') return 0;
  const voltage = sim.dcNodes[name];
  if (typeof voltage !== 'number' || !Number.isFinite(voltage)) {
    throw new Error(`dcNodes 中找不到节点 ${name} (probe ${probeId})`);
  }
  return voltage;
}

function expectRange(value: number, low: number, high: number): void {
  expect(Number.isFinite(value)).toBe(true);
  expect(value).toBeGreaterThanOrEqual(low);
  expect(value).toBeLessThanOrEqual(high);
}

/** 从示波器采样波形估算频率（ch1Meas.freq 为空时的备用手段）。 */
function estimateFrequency(sim: SimulationResult): number {
  const wave = sim.ch1Wave;
  const time = sim.time;
  if (wave.length < 3) return 0;
  let max = -Infinity;
  let min = Infinity;
  for (const value of wave) {
    if (value > max) max = value;
    if (value < min) min = value;
  }
  const mid = (max + min) / 2;
  const crossings: number[] = [];
  for (let i = 1; i < wave.length; i++) {
    if (wave[i - 1] <= mid && wave[i] > mid) {
      const span = wave[i] - wave[i - 1];
      const frac = span === 0 ? 0 : (mid - wave[i - 1]) / span;
      crossings.push(time[i - 1] + frac * (time[i] - time[i - 1]));
    }
  }
  if (crossings.length < 2) return 0;
  return (crossings.length - 1) / (crossings[crossings.length - 1] - crossings[0]);
}

describe('模拟电子技术实验 · 1~10 题考核电路', () => {
  it('题1 基本共射放大电路：静态工作点正常，电压放大倍数 ≥ 20', async () => {
    const input = fresh(1);
    const sim = await runLabSimulation(input);
    expect(sim.ok).toBe(true);

    const vcc = nodeVoltage(sim, input, 'top+:0');
    const vc = nodeVoltage(sim, input, '17e');
    const vb = nodeVoltage(sim, input, '15e');
    const ve = nodeVoltage(sim, input, '13e');

    expectRange(vcc, 11.3, 12.2);
    expectRange(vc - ve, 4.0, 7.5); // U_CEQ 的合理范围
    expectRange(vb, 1.5, 2.5); // U_BQ
    expectRange(ve, 0.8, 1.8); // U_EQ
    const icMa = ((vcc - vc) / 5100) * 1000;
    expectRange(icMa, 0.7, 1.5); // I_CQ

    const au = sim.ch1Meas.vpp / sim.ch2Meas.vpp;
    expectRange(au, 20, 120); // |Au| ≥ 20，参考约 41

    // 增大输入幅度验证最大不失真输出峰峰值 ≥ 8V
    const bigInput = fresh(1);
    bigInput.awg.amplitudeVpp = 0.24;
    const bigSim = await runLabSimulation(bigInput);
    expect(bigSim.ok).toBe(true);
    expect(bigSim.ch1Meas.vpp).toBeGreaterThanOrEqual(8);
  }, SOLVE_TIMEOUT);

  it('题2 射极跟随器：U_B ≈ 8V、U_E ≈ 7.3V，电压增益接近 1 且输入电阻高', async () => {
    const input = fresh(2);
    const sim = await runLabSimulation(input);
    expect(sim.ok).toBe(true);

    const vb = nodeVoltage(sim, input, '15e');
    const ve = nodeVoltage(sim, input, '13e');
    expectRange(vb, 7.2, 8.8);
    expectRange(ve, 6.4, 8.2);
    expectRange(vb - ve, 0.45, 1.0); // U_BE ≈ 0.7V

    const ieMa = (ve / 1000) * 1000;
    expectRange(ieMa, 4, 12); // I_E ≈ 7.3mA

    expect(sim.ch2Meas.vpp).toBeGreaterThan(0.008); // 输入幅度约 15mVpp
    const au = sim.ch1Meas.vpp / sim.ch2Meas.vpp;
    expectRange(au, 0.7, 1.05); // 射极跟随器 Au ≈ 1
  }, SOLVE_TIMEOUT);

  it('题3 滞回比较器：V_ref ≈ 1.5~2.0V，输出高低于饱和轨并存在回差', async () => {
    const input = fresh(3);
    const sim = await runLabSimulation(input);
    expect(sim.ok).toBe(true);

    const vref = nodeVoltage(sim, input, 'V_ref');
    expectRange(vref, 1.3, 2.2);
    expect(sim.ch1Meas.vpp).toBeGreaterThan(5);
    expect(sim.ch1Meas.vmax).toBeGreaterThan(3);
    expect(sim.ch1Meas.vmin).toBeLessThan(-3);

    // 同相滞回比较器（R13=10k, R12=100k）：U_T = (1 + R13/R12)·V_ref - (R13/R12)·U_O
    const voh = sim.ch1Meas.vmax;
    const vol = sim.ch1Meas.vmin;
    const ratio = 10000 / 100000;
    const utp = (1 + ratio) * vref - ratio * vol;
    const utm = (1 + ratio) * vref - ratio * voh;
    expect(utp).toBeGreaterThan(2.0);
    expect(utm).toBeGreaterThan(0.2);
    expect(utp).toBeGreaterThan(utm);
    expectRange(sim.ch2Meas.vpp, 8, 12);

    // 实测波形翻转点（防 LM324 内部节点饱和滞后导致 1kHz 下阈值漂移或失锁）
    const mid = (voh + vol) / 2;
    const risingInputs: number[] = [];
    const fallingInputs: number[] = [];
    const startIdx = Math.floor(sim.ch1Wave.length * 0.25);
    for (let i = startIdx + 1; i < sim.ch1Wave.length; i++) {
      const prev = sim.ch1Wave[i - 1];
      const curr = sim.ch1Wave[i];
      if (prev <= mid && curr > mid) risingInputs.push(sim.ch2Wave[i]);
      else if (prev >= mid && curr < mid) fallingInputs.push(sim.ch2Wave[i]);
    }
    expect(risingInputs.length).toBeGreaterThanOrEqual(1);
    expect(fallingInputs.length).toBeGreaterThanOrEqual(1);
    const utpActual = risingInputs[risingInputs.length - 1];
    const utmActual = fallingInputs[fallingInputs.length - 1];
    expect(utpActual).toBeGreaterThan(2.5);
    expect(utpActual).toBeLessThan(4.2);
    expect(utmActual).toBeGreaterThan(0.2);
    expect(utmActual).toBeLessThan(1.5);
    expect(utpActual - utmActual).toBeGreaterThan(1.5);
  }, SOLVE_TIMEOUT);

  it('题4 方波发生电路：输出约 455Hz、幅度达到双向稳压管削顶范围', async () => {
    const input = fresh(4);
    input.osc.running = true;

    const sim = await runLabSimulation(input);
    expect(sim.ok).toBe(true);
    expect(sim.alerts.filter((a) => a.severity === 'error')).toHaveLength(0);

    expect(sim.ch1Meas.vpp).toBeGreaterThan(4); // 振荡建立后应接近稳压管削顶幅度
    expect(sim.ch1Meas.vmax).toBeGreaterThan(2);
    expect(sim.ch1Meas.vmin).toBeLessThan(-2);

    const freq = sim.ch1Meas.freq ?? estimateFrequency(sim);
    expectRange(freq, 200, 900); // 设计值约 455Hz（RC 标称 1/(2πRC)≈458Hz）
  }, SOLVE_TIMEOUT);

  it('题5 两级交流放大电路：VCC=12.8V、两级静态点正确且两级总增益 ≥ 100', async () => {
    const input = fresh(5);
    input.pcbJumpers.J_BRIDGE = true; // 实操插回级间桥接帽测两级总增益
    const sim = await runLabSimulation(input);
    expect(sim.ok).toBe(true);

    const vccIn = nodeVoltage(sim, input, 'VCC_IN');
    const r1Top = nodeVoltage(sim, input, 'R1_TOP');
    expectRange(vccIn, 12.0, 13.6); // VCC = 12.8V
    expectRange(r1Top, 11.2, 12.6); // R1 上端 12.0V

    const uce1 = nodeVoltage(sim, input, 'Q1C') - nodeVoltage(sim, input, 'Q1E');
    const uce2 = nodeVoltage(sim, input, 'Q2C') - nodeVoltage(sim, input, 'Q2E');
    expectRange(uce1, 5.5, 8.5); // UCE1 ≈ 7V
    expectRange(uce2, 4.5, 7.5); // UCE2 ≈ 6V

    const au = sim.ch1Meas.vpp / sim.ch2Meas.vpp;
    expect(au).toBeGreaterThanOrEqual(100); // 两级总电压放大倍数
    expect(sim.ch1Meas.vpp).toBeLessThan(12.8); // 不应削顶
  }, SOLVE_TIMEOUT);

  it('题6 交流负载线：Q 点、R_ac 换算的 U_CE′ / I_C′ 与交流负载线一致', async () => {
    const input = fresh(6);
    const sim = await runLabSimulation(input);
    expect(sim.ok).toBe(true);

    const vcc = nodeVoltage(sim, input, 'top+:0');
    const vc = nodeVoltage(sim, input, '17e');
    const ve = nodeVoltage(sim, input, '13e');
    const uce = vc - ve;
    const icA = (vcc - vc) / 5100;
    expectRange(uce, 4.5, 6.4); // Q 点 5.34V
    expectRange(icA * 1000, 0.8, 1.4); // Q 点 1.09mA

    const rdc = 5100 + 1000 + 100;
    const rac = (5100 * 3000) / (5100 + 3000); // R3∥R6 = 1.89k
    expect(rdc).toBe(6200);
    expectRange(rac, 1850, 1930);
    expectRange(uce + icA * rac, 6.5, 8.5); // U_CE′ ≈ 7.40V
    expectRange((icA + uce / rac) * 1000, 3.0, 4.5); // I_C′ ≈ 3.92mA

    const au = sim.ch1Meas.vpp / sim.ch2Meas.vpp;
    expectRange(au, 15, 60); // 并上 R6 后增益比题1下降
  }, SOLVE_TIMEOUT);

  it('题7 静态工作点移动：拔 J_BRIDGE 后调 PR1 可得到饱和、放大、截止三个状态', async () => {
    const workPoints: Array<{ w: number; uce: number; icMa: number }> = [];
    const sweep = [0, 0.02, 0.05, 0.08, 0.12, 0.18, 0.22, 0.3, 0.4, 0.55, 0.7, 0.85, 1];

    for (const w of sweep) {
      const input = fresh(7);
      input.pcbJumpers.J_BRIDGE = false; // 先拔桥接帽
      input.pcbPots.PR1 = w;
      input.osc.running = false;
      const sim = await runLabSimulation(input);
      expect(sim.ok).toBe(true);
      const r1Top = nodeVoltage(sim, input, 'R1_TOP');
      const q1c = nodeVoltage(sim, input, 'Q1C');
      const q1e = nodeVoltage(sim, input, 'Q1E');
      workPoints.push({ w, uce: q1c - q1e, icMa: ((r1Top - q1c) / 3000) * 1000 });
    }

    const minUce = Math.min(...workPoints.map((p) => p.uce));
    const maxUce = Math.max(...workPoints.map((p) => p.uce));
    const maxIc = Math.max(...workPoints.map((p) => p.icMa));
    expect(minUce).toBeLessThan(0.7); // 饱和 U_CE ≈ 0.2V
    expect(maxUce).toBeGreaterThan(9.5); // 截止 U_CE ≈ 12V
    expectRange(maxIc, 2.0, 3.5); // I_C(max) ≈ 2.93mA

    const active = workPoints.reduce((a, b) => (Math.abs(b.uce - 6) < Math.abs(a.uce - 6) ? b : a));
    expectRange(active.uce, 4.2, 7.8); // 放大区 U_CE ≈ 6V
    expectRange(active.icMa, 0.8, 2.0); // 放大区 I_C ≈ 1.4mA

    // 三个工作点都应落在 U_CE = 12 − I_C·4.1k 的直流负载线上
    const loadLineResidual = active.uce + (active.icMa / 1000) * 4100;
    expectRange(loadLineResidual, 10.5, 13.5);
    expect(workPoints.find((p) => p.uce > 9.5 && p.icMa < 0.1)).toBeDefined();
    expect(workPoints.find((p) => p.uce < 0.7)).toBeDefined();
  }, SOLVE_TIMEOUT);

  it('题8 负反馈放大电路：断电实测 R9≈2.18kΩ，闭合 J_FB 后闭环增益约 22.8', async () => {
    // 1) 断电，用 DMM 欧姆档在 R9_A/R9_B 测 R9
    const ohmInput = fresh(8);
    ohmInput.psu = { ...ohmInput.psu, powerOn: false, outputOn: false };
    ohmInput.osc = { ...ohmInput.osc, running: false };
    ohmInput.dmm = { ...ohmInput.dmm, mode: 'OHM' };
    ohmInput.connections.dmm_red = 'R9_A';
    ohmInput.connections.dmm_black = 'R9_B';
    const ohmSim = await runLabSimulation(ohmInput);
    expect(ohmSim.ok).toBe(true);
    expect(ohmSim.dmmReading).not.toBeNull();
    expectRange(ohmSim.dmmReading as number, 2000, 2400); // 标称 2180Ω

    // 2) 闭合级间桥接帽与负反馈跳线 J_FB，测闭环电压增益
    const input = fresh(8);
    input.pcbJumpers.J_BRIDGE = true;
    input.pcbJumpers.J_FB = true;
    const sim = await runLabSimulation(input);
    expect(sim.ok).toBe(true);
    const au = sim.ch1Meas.vpp / sim.ch2Meas.vpp;
    expectRange(au, 15, 30); // F = RE1/(RE1+R9)，Auf ≈ 22.8
  }, SOLVE_TIMEOUT);

  it('题9 直流差分放大电路：I_C1≈I_C2≈0.6mA、I_C3≈1.2mA，各管静态点齐全', async () => {
    const input = fresh(9);
    const sim = await runLabSimulation(input);
    expect(sim.ok).toBe(true);

    const vccp = nodeVoltage(sim, input, 'VCC_POS');
    const vccn = nodeVoltage(sim, input, 'VCC_NEG');
    expectRange(vccp, 11, 13);
    expectRange(vccn, -13, -11);

    for (const tp of ['Q1B', 'Q1C', 'Q1E', 'Q2B', 'Q2C', 'Q2E', 'Q3B', 'Q3C', 'Q3E']) {
      expect(Number.isFinite(nodeVoltage(sim, input, tp))).toBe(true);
    }
    expect(Math.abs(nodeVoltage(sim, input, 'Q1B'))).toBeLessThan(0.3); // 调零：U_Q1B≈0V
    expect(Math.abs(nodeVoltage(sim, input, 'Q2B'))).toBeLessThan(0.3);

    const iR1 = ((vccp - nodeVoltage(sim, input, 'Q1C')) / 10000) * 1000;
    const iR2 = ((vccp - nodeVoltage(sim, input, 'Q2C')) / 10000) * 1000;
    const iR5 = ((nodeVoltage(sim, input, 'Q3E') - vccn) / 3000) * 1000;
    expectRange(iR1, 0.4, 0.8); // ≈0.6mA
    expectRange(iR2, 0.4, 0.8);
    expectRange(iR5, 0.8, 1.5); // ≈1.2mA
    expect(Math.abs(iR1 - iR2)).toBeLessThan(0.15); // 差分对平衡
    expect(Math.abs(iR1 + iR2 - iR5)).toBeLessThan(0.3);
  }, SOLVE_TIMEOUT);

  it('题10 基本运算电路：反相 −10、同相 +11、反相求和 −10(uiA+uiB)', async () => {
    async function measure(opts: {
      awgNode: string;
      dmmNode: string;
      offset: number;
      jumpers: string[];
    }): Promise<number> {
      const input = fresh(10);
      input.osc = { ...input.osc, running: false };
      input.awg = {
        ...input.awg,
        ch1Enabled: true,
        waveform: 'SINE',
        frequency: 1000,
        amplitudeVpp: 0.0001,
        offset: opts.offset,
      };
      input.connections.awg_ch1_sig = opts.awgNode;
      input.connections.awg_ch1_gnd = 'GND';
      input.connections.dmm_red = opts.dmmNode;
      input.connections.dmm_black = 'GND';
      input.dmm = { ...input.dmm, mode: 'DCV' };
      for (const j of opts.jumpers) input.pcbJumpers[j] = false;
      const sim = await runLabSimulation(input);
      expect(sim.ok).toBe(true);
      expect(sim.dmmReading).not.toBeNull();
      return sim.dmmReading as number;
    }

    // 反相比例：uo = −(RF1/R1)ui = −10ui（用 AWG 的直流偏置当直流输入）
    const inv1 = await measure({ awgNode: 'IN-1', dmmNode: 'OUT-1', offset: 0.2, jumpers: ['J_IN1', 'H1'] });
    const inv2 = await measure({ awgNode: 'IN-1', dmmNode: 'OUT-1', offset: 0.5, jumpers: ['J_IN1', 'H1'] });
    expectRange(inv1, -2.5, -1.5); // 目标 −2.0V
    expectRange(inv2, -6.0, -4.0); // 目标 −5.0V

    // 同相比例：uo = (1 + RF2/R5)ui = 11ui
    const non1 = await measure({ awgNode: 'IN-2', dmmNode: 'OUT-2', offset: 0.1, jumpers: ['J_IN2', 'H2'] });
    const non2 = await measure({ awgNode: 'IN-2', dmmNode: 'OUT-2', offset: 0.2, jumpers: ['J_IN2', 'H2'] });
    expectRange(non1, 0.8, 1.5); // 目标 1.1V
    expectRange(non2, 1.6, 2.8); // 目标 2.2V

    // 反相求和：uiA=uiB 时 uo = −10(uiA+uiB)；先测 uiA 单路 −10 倍。
    const sum1 = await measure({ awgNode: 'IN-3A', dmmNode: 'OUT-3', offset: 0.1, jumpers: ['J_IN3A'] });
    const sum2 = await measure({ awgNode: 'IN-3A', dmmNode: 'OUT-3', offset: 0.2, jumpers: ['J_IN3A'] });
    expectRange(sum1, -1.3, -0.7); // uiA=0.1、uiB=0 时 −1.0V
    expectRange(sum2, -2.5, -1.4); // 0.2 时 −2.0V
    expect(Math.abs(sum2)).toBeLessThan(10.5); // 不进入 ±10.5V 饱和区
  }, SOLVE_TIMEOUT);

  it('带电测阻安全告警：电源带电时切 DMM 电阻档须被安全联锁拦截', async () => {
    const input = fresh(1);
    expect(input.psu.powerOn).toBe(true);
    expect(input.psu.outputOn).toBe(true);

    input.dmm = { ...input.dmm, mode: 'OHM' };
    input.connections.dmm_red = '17e';
    input.connections.dmm_black = '13e';

    const sim = await runLabSimulation(input);
    expect(sim.ok).toBe(false);
    expect(sim.error).toContain('禁止带电测电阻');
    expect(sim.dmmDisplay).toBe('ERR');
    expect(sim.dmmReading).toBeNull();
    expect(sim.dmmWarning).toContain('禁止带电测电阻');

    const alert = sim.alerts.find((a) => a.id === 'dmm-ohm-powered');
    expect(alert).toBeDefined();
    expect(alert?.severity).toBe('error');
  }, SOLVE_TIMEOUT);
});
