import type { BreadboardComponent, InstrumentConnections } from '../types/lab';

export interface BreadboardPreset {
  id: string;
  title: string;
  components: BreadboardComponent[];
  defaultConnections: InstrumentConnections;
}

/**
 * 30 列 400 孔小型面包板预设（1:1 复刻 示例图/fig1_ce_breadboard.png、
 * fig2_cc_breadboard.png、fig3_square_wave_breadboard.png 的舒展跨槽布局）。
 * - 中间区：列 1..30，上排 a-e 导通、下排 f-j 导通，中央凹沟隔离。
 * - 电源轨：top+:0..24 (+12V)、top-:0..24 (GND)、bot+:0..24、bot-:0..24 (单电源 GND / 双电源 -12V)。
 */

/** 题 1 基本共射放大电路（复刻 fig1_ce_breadboard.png，同时作为题 6 底图）。 */
const EXAM1_CE_COMPONENTS: BreadboardComponent[] = [
  { id: 'Q1', kind: 'bjt_2n3904', label: 'Q1 2N3904（E=13e, B=15e, C=17e）', pins: ['13e', '15e', '17e'] },
  { id: 'R1', kind: 'resistor', label: 'R1 47kΩ', pins: ['15a', 'top+:11'], value: 47000 },
  { id: 'R2', kind: 'resistor', label: 'R2 9.1kΩ', pins: ['12b', '15b'], value: 9100 },
  { id: 'R3', kind: 'resistor', label: 'R3 5.1kΩ（R_C）', pins: ['17a', 'top+:13'], value: 5100 },
  { id: 'R4', kind: 'resistor', label: 'R4 100Ω（R_E1 跨中槽）', pins: ['13d', '13g'], value: 100 },
  { id: 'R5', kind: 'resistor', label: 'R5 1kΩ（R_E2）', pins: ['13h', '15h'], value: 1000 },
  { id: 'C1', kind: 'electrolytic', label: 'C1 10uF 输入耦合', pins: ['15c', '11c'], value: 10e-6 },
  { id: 'C2', kind: 'electrolytic', label: 'C2 10uF 输出耦合', pins: ['17c', '22c'], value: 10e-6 },
  { id: 'C3', kind: 'electrolytic', label: 'C3 100uF 发射极旁路', pins: ['13i', '15i'], value: 100e-6 },
  { id: 'W_GND_RAIL', kind: 'wire', label: '上下蓝轨共地跳线', pins: ['top-:24', 'bot-:24'], color: '#1e293b' },
  { id: 'W_R2_GND', kind: 'wire', label: 'R2 接地线', pins: ['12a', 'top-:9'], color: '#1e293b' },
  { id: 'W_E_GND', kind: 'wire', label: '发射极回路接地线', pins: ['15j', 'bot-:11'], color: '#1e293b' },
  { id: 'W_IN', kind: 'wire', label: '输入信号连线', pins: ['10c', '11d'], color: '#94a3b8' },
  { id: 'W_OUT', kind: 'wire', label: '输出信号连线', pins: ['22d', '24c'], color: '#94a3b8' },
];

const exam1Connections: InstrumentConnections = {
  psu_ch1_pos: 'top+:0',
  psu_ch1_neg: 'top-:0',
  psu_ch2_pos: null,
  psu_ch2_neg: null,
  psu_earth: null,
  awg_ch1_sig: '10b',
  awg_ch1_gnd: 'top-:1',
  osc_ch1_tip: '24d',
  osc_ch1_gnd: 'top-:21',
  osc_ch2_tip: '10d',
  osc_ch2_gnd: 'top-:22',
  dmm_red: null,
  dmm_black: null,
};

