import type { PcbBoardDefinition } from '../types/lab';

/**
 * 实验八：直流差分放大电路 PCB（对应考题 9）
 *
 * 差分对 Q1/Q2（2N3904 / Q2N3904_B 微小失配），发射极各有 R3/R4=50Ω，
 * 中间调零电位器 RP3=100Ω（两端 rp3_a/rp3_b，抽头 q3_c）接 Q3 集电极。
 * Q3 为恒流源：R6=47k / R7=10k 分压偏置，R5=3k 到 VCC_NEG。
 *
 * 左右两侧直流分压：VCC_POS -> 5.1k -> 1k电位器 -> 5.1k -> VCC_NEG，
 * 默认 wiper=0.5 时抽头为 0V；左侧抽头 q1_b 另经 C_IN=10u 接 INPUT。
 */
export const pcbExp8DiffAmp: PcbBoardDefinition = {
  id: 'pcb-exp8',
  title: '实验八 · 直流差分放大电路 PCB',
  subtitle: 'Q1/Q2/Q3 2N3904 差分对 · 恒流源偏置 · 调零电位器 · 对应考题 9',
  examQuestions: [9],
  boardColor: '#631c6b',
  visualLayout: {
    boardTitleCn: '直流差分放大电路实验板',
    boardSubtitleEn: 'IOT-LAB @JNU SISSE · 2N3904×3',
    aspectRatio: '1 / 1.02',
    traces: [
      '80,150 920,150',
      '80,880 920,880',
      '100,880 100,950',
      '190,150 190,360 190,580 190,880',
      '220,150 220,220 220,320 220,440 220,680 220,780 220,880',
      '220,440 280,440 280,430 340,430 390,430',
      '390,150 390,190 390,290 390,430 390,530 390,620',
      '390,620 520,620 520,750 520,810 520,880',
      '650,150 650,190 650,290 650,430 650,530 650,620',
      '650,620 520,620',
      '840,150 840,220 840,320 840,440 840,680 840,780 840,880',
      '840,440 780,440 780,430 720,430 650,430',
      '300,150 300,400 300,510 300,600 300,720 300,830 300,880',
      '300,600 520,600 520,750',
      '100,480 140,480 340,480 340,430',
      '390,290 520,250 550,250',
      '520,620 520,700 520,750',
    ],
    resistors: [
      { ref: 'R1', x1: 39, y1: 19, x2: 39, y2: 29, nodeA: 'VCC_POS', nodeB: 'q1_c', resistance: 10000 },
      { ref: 'R2', x1: 65, y1: 19, x2: 65, y2: 29, nodeA: 'VCC_POS', nodeB: 'q2_c', resistance: 10000 },
      { ref: 'R3', x1: 39, y1: 53, x2: 39, y2: 62, nodeA: 'q1_e', nodeB: 'rp3_a', resistance: 50 },
      { ref: 'R4', x1: 65, y1: 53, x2: 65, y2: 62, nodeA: 'q2_e', nodeB: 'rp3_b', resistance: 50 },
      { ref: 'R5', x1: 52, y1: 81, x2: 52, y2: 88, nodeA: 'q3_e', nodeB: 'VCC_NEG', resistance: 3000 },
      { ref: 'R6', x1: 30, y1: 40, x2: 30, y2: 51, nodeA: 'VCC_POS', nodeB: 'q3_b', resistance: 47000 },
      { ref: 'R7', x1: 30, y1: 72, x2: 30, y2: 83, nodeA: 'q3_b', nodeB: 'VCC_NEG', resistance: 10000 },
      { ref: 'R8', x1: 22, y1: 22, x2: 22, y2: 32, nodeA: 'VCC_POS', nodeB: 'rp1_top', resistance: 5100 },
      { ref: 'R9', x1: 22, y1: 68, x2: 22, y2: 78, nodeA: 'rp1_bot', nodeB: 'VCC_NEG', resistance: 5100 },
      { ref: 'R10', x1: 84, y1: 22, x2: 84, y2: 32, nodeA: 'VCC_POS', nodeB: 'rp2_top', resistance: 5100 },
      { ref: 'R11', x1: 84, y1: 68, x2: 84, y2: 78, nodeA: 'rp2_bot', nodeB: 'VCC_NEG', resistance: 5100 },
    ],
    capacitors: [
      { ref: 'C_IN', x: 14, y: 48, kind: 'electrolytic' },
      { ref: 'C_OUT', x: 52, y: 25, kind: 'electrolytic' },
    ],
    transistors: [
      { ref: 'Q1', x: 39, y: 43 },
      { ref: 'Q2', x: 65, y: 43 },
      { ref: 'Q3', x: 52, y: 75 },
    ],
    leds: [
      { ref: 'LED1', x: 19, y: 36, color: 'red' },
      { ref: 'LED2', x: 19, y: 58, color: 'red' },
    ],
  },
  icLabel: 'Q1/Q2/Q3: 2N3904',
  testPoints: [
    { id: 'VCC_POS', label: 'VCC_POS (+12V)', nodeName: 'VCC_POS', x: 10, y: 15, kind: 'power', description: '+12V 电源排针' },
    { id: 'VCC_NEG', label: 'VCC_NEG (-12V)', nodeName: 'VCC_NEG', x: 90, y: 88, kind: 'power', description: '-12V 电源排针' },
    { id: 'GND', label: 'GND (0V)', nodeName: '0', x: 10, y: 95, kind: 'gnd', description: '公共参考地' },
    { id: 'Q1B', label: 'Q1B', nodeName: 'q1_b', x: 34, y: 43, kind: 'test', description: 'Q1 基极（左输入分压抽头）' },
    { id: 'Q1C', label: 'Q1C', nodeName: 'q1_c', x: 39, y: 29, kind: 'test', description: 'Q1 集电极' },
    { id: 'Q1E', label: 'Q1E', nodeName: 'q1_e', x: 39, y: 53, kind: 'test', description: 'Q1 发射极' },
    { id: 'Q2B', label: 'Q2B', nodeName: 'q2_b', x: 72, y: 43, kind: 'test', description: 'Q2 基极（右输入分压抽头）' },
    { id: 'Q2C', label: 'Q2C', nodeName: 'q2_c', x: 65, y: 29, kind: 'test', description: 'Q2 集电极' },
    { id: 'Q2E', label: 'Q2E', nodeName: 'q2_e', x: 65, y: 53, kind: 'test', description: 'Q2 发射极' },
    { id: 'Q3B', label: 'Q3B', nodeName: 'q3_b', x: 30, y: 60, kind: 'test', description: 'Q3 基极（恒流源偏置）' },
    { id: 'Q3C', label: 'Q3C', nodeName: 'q3_c', x: 52, y: 70, kind: 'test', description: 'Q3 集电极 / RP3 抽头' },
    { id: 'Q3E', label: 'Q3E', nodeName: 'q3_e', x: 52, y: 81, kind: 'test', description: 'Q3 发射极' },
    { id: 'INPUT', label: 'INPUT 交流输入', nodeName: 'INPUT', x: 10, y: 48, kind: 'input', description: '经 C_IN=10u 接 q1_b' },
    { id: 'OUT1', label: 'OUT1 单端输出', nodeName: 'q1_c', x: 55, y: 25, kind: 'output', description: 'Q1 集电极单端输出（OUT1=Q1C）' },
  ],
  jumpers: [],
  potentiometers: [
    {
      id: 'RP1',
      label: 'RP1',
      description: 'RP1 1kΩ 左输入调零电位器：VCC_POS->R8(5.1k)->RP1(1k)->R9(5.1k)->VCC_NEG 分压，抽头接 q1_b；默认 wiper=0.5 约 0V。',
      resistance: 1000,
      wiper: 0.5,
      x: 22,
      y: 44,
    },
    {
      id: 'RP2',
      label: 'RP2',
      description: 'RP2 1kΩ 右输入调零电位器：VCC_POS->R10(5.1k)->RP2(1k)->R11(5.1k)->VCC_NEG 分压，抽头接 q2_b；默认 wiper=0.5 约 0V。',
      resistance: 1000,
      wiper: 0.5,
      x: 84,
      y: 44,
    },
    {
      id: 'RP3',
      label: 'RP3',
      description: 'RP3 100Ω 调零电位器：两端 rp3_a/rp3_b 分别接 R3/R4，抽头 q3_c 接 Q3 集电极；默认 wiper=0.5 平衡。',
      resistance: 100,
      wiper: 0.5,
      x: 52,
      y: 62,
    },
  ],
  measurableResistors: [
    { ref: 'R1', nodeA: 'VCC_POS', nodeB: 'q1_c', resistance: 10000, label: 'R1 10kΩ' },
    { ref: 'R2', nodeA: 'VCC_POS', nodeB: 'q2_c', resistance: 10000, label: 'R2 10kΩ' },
    { ref: 'R3', nodeA: 'q1_e', nodeB: 'rp3_a', resistance: 50, label: 'R3 50Ω' },
    { ref: 'R4', nodeA: 'q2_e', nodeB: 'rp3_b', resistance: 50, label: 'R4 50Ω' },
    { ref: 'R5', nodeA: 'q3_e', nodeB: 'VCC_NEG', resistance: 3000, label: 'R5 3kΩ' },
    { ref: 'R6', nodeA: 'VCC_POS', nodeB: 'q3_b', resistance: 47000, label: 'R6 47kΩ' },
    { ref: 'R7', nodeA: 'q3_b', nodeB: 'VCC_NEG', resistance: 10000, label: 'R7 10kΩ' },
    { ref: 'R8', nodeA: 'VCC_POS', nodeB: 'rp1_top', resistance: 5100, label: 'R8 5.1kΩ' },
    { ref: 'R9', nodeA: 'rp1_bot', nodeB: 'VCC_NEG', resistance: 5100, label: 'R9 5.1kΩ' },
    { ref: 'R10', nodeA: 'VCC_POS', nodeB: 'rp2_top', resistance: 5100, label: 'R10 5.1kΩ' },
    { ref: 'R11', nodeA: 'rp2_bot', nodeB: 'VCC_NEG', resistance: 5100, label: 'R11 5.1kΩ' },
  ],
  buildSpiceElements: (state) => {
    const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
    const w1 = clamp01(state.pots['RP1'] ?? 0.5);
    const w2 = clamp01(state.pots['RP2'] ?? 0.5);
    const w3 = clamp01(state.pots['RP3'] ?? 0.5);
    const els: string[] = [];

    els.push('* ---- pcb-exp8: DC differential amplifier ----');

    // 左侧直流输入分压：VCC_POS -> R8 -> RP1 -> R9 -> VCC_NEG，抽头 q1_b
    els.push('R8 VCC_POS rp1_top 5.1k');
    els.push(`R_RP1_TOP rp1_top q1_b ${Math.max(1, (1 - w1) * 1000).toFixed(0)}`);
    els.push(`R_RP1_BOT q1_b rp1_bot ${Math.max(1, w1 * 1000).toFixed(0)}`);
    els.push('R9 rp1_bot VCC_NEG 5.1k');
    els.push('C_IN INPUT q1_b 10u');

    // 右侧直流输入分压：VCC_POS -> R10 -> RP2 -> R11 -> VCC_NEG，抽头 q2_b
    els.push('R10 VCC_POS rp2_top 5.1k');
    els.push(`R_RP2_TOP rp2_top q2_b ${Math.max(1, (1 - w2) * 1000).toFixed(0)}`);
    els.push(`R_RP2_BOT q2_b rp2_bot ${Math.max(1, w2 * 1000).toFixed(0)}`);
    els.push('R11 rp2_bot VCC_NEG 5.1k');

    // 差分对 Q1/Q2 + 集电极电阻
    els.push('R1 VCC_POS q1_c 10k');
    els.push('R2 VCC_POS q2_c 10k');
    els.push('Q1 q1_c q1_b q1_e Q2N3904');
    els.push('Q2 q2_c q2_b q2_e Q2N3904_B');

    // 发射极电阻 + RP3 调零电位器（两端 rp3_a/rp3_b，抽头 q3_c）
    els.push('R3 q1_e rp3_a 50');
    els.push('R4 q2_e rp3_b 50');
    els.push(`R_RP3_A rp3_a q3_c ${Math.max(1, (1 - w3) * 100).toFixed(2)}`);
    els.push(`R_RP3_B q3_c rp3_b ${Math.max(1, w3 * 100).toFixed(2)}`);

    // 恒流源 Q3：R6/R7 分压偏置，R5=3k 到 VCC_NEG
    els.push('R6 VCC_POS q3_b 47k');
    els.push('R7 q3_b VCC_NEG 10k');
    els.push('Q3 q3_c q3_b q3_e Q2N3904');
    els.push('R5 q3_e VCC_NEG 3k');

    return els;
  },
};

export default pcbExp8DiffAmp;
