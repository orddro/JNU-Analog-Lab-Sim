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
  boardColor: '#631c6b',
  visualLayout: {
    boardTitleCn: '集成运放基本运算电路实验板',
    boardSubtitleEn: 'IOT-LAB @JNU SISSE · TL084CN',
    aspectRatio: '1 / 1.02',
    traces: [
      // 左上：差分比例 U1.4
      '90,220 140,220 190,220',
      '270,220 310,220 310,260 324,260',
      '310,220 310,150 320,150',
      '400,150 430,150 430,275 378,275',
      '90,330 140,330 190,330',
      '270,330 310,330 310,290 324,290',
      '310,330 310,390 320,390',
      '430,275 460,275',
      '460,275 460,330 460,380',
      '460,440 460,460',
      // 右上：反相求和 U1.3
      '550,210 600,210 630,210',
      '550,310 600,310 630,310',
      '710,210 730,210 730,260 744,260',
      '710,310 730,310 730,260',
      '730,210 730,150 750,150',
      '830,150 860,150 860,275 798,275',
      '744,290 725,290 725,380 730,380',
      '860,275 900,275',
      '900,275 900,335 900,375',
      '900,445 900,465',
      // 左下：反相比例 U1.1
      '90,670 140,670 190,670',
      '270,670 310,670 310,705 324,705',
      '310,670 310,610 320,610',
      '400,610 430,610 430,720 378,720',
      '324,735 300,735 300,800 280,800',
      '430,720 460,720',
      '460,720 460,775 460,810',
      '460,880 460,900',
      // 右下：同相比例 U1.2
      '550,800 600,800 630,800',
      '710,800 730,800 730,735 744,735',
      '744,705 725,705 725,670 710,670',
      '725,670 725,610 750,610',
      '830,610 860,610 860,720 798,720',
      '860,720 900,720',
      '900,720 900,775 900,810',
      '900,880 900,900',
      // 中央电源与电位器
      '100,440 100,560',
      '180,500 215,500',
      '785,500 820,500',
      '90,100 120,100',
      '90,900 120,900',
      '870,900 900,900',
    ],
    resistors: [
      // 左上：差分比例
      { ref: 'R11', x1: 19, y1: 22, x2: 27, y2: 22, nodeA: 'in4a', nodeB: 'u4_m', resistance: 10000, labelPos: 'top' },
      { ref: 'R12', x1: 19, y1: 33, x2: 27, y2: 33, nodeA: 'in4b', nodeB: 'u4_p', resistance: 10000, labelPos: 'bottom' },
      { ref: 'R_F4', x1: 32, y1: 15, x2: 40, y2: 15, nodeA: 'u4_m', nodeB: 'out4', resistance: 100000, labelPos: 'top' },
      { ref: 'R13', x1: 32, y1: 39, x2: 40, y2: 39, nodeA: 'u4_p', nodeB: '0', resistance: 100000, labelPos: 'bottom' },
      { ref: 'R_L4', x1: 46, y1: 38, x2: 46, y2: 44, nodeA: 'out4', nodeB: '0', resistance: 5100, labelPos: 'left' },
      // 右上：反相求和
      { ref: 'R8', x1: 63, y1: 21, x2: 71, y2: 21, nodeA: 'in3a', nodeB: 'u3_m', resistance: 10000, labelPos: 'top' },
      { ref: 'R9', x1: 63, y1: 31, x2: 71, y2: 31, nodeA: 'in3b', nodeB: 'u3_m', resistance: 10000, labelPos: 'bottom' },
      { ref: 'R_F3', x1: 75, y1: 15, x2: 83, y2: 15, nodeA: 'u3_m', nodeB: 'out3', resistance: 100000, labelPos: 'top' },
      { ref: 'R10', x1: 73, y1: 38, x2: 81, y2: 38, nodeA: 'u3_p', nodeB: '0', resistance: 5100, labelPos: 'bottom' },
      { ref: 'R_L3', x1: 90, y1: 37.5, x2: 90, y2: 44.5, nodeA: 'out3', nodeB: '0', resistance: 5100, labelPos: 'left' },
      // 左下：反相比例
      { ref: 'R1', x1: 19, y1: 67, x2: 27, y2: 67, nodeA: 'in1', nodeB: 'u1_m', resistance: 10000, labelPos: 'top' },
      { ref: 'R_F1', x1: 32, y1: 61, x2: 40, y2: 61, nodeA: 'u1_m', nodeB: 'out1', resistance: 100000, labelPos: 'top' },
      { ref: 'R2', x1: 20, y1: 80, x2: 28, y2: 80, nodeA: 'u1_p', nodeB: '0', resistance: 9100, labelPos: 'bottom' },
      { ref: 'R_L1', x1: 46, y1: 81, x2: 46, y2: 88, nodeA: 'out1', nodeB: '0', resistance: 5100, labelPos: 'left' },
      // 右下：同相比例
      { ref: 'R5', x1: 63, y1: 67, x2: 71, y2: 67, nodeA: 'u2_m', nodeB: '0', resistance: 10000, labelPos: 'top' },
      { ref: 'R_F2', x1: 75, y1: 61, x2: 83, y2: 61, nodeA: 'u2_m', nodeB: 'out2', resistance: 100000, labelPos: 'top' },
      { ref: 'R6', x1: 63, y1: 80, x2: 71, y2: 80, nodeA: 'in2', nodeB: 'u2_p', resistance: 9100, labelPos: 'bottom' },
      { ref: 'R_L2', x1: 90, y1: 81, x2: 90, y2: 88, nodeA: 'out2', nodeB: '0', resistance: 5100, labelPos: 'left' },
    ],
    ics: [
      { ref: 'TL084CN', x: 50, y: 50, w: 18, h: 10 },
    ],
    opAmpSymbols: [
      { x: 35, y: 27.5, plusTop: false, label: 'U1.4' },
      { x: 77, y: 27.5, plusTop: false, label: 'U1.3' },
      { x: 35, y: 72, plusTop: false, label: 'U1.1' },
      { x: 77, y: 72, plusTop: false, label: 'U1.2' },
    ],
    sectionLabels: [
      { text: '差分比例', x: 26, y: 11 },
      { text: '反相求和', x: 72, y: 11 },
      { text: '反相比例', x: 26, y: 57 },
      { text: '同相比例', x: 72, y: 57 },
    ],
    leds: [
      { ref: 'LED1', x: 10, y: 44, color: 'red' },
      { ref: 'LED2', x: 10, y: 56, color: 'red' },
    ],
  },
  icLabel: 'TL084CN',
  testPoints: [
    { id: 'VCC_POS', label: 'VCC_POS (+12V)', nodeName: 'VCC_POS', x: 9, y: 90, kind: 'power', description: '+12V 电源排针' },
    { id: 'VCC_NEG', label: 'VCC_NEG (-12V)', nodeName: 'VCC_NEG', x: 9, y: 10, kind: 'power', description: '-12V 电源排针' },
    { id: 'GND', label: 'GND (0V)', nodeName: '0', x: 90, y: 92, kind: 'gnd', description: '公共参考地' },
    { id: 'IN-1', label: 'IN-1 反相比例输入', nodeName: 'in1', x: 9, y: 67, kind: 'input', description: 'U1.1 反相比例电路输入（J_IN1 之后）' },
    { id: 'OUT-1', label: 'OUT-1 反相比例输出', nodeName: 'out1', x: 46, y: 72, kind: 'output', description: 'U1.1 反相比例输出' },
    { id: 'IN-2', label: 'IN-2 同相比例输入', nodeName: 'in2', x: 55, y: 80, kind: 'input', description: 'U1.2 同相比例电路输入（J_IN2 之后）' },
    { id: 'OUT-2', label: 'OUT-2 同相比例输出', nodeName: 'out2', x: 90, y: 72, kind: 'output', description: 'U1.2 同相比例输出' },
    { id: 'IN-3A', label: 'IN-3A 反相求和输入 A', nodeName: 'in3a', x: 55, y: 21, kind: 'input', description: 'U1.3 反相求和 A 路输入' },
    { id: 'IN-3B', label: 'IN-3B 反相求和输入 B', nodeName: 'in3b', x: 55, y: 31, kind: 'input', description: 'U1.3 反相求和 B 路输入' },
    { id: 'OUT-3', label: 'OUT-3 反相求和输出', nodeName: 'out3', x: 90, y: 27.5, kind: 'output', description: 'U1.3 反相求和输出' },
    { id: 'IN-4A', label: 'IN-4A 差分比例输入 A', nodeName: 'in4a', x: 9, y: 22, kind: 'input', description: 'U1.4 差分比例反相输入支路' },
    { id: 'IN-4B', label: 'IN-4B 差分比例输入 B', nodeName: 'in4b', x: 9, y: 33, kind: 'input', description: 'U1.4 差分比例同相输入支路' },
    { id: 'OUT-4', label: 'OUT-4 差分比例输出', nodeName: 'out4', x: 46, y: 27.5, kind: 'output', description: 'U1.4 差分比例输出' },
  ],
  jumpers: [
    { id: 'J_IN1', label: 'J_IN1', description: 'dc_in1 → in1（默认断开）', closed: false, x: 14, y: 67, nodeA: 'dc_in1', nodeB: 'in1' },
    { id: 'H1', label: 'H1', description: 'out1 → GND，接入 R_L1=5.1k（默认断开）', closed: false, x: 46, y: 77, nodeA: 'out1', nodeB: '0' },
    { id: 'J_IN2', label: 'J_IN2', description: 'dc_in2 → in2（默认断开）', closed: false, x: 60, y: 80, nodeA: 'dc_in2', nodeB: 'in2' },
    { id: 'H2', label: 'H2', description: 'out2 → GND，接入 R_L2=5.1k（默认断开）', closed: false, x: 90, y: 77, nodeA: 'out2', nodeB: '0' },
    { id: 'J_IN3A', label: 'J_IN3A', description: 'dc_in1 → in3a（默认断开）', closed: false, x: 60, y: 21, nodeA: 'dc_in1', nodeB: 'in3a' },
    { id: 'J_IN3B', label: 'J_IN3B', description: 'dc_in2 → in3b（默认断开）', closed: false, x: 60, y: 31, nodeA: 'dc_in2', nodeB: 'in3b' },
    { id: 'H3', label: 'H3', description: 'out3 → GND，接入 R_L3=5.1k（默认断开）', closed: false, x: 90, y: 33, nodeA: 'out3', nodeB: '0' },
    { id: 'J_IN4A', label: 'J_IN4A', description: 'dc_in1 → in4a（默认断开）', closed: false, x: 14, y: 22, nodeA: 'dc_in1', nodeB: 'in4a' },
    { id: 'J_IN4B', label: 'J_IN4B', description: 'dc_in2 → in4b（默认断开）', closed: false, x: 14, y: 33, nodeA: 'dc_in2', nodeB: 'in4b' },
    { id: 'H4', label: 'H4', description: 'out4 → GND，接入 R_L4=5.1k（默认断开）', closed: false, x: 46, y: 33, nodeA: 'out4', nodeB: '0' },
  ],
  potentiometers: [
    {
      id: 'RP1',
      label: 'RP1',
      description: 'RP1 100kΩ 可调直流分压：上下各串 330kΩ 接 VCC_POS / VCC_NEG，wiper 输出 dc_in1（范围约 -1.6V ~ +1.6V）；默认 wiper=0.5167。',
      resistance: 100000,
      wiper: 0.5167,
      x: 18,
      y: 50,
    },
    {
      id: 'RP2',
      label: 'RP2',
      description: 'RP2 100kΩ 可调直流分压：上下各串 330kΩ 接 VCC_POS / VCC_NEG，wiper 输出 dc_in2（范围约 -1.6V ~ +1.6V）；默认 wiper=0.5（0V）。',
      resistance: 100000,
      wiper: 0.5,
      x: 82,
      y: 50,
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