/** 题 2 基本共集放大电路 / 射极跟随器（复刻 fig2_cc_breadboard.png）。 */
const EXAM2_CC_COMPONENTS: BreadboardComponent[] = [
  { id: 'Q1', kind: 'bjt_2n3904', label: 'Q1 2N3904（E=13e, B=15e, C=17e）', pins: ['13e', '15e', '17e'] },
  { id: 'R1', kind: 'resistor', label: 'R1 12kΩ', pins: ['15a', 'top+:11'], value: 12000 },
  { id: 'R2', kind: 'resistor', label: 'R2 24kΩ', pins: ['12b', '15b'], value: 24000 },
  { id: 'R_E', kind: 'resistor', label: 'R_E 1kΩ', pins: ['13a', 'top-:10'], value: 1000 },
  { id: 'R_L', kind: 'resistor', label: 'R_L 330Ω', pins: ['22h', '27h'], value: 330 },
  { id: 'C1', kind: 'electrolytic', label: 'C1 10uF 输入耦合', pins: ['15c', '11c'], value: 10e-6 },
  { id: 'C2', kind: 'electrolytic', label: 'C2 10uF 输出耦合', pins: ['19g', '22g'], value: 10e-6 },
  { id: 'W_GND_RAIL', kind: 'wire', label: '上下蓝轨共地跳线', pins: ['top-:24', 'bot-:24'], color: '#1e293b' },
  { id: 'W_C_VCC', kind: 'wire', label: '集电极直连 +12V', pins: ['17a', 'top+:13'], color: '#ef4444' },
  { id: 'W_R2_GND', kind: 'wire', label: 'R2 接地线', pins: ['12a', 'top-:9'], color: '#1e293b' },
  { id: 'W_IN', kind: 'wire', label: '输入信号连线', pins: ['10c', '11d'], color: '#94a3b8' },
  { id: 'W_E_OUT', kind: 'wire', label: '发射极跨中槽引出线', pins: ['13d', '19f'], color: '#f97316' },
  { id: 'W_RL_GND', kind: 'wire', label: '负载接地线', pins: ['27j', 'bot-:22'], color: '#1e293b' },
];

const exam2Connections: InstrumentConnections = {
  psu_ch1_pos: 'top+:0',
  psu_ch1_neg: 'top-:0',
  psu_ch2_pos: null,
  psu_ch2_neg: null,
  psu_earth: null,
  awg_ch1_sig: '10b',
  awg_ch1_gnd: 'top-:1',
  osc_ch1_tip: '22f',
  osc_ch1_gnd: 'top-:21',
  osc_ch2_tip: '10d',
  osc_ch2_gnd: 'top-:22',
  dmm_red: null,
  dmm_black: null,
};

/**
 * 题 4 方波发生电路标准版（复刻 fig3_square_wave_breadboard.png）。
 * - 双电源：top+ = +12V，top- = GND，bot- = -12V（禁止短接 top- 与 bot-）。
 * - LM324N DIP-14 跨中槽占列 12~18：下排 12f..18f = Pin1..7，上排 18e..12e = Pin8..14。
 */
