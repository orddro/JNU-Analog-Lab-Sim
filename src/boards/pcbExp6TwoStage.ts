import type { PcbBoardDefinition } from '../types/lab';

/**
 * 实验三/六：两级交流放大与负反馈 PCB（对应考题 5、7、8）
 *
 * 电源从 VCC_IN 进入，经 D_fuse 硅二极管（约 0.8V 压降，4mA 附近）到
 * 内部电源轨 vcc_r1，因此 VCC_IN 要调到 12.8V 才能得到 vcc_r1≈12.0V。
 *
 * Q1 第一级：R1=20k -> PR1(200k 变阻器，默认 wiper=.22) -> q1_b -> R2=10k
 * Q2 第二级：R3=20k -> PR2(200k 变阻器，默认 wiper=.28) -> q2_b -> R4=10k
 *
 * J_BRIDGE 默认闭合（out1->q2_b）；逐级调试题 5/7 要先拔掉。
 * J_LOAD 默认断开，闭合时把 R7=10k 并入 out2。
 * J_FB 默认断开，闭合时 out2 经 R9=2.18k 接回 q1_e（R_E1 上端，未被 C_E 旁路）
 * 构成电压串联负反馈：F = RE1/(RE1+R9) = 100/2280，Auf ≈ 1 + 2180/100 = 22.8。
 */
