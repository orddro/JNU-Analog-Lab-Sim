import type { PcbBoardDefinition } from '../types/lab';

/**
 * 实验一：集成运放基本运算电路 PCB（对应考题 10）
 *
 * 板载 TL084CN 四运放。前三个单元是考题要求的反相比例、同相比例、
 * 反相求和电路；右下角保留原板的差分比例运算单元（U1.4）作为第 4 个
 * 运算单元，使 4 个 TL084 单元全部用上。
 *
 * 无输入时两个直流分压电位器经 330k 串联限幅后，调节范围约 -1.6V ~ +1.6V：
 *   RP1 默认 wiper=0.5167（约 +0.05V ~ +0.2V，实验时现场细调）
 *   RP2 默认 wiper=0.5（0V）
 */
export const pcbExp1OpAmp: PcbBoardDefinition = {
  id: 'pcb-exp1',
  title: '实验一 · 集成运放基本运算电路 PCB',
  subtitle: 'TL084CN 四运放 · 反相比例 / 同相比例 / 反相求和 · 对应考题 10',
  examQuestions: [10],
  boardColor: '#1e3a5f',
  icLabel: 'TL084CN',
  testPoints: [
    { id: 'VCC_POS', label: 'VCC_POS (+12V)', nodeName: 'VCC_POS', x: 3, y: 4, kind: 'power', description: '+12V 电源排针' },
    { id: 'VCC_NEG', label: 'VCC_NEG (-12V)', nodeName: 'VCC_NEG', x: 3, y: 96, kind: 'power', description: '-12V 电源排针' },
    { id: 'GND', label: 'GND (0V)', nodeName: '0', x: 50, y: 96, kind: 'gnd', description: '公共参考地' },
    { id: 'IN-1', label: 'IN-1 反相比例输入', nodeName: 'in1', x: 8, y: 22, kind: 'input', description: 'U1.1 反相比例电路输入（J_IN1 之后）' },
    { id: 'OUT-1', label: 'OUT-1 反相比例输出', nodeName: 'out1', x: 40, y: 22, kind: 'output', description: 'U1.1 反相比例输出' },
    { id: 'IN-2', label: 'IN-2 同相比例输入', nodeName: 'in2', x: 60, y: 22, kind: 'input', description: 'U1.2 同相比例电路输入（J_IN2 之后）' },
    { id: 'OUT-2', label: 'OUT-2 同相比例输出', nodeName: 'out2', x: 92, y: 22, kind: 'output', description: 'U1.2 同相比例输出' },
    { id: 'IN-3A', label: 'IN-3A 反相求和输入 A', nodeName: 'in3a', x: 8, y: 60, kind: 'input', description: 'U1.3 反相求和 A 路输入' },
    { id: 'IN-3B', label: 'IN-3B 反相求和输入 B', nodeName: 'in3b', x: 8, y: 72, kind: 'input', description: 'U1.3 反相求和 B 路输入' },
    { id: 'OUT-3', label: 'OUT-3 反相求和输出', nodeName: 'out3', x: 40, y: 66, kind: 'output', description: 'U1.3 反相求和输出' },
    { id: 'IN-4A', label: 'IN-4A 差分比例输入 A', nodeName: 'in4a', x: 60, y: 60, kind: 'input', description: 'U1.4 差分比例反相输入支路' },
    { id: 'IN-4B', label: 'IN-4B 差分比例输入 B', nodeName: 'in4b', x: 60, y: 72, kind: 'input', description: 'U1.4 差分比例同相输入支路' },
    { id: 'OUT-4', label: 'OUT-4 差分比例输出', nodeName: 'out4', x: 92, y: 66, kind: 'output', description: 'U1.4 差分比例输出' },
  ],
  jumpers: [
    { id: 'J_IN1', label: 'J_IN1', description: 'dc_in1 → in1（默认断开）', closed: false, x: 12, y: 28, nodeA: 'dc_in1', nodeB: 'in1' },
    { id: 'H1', label: 'H1 负载跳线', description: 'out1 → GND，接入 R_L1=5.1k（默认断开）', closed: false, x: 34, y: 30, nodeA: 'out1', nodeB: '0' },
    { id: 'J_IN2', label: 'J_IN2', description: 'dc_in2 → in2（默认断开）', closed: false, x: 64, y: 28, nodeA: 'dc_in2', nodeB: 'in2' },
    { id: 'H2', label: 'H2 负载跳线', description: 'out2 → GND，接入 R_L2=5.1k（默认断开）', closed: false, x: 86, y: 30, nodeA: 'out2', nodeB: '0' },
    { id: 'J_IN3A', label: 'J_IN3A', description: 'dc_in1 → in3a（默认断开）', closed: false, x: 12, y: 52, nodeA: 'dc_in1', nodeB: 'in3a' },
    { id: 'J_IN3B', label: 'J_IN3B', description: 'dc_in2 → in3b（默认断开）', closed: false, x: 12, y: 78, nodeA: 'dc_in2', nodeB: 'in3b' },
    { id: 'H3', label: 'H3 负载跳线', description: 'out3 → GND，接入 R_L3=5.1k（默认断开）', closed: false, x: 34, y: 74, nodeA: 'out3', nodeB: '0' },
    { id: 'J_IN4A', label: 'J_IN4A', description: 'dc_in1 → in4a（默认断开）', closed: false, x: 64, y: 52, nodeA: 'dc_in1', nodeB: 'in4a' },
    { id: 'J_IN4B', label: 'J_IN4B', description: 'dc_in2 → in4b（默认断开）', closed: false, x: 64, y: 78, nodeA: 'dc_in2', nodeB: 'in4b' },
    { id: 'H4', label: 'H4 负载跳线', description: 'out4 → GND，接入 R_L4=5.1k（默认断开）', closed: false, x: 86, y: 74, nodeA: 'out4', nodeB: '0' },
  ],
  potentiometers: [
    {
      id: 'RP1',
      label: 'RP1 100kΩ 可调直流分压',
      description: '上下各串 330kΩ 接 VCC_POS / VCC_NEG，wiper 输出 dc_in1（范围约 -1.6V ~ +1.6V）；默认 wiper=0.5167。',
      resistance: 100000,
      wiper: 0.5167,
      x: 12,
      y: 10,
    },
    {
      id: 'RP2',
      label: 'RP2 100kΩ 可调直流分压',
      description: '上下各串 330kΩ 接 VCC_POS / VCC_NEG，wiper 输出 dc_in2（范围约 -1.6V ~ +1.6V）；默认 wiper=0.5（0V）。',
      resistance: 100000,
      wiper: 0.5,
      x: 76,
      y: 10,
    },
  ],
  measurableResistors: [
    { ref: 'R1', nodeA: 'in1', nodeB: 'u1_m', resistance: 10000, label: 'R1 10kΩ' },
    { ref: 'R_F1', nodeA: 'u1_m', nodeB: 'out1', resistance: 100000, label: 'R_F1 100kΩ' },
    { ref: 'R2', nodeA: 'u1_p', nodeB: '0', resistance: 9100, label: 'R2 9.1kΩ' },
    { ref: 'R_L1', nodeA: 'out1', nodeB: '0', resistance: 5100, label: 'R_L1 5.1kΩ 负载' },
    { ref: 'R6', nodeA: 'in2', nodeB: 'u2_p', resistance: 9100, label: 'R6 9.1kΩ' },
    { ref: 'R5', nodeA: 'u2_m', nodeB: '0', resistance: 10000, label: 'R5 10kΩ' },
    { ref: 'R_F2', nodeA: 'u2_m', nodeB: 'out2', resistance: 100000, label: 'R_F2 100kΩ' },
    { ref: 'R_L2', nodeA: 'out2', nodeB: '0', resistance: 5100, label: 'R_L2 5.1kΩ 负载' },
    { ref: 'R8', nodeA: 'in3a', nodeB: 'u3_m', resistance: 10000, label: 'R8 10kΩ' },
    { ref: 'R9', nodeA: 'in3b', nodeB: 'u3_m', resistance: 10000, label: 'R9 10kΩ' },
    { ref: 'R_F3', nodeA: 'u3_m', nodeB: 'out3', resistance: 100000, label: 'R_F3 100kΩ' },
    { ref: 'R10', nodeA: 'u3_p', nodeB: '0', resistance: 5100, label: 'R10 5.1kΩ' },
    { ref: 'R_L3', nodeA: 'out3', nodeB: '0', resistance: 5100, label: 'R_L3 5.1kΩ 负载' },
    { ref: 'R11', nodeA: 'in4a', nodeB: 'u4_m', resistance: 10000, label: 'R11 10kΩ' },
    { ref: 'R12', nodeA: 'in4b', nodeB: 'u4_p', resistance: 10000, label: 'R12 10kΩ' },
    { ref: 'R_F4', nodeA: 'u4_m', nodeB: 'out4', resistance: 100000, label: 'R_F4 100kΩ' },
    { ref: 'R13', nodeA: 'u4_p', nodeB: '0', resistance: 100000, label: 'R13 100kΩ' },
    { ref: 'R_L4', nodeA: 'out4', nodeB: '0', resistance: 5100, label: 'R_L4 5.1kΩ 负载' },
  ],
  buildSpiceElements: (state) => {
    const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
    const w1 = clamp01(state.pots['RP1'] ?? 0.5167);
    const w2 = clamp01(state.pots['RP2'] ?? 0.5);
    const closed = (id: string, fallback: boolean) => state.jumpers[id] ?? fallback;
    const R = 100000;
    const rp1Top = Math.max(1, (1 - w1) * R);
    const rp1Bot = Math.max(1, w1 * R);
    const rp2Top = Math.max(1, (1 - w2) * R);
    const rp2Bot = Math.max(1, w2 * R);
    const els: string[] = [];

    els.push('* ---- pcb-exp1: TL084CN basic operational circuits ----');
    // 两路可调直流分压：330k + 100k 电位器 + 330k，wiper 为输出
    els.push('R_DIV1_TOP VCC_POS rp1_top 330k');
    els.push(`R_POT1_TOP rp1_top dc_in1 ${rp1Top.toFixed(0)}`);
    els.push(`R_POT1_BOT dc_in1 rp1_bot ${rp1Bot.toFixed(0)}`);
    els.push('R_DIV1_BOT rp1_bot VCC_NEG 330k');
    els.push('R_DIV2_TOP VCC_POS rp2_top 330k');
    els.push(`R_POT2_TOP rp2_top dc_in2 ${rp2Top.toFixed(0)}`);
    els.push(`R_POT2_BOT dc_in2 rp2_bot ${rp2Bot.toFixed(0)}`);
    els.push('R_DIV2_BOT rp2_bot VCC_NEG 330k');

    // U1.1 反相比例：Au = -R_F1/R1 = -10
    els.push('R1 in1 u1_m 10k');
    els.push('R_F1 u1_m out1 100k');
    els.push('R2 u1_p 0 9.1k');
    els.push('X_U1_1 u1_p u1_m VCC_POS VCC_NEG out1 TL084_UNIT');
    if (closed('J_IN1', false)) els.push('R_J_IN1 dc_in1 in1 1m');
    if (closed('H1', false)) els.push('R_L1 out1 0 5.1k');

    // U1.2 同相比例：Au = 1 + R_F2/R5 = +11
    els.push('R6 in2 u2_p 9.1k');
    els.push('R5 u2_m 0 10k');
    els.push('R_F2 u2_m out2 100k');
    els.push('X_U1_2 u2_p u2_m VCC_POS VCC_NEG out2 TL084_UNIT');
    if (closed('J_IN2', false)) els.push('R_J_IN2 dc_in2 in2 1m');
    if (closed('H2', false)) els.push('R_L2 out2 0 5.1k');

    // U1.3 反相求和：Uo = -10(uiA + uiB)
    els.push('R8 in3a u3_m 10k');
    els.push('R9 in3b u3_m 10k');
    els.push('R_F3 u3_m out3 100k');
    els.push('R10 u3_p 0 5.1k');
    els.push('X_U1_3 u3_p u3_m VCC_POS VCC_NEG out3 TL084_UNIT');
    if (closed('J_IN3A', false)) els.push('R_J_IN3A dc_in1 in3a 1m');
    if (closed('J_IN3B', false)) els.push('R_J_IN3B dc_in2 in3b 1m');
    if (closed('H3', false)) els.push('R_L3 out3 0 5.1k');

    // U1.4 差分比例（原板第 4 个单元）：Uo = 10(uiB - uiA)
    els.push('R11 in4a u4_m 10k');
    els.push('R12 in4b u4_p 10k');
    els.push('R_F4 u4_m out4 100k');
    els.push('R13 u4_p 0 100k');
    els.push('X_U1_4 u4_p u4_m VCC_POS VCC_NEG out4 TL084_UNIT');
    if (closed('J_IN4A', false)) els.push('R_J_IN4A dc_in1 in4a 1m');
    if (closed('J_IN4B', false)) els.push('R_J_IN4B dc_in2 in4b 1m');
    if (closed('H4', false)) els.push('R_L4 out4 0 5.1k');

    return els;
  },
};

export default pcbExp1OpAmp;