const EXAM4_SQUARE_COMPONENTS: BreadboardComponent[] = [
  {
    id: 'U1',
    kind: 'opamp_lm324',
    label: 'LM324N（跨中槽 12~18 列；Pin1=12f, Pin2=13f, Pin3=14f, Pin4=15f, Pin11=15e）',
    pins: ['12f', '13f', '14f', '15f', '16f', '17f', '18f', '18e', '17e', '16e', '15e', '14e', '13e', '12e'],
  },
  { id: 'R3', kind: 'resistor', label: 'R3 100Ω 限幅限流', pins: ['8g', '12g'], value: 100 },
  { id: 'D1', kind: 'zener_5v6', label: 'D1 5.6V 稳压管（阳极5h -> 阴极3h）', pins: ['5h', '3h'] },
  { id: 'D2', kind: 'zener_5v6', label: 'D2 5.6V 稳压管（阳极5i -> 阴极8h）', pins: ['5i', '8h'] },
  { id: 'R2', kind: 'resistor', label: 'R2 5.1kΩ 正反馈（OUT->IN1+）', pins: ['8i', '14i'], value: 5100 },
  { id: 'R1', kind: 'resistor', label: 'R1 5.1kΩ 正反馈（IN1+->GND）', pins: ['14h', '19h'], value: 5100 },
  { id: 'Rx', kind: 'resistor', label: 'Rx 10kΩ 频率电阻（OUT->IN1-）', pins: ['8j', '13j'], value: 10000 },
  { id: 'C', kind: 'capacitor', label: 'C 100nF 定时电容', pins: ['23g', '26g'], value: 100e-9 },
  { id: 'W_VCC', kind: 'wire', label: 'Pin4 -> +12V', pins: ['15i', 'top+:16'], color: '#ef4444' },
  { id: 'W_VEE', kind: 'wire', label: 'Pin11 -> -12V', pins: ['15a', 'bot-:17'], color: '#8b5cf6' },
  { id: 'W_Z_GND', kind: 'wire', label: '稳压管接地线', pins: ['3g', 'top-:2'], color: '#1e293b' },
  { id: 'W_R1_GND', kind: 'wire', label: 'R1 接地线', pins: ['19g', 'top-:15'], color: '#1e293b' },
  { id: 'W_RC_BRIDGE', kind: 'wire', label: '负反馈 RC 跨接橙线', pins: ['13g', '23f'], color: '#f97316' },
  { id: 'W_C_GND', kind: 'wire', label: '定时电容接地线', pins: ['26f', 'top-:22'], color: '#1e293b' },
];

const exam4Connections: InstrumentConnections = {
  psu_ch1_pos: 'top-:0',
  psu_ch1_neg: 'bot-:0',
  psu_ch2_pos: 'top+:0',
  psu_ch2_neg: 'top-:1',
  psu_earth: null,
  awg_ch1_sig: null,
  awg_ch1_gnd: null,
  osc_ch1_tip: '8f',
  osc_ch1_gnd: 'top-:21',
  osc_ch2_tip: '13h',
  osc_ch2_gnd: 'top-:20',
  dmm_red: null,
  dmm_black: null,
};

/** 题 6 交流负载线（复刻 fig1_ce_breadboard.png + 虚线框内 R6=3kΩ 负载）。 */
const exam6Components: BreadboardComponent[] = [
  ...EXAM1_CE_COMPONENTS,
  { id: 'R6', kind: 'resistor', label: 'R6 3kΩ 交流负载', pins: ['24b', '28b'], value: 3000 },
  { id: 'W_RL_GND', kind: 'wire', label: 'R6 负载接地线', pins: ['28a', 'top-:23'], color: '#1e293b' },
];

const exam6Connections: InstrumentConnections = { ...exam1Connections };

export const BREADBOARD_PRESETS: Record<string, BreadboardPreset> = {
  'exam1-ce': {
    id: 'exam1-ce',
    title: '题 1 · 基本共射放大电路（2N3904）',
    components: EXAM1_CE_COMPONENTS,
    defaultConnections: exam1Connections,
  },
  'exam2-cc': {
    id: 'exam2-cc',
    title: '题 2 · 基本共集放大电路（2N3904 射极跟随器）',
    components: EXAM2_CC_COMPONENTS,
    defaultConnections: exam2Connections,
  },
  'exam4-square': {
    id: 'exam4-square',
    title: '题 4 · 方波发生电路标准版（LM324N + 双向 5.6V 稳压管）',
    components: EXAM4_SQUARE_COMPONENTS,
    defaultConnections: exam4Connections,
  },
  'exam6-loadline': {
    id: 'exam6-loadline',
    title: '题 6 · 交流负载线（题 1 共射电路 + R6=3k 负载）',
    components: exam6Components,
    defaultConnections: exam6Connections,
  },
};

export default BREADBOARD_PRESETS;