export const pcbExp6TwoStage: PcbBoardDefinition = {
  id: 'pcb-exp6',
  title: '实验三/六 · 两级交流放大与负反馈 PCB',
  subtitle: '两级 2N3904 交流放大 · 逐级调试 / 静态工作点移动 / 负反馈 · 对应考题 5、7、8',
  examQuestions: [5, 7, 8],
  boardColor: '#1c4c84',
  visualLayout: {
    boardTitleCn: '两级交流放大电路实验板',
    boardSubtitleEn: 'IOT-LAB @JNU SISSE',
    aspectRatio: '1 / 1.02',
    traces: [
      '190,170 880,170',
      '100,100 220,100',
      '320,100 320,170',
      '110,880 880,880',
      '190,170 190,190 190,290 190,390 190,560 190,650 190,780 190,880',
      '100,490 150,490 150,650 190,650',
      '190,560 260,490',
      '320,170 320,190 320,290 320,420 260,490 320,560 320,620 320,720 320,780 320,880',
      '320,780 400,780 400,820 400,880 320,880',
      '320,350 390,350 430,350 430,250 480,250 480,520 570,520',
      '570,170 570,190 570,290 570,390 570,520 700,510',
      '700,170 700,190 700,290 700,420 700,510 700,600 700,780 700,880',
      '700,420 790,400 810,510 810,680 810,780 810,880',
      '570,520 570,620 570,780 570,880',
      '320,560 430,680 450,680 550,680 660,680 810,680',
      '790,170 790,190',
      '880,170 880,190 880,290 880,880',
    ],
    resistors: [
      { ref: 'FUSE', x1: 22, y1: 10, x2: 32, y2: 10, nodeA: 'VCC_IN', nodeB: 'vcc_r1', isFuse: true },
      { ref: 'R1', x1: 19, y1: 19, x2: 19, y2: 29, nodeA: 'vcc_r1', nodeB: 'n1_pr1_top', resistance: 20000 },
      { ref: 'R2', x1: 19, y1: 78, x2: 19, y2: 88, nodeA: 'q1_b', nodeB: '0', resistance: 10000 },
      { ref: 'R_C', x1: 32, y1: 19, x2: 32, y2: 29, nodeA: 'vcc_r1', nodeB: 'q1_c', resistance: 3000 },
      { ref: 'R_E1', x1: 32, y1: 62, x2: 32, y2: 72, nodeA: 'q1_e', nodeB: 'q1_e_mid', resistance: 100 },
      { ref: 'R_E2', x1: 32, y1: 78, x2: 32, y2: 88, nodeA: 'q1_e_mid', nodeB: '0', resistance: 1000 },
      { ref: 'R3', x1: 57, y1: 19, x2: 57, y2: 29, nodeA: 'vcc_r1', nodeB: 'n2_pr2_top', resistance: 20000 },
      { ref: 'R4', x1: 57, y1: 78, x2: 57, y2: 88, nodeA: 'q2_b', nodeB: '0', resistance: 10000 },
      { ref: 'R5', x1: 70, y1: 19, x2: 70, y2: 29, nodeA: 'vcc_r1', nodeB: 'q2_c', resistance: 3000 },
      { ref: 'R6', x1: 70, y1: 78, x2: 70, y2: 88, nodeA: 'q2_e', nodeB: '0', resistance: 200 },
      { ref: 'R7', x1: 81, y1: 78, x2: 81, y2: 88, nodeA: 'out2', nodeB: '0', resistance: 10000 },
      { ref: 'R8', x1: 88, y1: 19, x2: 88, y2: 29, nodeA: 'led1_k', nodeB: '0', resistance: 5100 },
      { ref: 'R9', x1: 45, y1: 68, x2: 55, y2: 68, nodeA: 'R9_B', nodeB: 'R9_A', resistance: 2180 },
    ],
    capacitors: [
      { ref: 'C1', x: 19, y: 65, kind: 'electrolytic' },
      { ref: 'C2', x: 39, y: 35, kind: 'electrolytic' },
      { ref: 'C3', x: 79, y: 40, kind: 'electrolytic' },
      { ref: 'CE', x: 40, y: 82, kind: 'electrolytic' },
    ],
    transistors: [
      { ref: 'Q1', x: 26, y: 49 },
      { ref: 'Q2', x: 70, y: 51 },
    ],
    leds: [
      { ref: 'LED1', x: 79, y: 17, color: 'green' },
    ],
  },
  icLabel: 'Q1/Q2: 2N3904',
  testPoints: [
    { id: 'VCC_IN', label: 'VCC_IN 电源输入', nodeName: 'VCC_IN', x: 10, y: 10, kind: 'power', description: '电源输入（补偿 FUSE 压降要调 12.8V，使 R1 上端 vcc_r1=12.0V）' },
    { id: 'R1_TOP', label: 'R1_TOP (vcc_r1)', nodeName: 'vcc_r1', x: 32, y: 17, kind: 'test', description: '内部电源轨 vcc_r1（R1 上端，应为 12.0V）' },
    { id: 'GND', label: 'GND (0V)', nodeName: '0', x: 50, y: 88, kind: 'gnd', description: '公共参考地' },
    { id: 'GND1', label: 'GND1', nodeName: '0', x: 11, y: 88, kind: 'gnd', description: '电源排针 GND1（内部连通 GND）' },
    { id: 'GND2', label: 'GND2', nodeName: '0', x: 88, y: 88, kind: 'gnd', description: '电源排针 GND2（内部连通 GND）' },
    { id: 'IN', label: 'IN (sig_in)', nodeName: 'sig_in', x: 10, y: 49, kind: 'input', description: '交流信号输入（经 C1=10u 到 Q1B）' },
    { id: 'Q1B', label: 'Q1B', nodeName: 'q1_b', x: 19, y: 56, kind: 'test', description: 'Q1 基极' },
    { id: 'Q1C', label: 'Q1C', nodeName: 'q1_c', x: 32, y: 42, kind: 'test', description: 'Q1 集电极' },
    { id: 'Q1E', label: 'Q1E', nodeName: 'q1_e', x: 32, y: 56, kind: 'test', description: 'Q1 发射极（R_E1 上端）' },
    { id: 'OUT1', label: 'OUT1 第一级输出', nodeName: 'out1', x: 43, y: 25, kind: 'output', description: '第一级输出（C2 之后）' },
    { id: 'Q2B', label: 'Q2B', nodeName: 'q2_b', x: 57, y: 52, kind: 'test', description: 'Q2 基极' },
    { id: 'Q2C', label: 'Q2C', nodeName: 'q2_c', x: 70, y: 42, kind: 'test', description: 'Q2 集电极' },
    { id: 'Q2E', label: 'Q2E', nodeName: 'q2_e', x: 70, y: 60, kind: 'test', description: 'Q2 发射极' },
    { id: 'OUT2', label: 'OUT2 第二级输出', nodeName: 'out2', x: 81, y: 51, kind: 'output', description: '第二级输出（C3 之后）' },
    { id: 'R9_A', label: 'R9_A', nodeName: 'R9_A', x: 55, y: 63, kind: 'test', description: 'R9 负反馈电阻 A 端（断电测 R9 用）' },
    { id: 'R9_B', label: 'R9_B', nodeName: 'R9_B', x: 45, y: 63, kind: 'test', description: 'R9 负反馈电阻 B 端（断电测 R9 用）' },
  ],
  jumpers: [
    {
      id: 'J_BRIDGE',
      label: 'J_BRIDGE 级间桥接跳线',
      description: '闭合：out1 -> q2_b（默认闭合）；断开：两级完全独立，可逐级调试',
      closed: false,
      x: 48,
      y: 52,
      nodeA: 'out1',
      nodeB: 'q2_b',
    },
    {
      id: 'J_LOAD',
      label: 'J_LOAD 负载跳线',
      description: '闭合：out2 -> GND 接入 R7=10k 负载（默认断开）',
      closed: false,
      x: 81,
      y: 68,
      nodeA: 'out2',
      nodeB: '0',
    },
    {
      id: 'J_FB',
      label: 'J_FB 负反馈线跳线',
      description: '闭合：out2 经 R9=2.18k 接回 q1_e（默认断开）',
      closed: false,
      x: 66,
      y: 68,
      nodeA: 'out2',
      nodeB: 'q1_e',
    },
  ],
  potentiometers: [
    {
      id: 'PR1',
      label: 'PR1',
      description: 'PR1 200kΩ Q1 偏置电位器：两脚变阻器接法：阻值 = max(100, wiper*200000)，默认 wiper=0.16（约 32kΩ），使 U_CE1≈7V。',
      resistance: 200000,
      wiper: 0.16,
      x: 19,
      y: 39,
    },
    {
      id: 'PR2',
      label: 'PR2',
      description: 'PR2 200kΩ Q2 偏置电位器：两脚变阻器接法：阻值 = max(100, wiper*200000)，默认 wiper=0.36（约 72kΩ），使 U_CE2≈6V。',
      resistance: 200000,
      wiper: 0.36,
      x: 57,
      y: 39,
    },
  ],
  measurableResistors: [
    { ref: 'R1', nodeA: 'vcc_r1', nodeB: 'n1_pr1_top', resistance: 20000, label: 'R1 20kΩ' },
    { ref: 'R2', nodeA: 'q1_b', nodeB: '0', resistance: 10000, label: 'R2 10kΩ' },
    { ref: 'R_C', nodeA: 'vcc_r1', nodeB: 'q1_c', resistance: 3000, label: 'R_C 3kΩ' },
    { ref: 'R_E1', nodeA: 'q1_e', nodeB: 'q1_e_mid', resistance: 100, label: 'R_E1 100Ω' },
    { ref: 'R_E2', nodeA: 'q1_e_mid', nodeB: '0', resistance: 1000, label: 'R_E2 1kΩ' },
    { ref: 'R3', nodeA: 'vcc_r1', nodeB: 'n2_pr2_top', resistance: 20000, label: 'R3 20kΩ' },
    { ref: 'R4', nodeA: 'q2_b', nodeB: '0', resistance: 10000, label: 'R4 10kΩ' },
    { ref: 'R5', nodeA: 'vcc_r1', nodeB: 'q2_c', resistance: 3000, label: 'R5 3kΩ' },
    { ref: 'R6', nodeA: 'q2_e', nodeB: '0', resistance: 200, label: 'R6 200Ω' },
    { ref: 'R7', nodeA: 'out2', nodeB: '0', resistance: 10000, label: 'R7 10kΩ 负载' },
    { ref: 'R9', nodeA: 'R9_A', nodeB: 'R9_B', resistance: 2180, label: 'R9 2.18kΩ（断电实测值）' },
  ],
  buildSpiceElements: (state) => {
    const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
    const w1 = clamp01(state.pots['PR1'] ?? 0.16);
    const w2 = clamp01(state.pots['PR2'] ?? 0.36);
    const closed = (id: string, fallback: boolean) => state.jumpers[id] ?? fallback;
    const rp1 = Math.max(100, w1 * 200000);
    const rp2 = Math.max(100, w2 * 200000);
    const els: string[] = [];

    els.push('* ---- pcb-exp6: two-stage AC amplifier + negative feedback ----');

    // FUSE 0.8V 压降：硅二极管 D_FUSE，断电不会产生 -0.8V；约 4mA 时压降≈0.8V
    els.push('D_fuse VCC_IN vcc_r1_pre D_FUSE');
    els.push('R_fuse_series vcc_r1_pre vcc_r1 10');
    els.push('.model D_FUSE D(IS=1e-14 N=1.05 RS=20)');

    // 第一级 Q1（2N3904）
    els.push('R1 vcc_r1 n1_pr1_top 20k');
    els.push(`R_PR1 n1_pr1_top q1_b ${rp1.toFixed(0)}`);
    els.push('R2 q1_b 0 10k');
    els.push('R_C vcc_r1 q1_c 3k');
    els.push('R_E1 q1_e q1_e_mid 100');
    els.push('R_E2 q1_e_mid 0 1k');
    els.push('C_E q1_e_mid 0 10u');
    els.push('C1 sig_in q1_b 10u');
    els.push('C2 q1_c out1 10u');
    els.push('Q1 q1_c q1_b q1_e Q2N3904');

    // 级间桥接跳线：默认闭合 out1 -> q2_b
    if (closed('J_BRIDGE', false)) els.push('R_J_BRIDGE out1 q2_b 1m');

    // 第二级 Q2（2N3904）
    els.push('R3 vcc_r1 n2_pr2_top 20k');
    els.push(`R_PR2 n2_pr2_top q2_b ${rp2.toFixed(0)}`);
    els.push('R4 q2_b 0 10k');
    els.push('R5 vcc_r1 q2_c 3k');
    els.push('R6 q2_e 0 200');
    els.push('C3 q2_c out2 10u');
    els.push('Q2 q2_c q2_b q2_e Q2N3904');

    // 负载跳线：默认断开；闭合时 R7=10k 接 out2 对地
    if (closed('J_LOAD', false)) els.push('R7 out2 0 10k');

    // 负反馈电阻 R9 始终在板上可测（R9_A/R9_B 为两端测试点）
    els.push('R9 R9_A R9_B 2180');
    // 负反馈线跳线：默认断开；闭合时 out2 -> R9 -> q1_e（不是被 C_E 旁路的 q1_e_mid！）
    if (closed('J_FB', false)) {
      els.push('R_JFB_OUT out2 R9_A 1m');
      els.push('R_JFB_RET R9_B q1_e 1m');
    }

    return els;
  },
};

export default pcbExp6TwoStage;
