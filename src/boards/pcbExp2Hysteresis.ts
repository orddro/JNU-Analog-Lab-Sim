import type { PcbBoardDefinition } from '../types/lab';

/**
 * 实验二：滞回比较器 PCB（对应考题 3）
 *
 * 左上角 U1.4 为同相滞回比较器（题 3 核心）：
 *   VCC_POS -> R14(100k) -> PR2(100k 电位器) -> R15(100k) -> VCC_NEG
 *   抽头 v_ref 可在 ±12V 下从 -4V 调到 +4V；默认 wiper=0.725 得 v_ref≈+1.8V
 *   H15 默认断开，闭合时把 v_ref 短接到 GND（V_ref=0）。
 *
 * 右上角 U1.3 为反相滞回比较器（对照用）：
 *   输入 in3 -> R10 -> u3_m，u3_p 经 R6 接地，并经 R9 串 R8 接 out3_z；
 *   H13 闭合短路 R8。运放输出 u3_out 经 R_lim=1k 到 out3_z，
 *   out3_z 对地用两只 D1N4735A 反向串联（阳极-阳极）限幅约 ±6.9V。
 */
export const pcbExp2Hysteresis: PcbBoardDefinition = {
  id: 'pcb-exp2',
  title: '实验二 · 滞回比较器 PCB',
  subtitle: 'LM324N 四运放 · 同相/反相滞回比较器 · 对应考题 3',
  examQuestions: [3],
  boardColor: '#631c6b',
  visualLayout: {
    boardTitleCn: '积分微分与滞回比较器实验板',
    boardSubtitleEn: 'IOT-LAB @JNU SISSE · LM324N',
    aspectRatio: '1.1 / 1',
    traces: [
      // 顶部参考分压：VCC_POS -> R14 -> PR2 -> R15 -> VCC_NEG
      '90,140 160,140',
      '250,140 330,140 410,140',
      '500,140 910,140',
      // PR2 抽头 -> V_ref -> R11 -> U4(-) & H15 -> GND
      '330,140 330,230 180,230 180,290 230,290',
      '180,290 130,290 130,380 130,450 90,450 90,880',
      '320,290 334,290 334,425',
      // 左上：同相滞回 U4
      '100,540 180,540',
      '270,540 315,540 315,455 334,455',
      '315,455 315,360 320,360',
      '410,360 440,360 440,440 388,440',
      '440,440 470,440',
      // 右上：反相滞回 U3
      '550,290 610,290',
      '700,290 714,290 714,425',
      '610,455 714,455',
      '714,455 745,455 745,350 760,350',
      '840,350 865,350 865,530 840,530',
      '760,530 745,530 745,455',
      '760,530 760,440 800,440 840,440 840,530',
      '768,440 770,440',
      '865,530 910,530 910,610',
      '910,420 910,530',
      // 底部电源指示灯
      '350,820 350,850',
      '650,820 650,850',
    ],
    resistors: [
      { ref: 'R14', x1: 16, y1: 14, x2: 25, y2: 14, nodeA: 'VCC_POS', nodeB: 'r14_mid', resistance: 100000, labelPos: 'bottom' },
      { ref: 'R15', x1: 41, y1: 14, x2: 50, y2: 14, nodeA: 'r15_mid', nodeB: 'VCC_NEG', resistance: 100000, labelPos: 'bottom' },
      { ref: 'R11', x1: 23, y1: 29, x2: 32, y2: 29, nodeA: 'v_ref', nodeB: 'u4_m', resistance: 10000, labelPos: 'top' },
      { ref: 'R13', x1: 18, y1: 54, x2: 27, y2: 54, nodeA: 'in4', nodeB: 'u4_p', resistance: 10000, labelPos: 'bottom' },
      { ref: 'R12', x1: 32, y1: 36, x2: 41, y2: 36, nodeA: 'u4_p', nodeB: 'out4', resistance: 100000, labelPos: 'top' },
      { ref: 'R10', x1: 61, y1: 29, x2: 70, y2: 29, nodeA: 'in3', nodeB: 'u3_m', resistance: 10000, labelPos: 'top' },
      { ref: 'R6', x1: 61, y1: 45.5, x2: 69, y2: 45.5, nodeA: 'u3_p', nodeB: '0', resistance: 10000, labelPos: 'bottom' },
      { ref: 'R9', x1: 76, y1: 35, x2: 84, y2: 35, nodeA: 'u3_p', nodeB: 'h13_a', resistance: 10000, labelPos: 'top' },
      { ref: 'R8', x1: 76, y1: 53, x2: 84, y2: 53, nodeA: 'h13_a', nodeB: 'out3_z', resistance: 100000, labelPos: 'bottom' },
      { ref: 'R_lim', x1: 91, y1: 42, x2: 91, y2: 51, nodeA: 'u3_out', nodeB: 'out3_z', resistance: 1000, labelPos: 'left' },
    ],
    ics: [
      { ref: 'LM324N', x: 50, y: 66, w: 18, h: 10 },
    ],
    opAmpSymbols: [
      { x: 36, y: 44, plusTop: false, label: 'U4' },
      { x: 74, y: 44, plusTop: false, label: 'U3' },
    ],
    sectionLabels: [
      { text: '同相滞回比较器', x: 26, y: 21 },
      { text: '反相滞回比较器', x: 74, y: 21 },
    ],
    leds: [
      { ref: 'LED1', x: 35, y: 85, color: 'red' },
      { ref: 'LED2', x: 65, y: 85, color: 'red' },
    ],
  },
  icLabel: 'LM324N',
  testPoints: [
    { id: 'VCC_POS', label: 'VCC_POS (+12V)', nodeName: 'VCC_POS', x: 9, y: 14, kind: 'power', description: '+12V 电源排针' },
    { id: 'VCC_NEG', label: 'VCC_NEG (-12V)', nodeName: 'VCC_NEG', x: 91, y: 14, kind: 'power', description: '-12V 电源排针' },
    { id: 'GND', label: 'GND (0V)', nodeName: '0', x: 9, y: 88, kind: 'gnd', description: '公共参考地' },
    { id: 'V_ref', label: 'V_ref 参考电压', nodeName: 'v_ref', x: 18, y: 29, kind: 'test', description: '同相滞回比较器参考分压抽头（默认约 +1.8V）' },
    { id: 'IN4', label: 'IN4 同相滞回输入', nodeName: 'in4', x: 10, y: 54, kind: 'input', description: '同相滞回比较器输入' },
    { id: 'OUT4', label: 'OUT4 同相滞回输出', nodeName: 'out4', x: 47, y: 44, kind: 'output', description: '同相滞回比较器输出' },
    { id: 'IN3', label: 'IN3 反相滞回输入', nodeName: 'in3', x: 55, y: 29, kind: 'input', description: '反相滞回比较器输入' },
    { id: 'OUT3', label: 'OUT3 反相滞回输出', nodeName: 'out3_z', x: 91, y: 61, kind: 'output', description: '反相滞回比较器钳位输出（约 ±6.9V）' },
  ],
  jumpers: [
    {
      id: 'H15',
      label: 'H15',
      description: '闭合时把 v_ref 短接到 GND（默认断开）',
      closed: false,
      x: 13,
      y: 38,
      nodeA: 'v_ref',
      nodeB: '0',
    },
    {
      id: 'H13',
      label: 'H13',
      description: '闭合时短路 R8=100k（默认断开），反相滞回只保留 R9=10k 反馈',
      closed: false,
      x: 80,
      y: 44,
      nodeA: 'h13_a',
      nodeB: 'out3_z',
    },
  ],
  potentiometers: [
    {
      id: 'PR2',
      label: 'PR2',
      description: 'PR2 100kΩ V_ref 调节电位器：接在 R14 与 R15 之间：VCC_POS->R14(100k)->PR2(100k)->R15(100k)->VCC_NEG，抽头 v_ref；默认 wiper=0.725，v_ref≈+1.8V（±12V 下可调约 -4V~+4V）。',
      resistance: 100000,
      wiper: 0.725,
      x: 33,
      y: 14,
    },
  ],
  measurableResistors: [
    { ref: 'R14', nodeA: 'VCC_POS', nodeB: 'r14_mid', resistance: 100000, label: 'R14 100kΩ' },
    { ref: 'R15', nodeA: 'r15_mid', nodeB: 'VCC_NEG', resistance: 100000, label: 'R15 100kΩ' },
    { ref: 'R11', nodeA: 'v_ref', nodeB: 'u4_m', resistance: 10000, label: 'R11 10kΩ' },
    { ref: 'R13', nodeA: 'in4', nodeB: 'u4_p', resistance: 10000, label: 'R13 10kΩ' },
    { ref: 'R12', nodeA: 'u4_p', nodeB: 'out4', resistance: 100000, label: 'R12 100kΩ' },
    { ref: 'R10', nodeA: 'in3', nodeB: 'u3_m', resistance: 10000, label: 'R10 10kΩ' },
    { ref: 'R6', nodeA: 'u3_p', nodeB: '0', resistance: 10000, label: 'R6 10kΩ' },
    { ref: 'R9', nodeA: 'u3_p', nodeB: 'h13_a', resistance: 10000, label: 'R9 10kΩ' },
    { ref: 'R8', nodeA: 'h13_a', nodeB: 'out3_z', resistance: 100000, label: 'R8 100kΩ' },
    { ref: 'R_lim', nodeA: 'u3_out', nodeB: 'out3_z', resistance: 1000, label: 'R_lim 1kΩ' },
  ],
  buildSpiceElements: (state) => {
    const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
    const w = clamp01(state.pots['PR2'] ?? 0.725);
    const closed = (id: string, fallback: boolean) => state.jumpers[id] ?? fallback;
    const R = 100000;
    const topPart = Math.max(1, (1 - w) * R);
    const botPart = Math.max(1, w * R);
    const els: string[] = [];

    els.push('* ---- pcb-exp2: LM324N hysteresis comparators ----');

    // V_ref 分压：VCC_POS -> R14 -> PR2 -> R15 -> VCC_NEG（wiper 从下端起算）
    els.push('R14 VCC_POS r14_mid 100k');
    els.push(`R_PR2_TOP r14_mid v_ref ${topPart.toFixed(0)}`);
    els.push(`R_PR2_BOT v_ref r15_mid ${botPart.toFixed(0)}`);
    els.push('R15 r15_mid VCC_NEG 100k');
    if (closed('H15', false)) els.push('R_H15 v_ref 0 1m');

    // U1.4 同相滞回比较器（题 3 核心）
    els.push('R11 v_ref u4_m 10k');
    els.push('R13 in4 u4_p 10k');
    els.push('R12 u4_p out4 100k');
    els.push('X_U4 u4_p u4_m VCC_POS VCC_NEG out4 LM324_UNIT');

    // U1.3 反相滞回比较器（对照）
    els.push('R10 in3 u3_m 10k');
    els.push('R6 u3_p 0 10k');
    els.push('R9 u3_p h13_a 10k');
    els.push('R8 h13_a out3_z 100k');
    if (closed('H13', false)) els.push('R_H13 h13_a out3_z 1m');
    els.push('R_lim u3_out out3_z 1k');
    els.push('X_U3 u3_p u3_m VCC_POS VCC_NEG u3_out LM324_UNIT');
    // 两只 D1N4735A 反向串联（阳极-阳极，中间节点 z_mid）对地双向限幅 ≈ ±6.9V
    els.push('D1 z_mid out3_z D1N4735A');
    els.push('D2 z_mid 0 D1N4735A');

    return els;
  },
};

export default pcbExp2Hysteresis;
