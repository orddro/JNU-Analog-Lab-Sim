import type {
  ExamQuestionSpec,
  OscChannelState,
  OscilloscopeState,
  PowerSupplyState,
  SignalGenState,
} from '../types/lab';

/** 单电源预设：CH1 输出 V，CH2 不用。 */
const psuSingle = (voltage: number): Partial<PowerSupplyState> => ({
  powerOn: true,
  outputOn: true,
  mode: 'INDEP',
  ch1Voltage: voltage,
  ch1CurrentLimit: 0.05,
  ch2Voltage: 0,
  ch2CurrentLimit: 0.05,
});

/** ±12V 双电源串联接法预设：左黑=-12V、左红=GND、右红=+12V。 */
const psuSeries12 = (): Partial<PowerSupplyState> => ({
  powerOn: true,
  outputOn: true,
  mode: 'SERIES',
  ch1Voltage: 12,
  ch1CurrentLimit: 0.05,
  ch2Voltage: 12,
  ch2CurrentLimit: 0.05,
});

const awgSine = (amplitudeVpp: number, frequency = 1000): Partial<SignalGenState> => ({
  ch1Enabled: true,
  waveform: 'SINE',
  frequency,
  amplitudeVpp,
  offset: 0,
  loadMode: 'HIGHZ',
});

const channel = (
  voltsPerDiv: number,
  positionDiv = 0,
  coupling: OscChannelState['coupling'] = 'DC',
): OscChannelState => ({ enabled: true, coupling, voltsPerDiv, positionDiv });

const scope = (
  timePerDiv: number,
  ch1: OscChannelState,
  ch2: OscChannelState,
  extra: Partial<OscilloscopeState> = {},
): Partial<OscilloscopeState> => ({
  running: true,
  timePerDiv,
  horizPosDiv: 0,
  xyMode: false,
  measureEnabled: true,
  triggerSource: 'CH1',
  triggerSlope: 'RISING',
  triggerLevel: 0,
  ch1,
  ch2,
  ...extra,
});

export const EXAM_QUESTIONS: ExamQuestionSpec[] = [
  {
    id: 1,
    title: '题 1 · 基本共射放大电路（实验四）',
    boardMode: 'breadboard',
    presetId: 'exam1-ce',
    summary:
      '用 2N3904 搭建分压式偏置基本共射放大电路，测量静态工作点，并测交流电压放大倍数、最大不失真输出电压和输出电阻。考核要求：|Au|≥20，最大输出峰峰值 Vopp,max≥8V，输出电阻 Ro≈5.1kΩ。参考：IC≈1.09mA，UCE≈5.34V，UB≈1.95V，UE≈1.25V，|Au|≈41，Vopp,max≈10V。',
    targets: [
      '|Au| ≥ 20（参考 ≈41）',
      'Vopp,max ≥ 8 V（参考 ≈10 V）',
      'Ro ≈ 5.1 kΩ',
      'IC ≈ 1.09 mA，UCE ≈ 5.34 V，UB ≈ 1.95 V，UE ≈ 1.25 V',
      '测静态工作点，并测 Rin、Ro、最大不失真输出',
    ],
    tips: [
      '2N3904 的 TO-92 引脚从左到右为 E→B→C，可轻轻掰开分别插入 14e/16e/18e 三个互不连通的孔列。',
      '万用表电阻档必须断电测；C1、C2、C3 电解电容极性不可反接。',
      '信号源、稳压电源、示波器三者共地，示波器探头地夹只接 GND。',
      '输入 1kHz 正弦 10mVpp 小信号；先调静态 UCE≈5.34V、IC≈1.09mA，再测动态指标。',
      '|Au| 不足 20 可减小 R_E1 或增大 R_C，但 R_C 过大会压低 U_CE。',
    ],
    recommendedSetup: {
      psu: psuSingle(12),
      awg: awgSine(0.01, 1000),
      osc: scope(0.0002, channel(0.005, 2, 'AC'), channel(0.1, -2, 'AC')),
    },
  },
  {
    id: 2,
    title: '题 2 · 基本共集放大电路（实验五）',
    boardMode: 'breadboard',
    presetId: 'exam2-cc',
    summary:
      '用 2N3904 搭建基本共集放大电路（射极跟随器），测量静态工作点，交流电流放大倍数不低于 20，输入电阻不小于 5kΩ。参考：UB≈8V，UE≈7.3V，IE≈7.3mA，Rin≈6.6~7.4kΩ≥5kΩ，Au≈1，Ai≥20；R_L=330Ω（备选 220Ω）两档都测。',
    targets: [
      '交流电流放大倍数 Ai ≥ 20',
      '输入电阻 Rin ≥ 5 kΩ（参考 6.6~7.4 kΩ）',
      'UB ≈ 8 V，UE ≈ 7.3 V，IE ≈ 7.3 mA',
      'Au ≈ 1（电压跟随器）',
      'RL=330Ω（备选 220Ω）两档测量对比',
    ],
    tips: [
      '共集电路集电极直接接 VCC，不要把 R_C 再接进去。',
      '测 Ai 前先确认 R_L 实际接入；R_L=220Ω 为备选方案。',
      '输入信号过大会削顶；先小信号调好静态再读数。',
      '输入约 1kHz、10~20mVpp。',
    ],
    recommendedSetup: {
      psu: psuSingle(12),
      awg: awgSine(0.015, 1000),
      osc: scope(0.0002, channel(0.005, 2, 'AC'), channel(0.005, -2, 'AC')),
    },
  },
  {
    id: 3,
    title: '题 3 · 滞回比较器（实验二）',
    boardMode: 'pcb-exp2',
    summary:
      '用 PCB 板测量一个滞回比较器，使两个阈值电压 U_T+、U_T− 都为正电压。实验二参考：LM324N ±12V 同相滞回，R11=R13=10kΩ、R12=100kΩ；断开 H15，调 PR2 使 V_ref=+1.5~2.0V，输入 1kHz 正弦 Vpp=8~10V，实测 U_OH、U_OL 后用公式算阈值。',
    targets: [
      'U_T+ > 0 且 U_T− > 0（两个阈值电压都为正）',
      '测量并代入公式：U_T+、U_T−、回差 ΔU_T=U_T+−U_T−',
      'V_ref = +1.5~2.0 V',
      'R12 = 100 kΩ、R13 = 10 kΩ；U_OH、U_OL 用实测限幅',
    ],
    tips: [
      '先算 V_ref 再调输入：V_ref 不足会使 U_T−<0，输出不翻转（全正条件 V_ref > R13/(R12+R13)·U_OH）。',
      'U_OH、U_OL 要用实测限幅，不要用 ±12V 电源值代替。',
      '正反馈不可接成负反馈；读阈值用双通道或 X-Y 法。',
      '实验二参考值只是参考，考场以实测元件为准；断开 H15，调 PR2 到 Vref=1.5~2.0V，输入 1kHz、Vpp=8~10V。',
    ],
    recommendedSetup: {
      psu: psuSeries12(),
      awg: awgSine(10, 1000),
      osc: scope(0.0002, channel(5, -2, 'DC'), channel(5, 2, 'DC'), { xyMode: true, triggerSource: 'CH1' }),
    },
  },
  {
    id: 4,
    title: '题 4 · 方波发生电路（实验九）',
    boardMode: 'breadboard',
    presetId: 'exam4-square',
    summary:
      '用面包板和运放元件搭建方波发生电路（LM324N，±12V）。标准版：R1=R2=5.1kΩ（F=0.5）、Rx=10kΩ、C=100nF、R3=100Ω，两只 1N4734A 5.6V 稳压管反向串联双向限幅（约 ±6.3V）；f≈1/(2.20·Rx·C)≈455Hz。',
    targets: [
      '搭建并输出稳定方波',
      'f≈1/(2.20·Rx·C)：Rx=10kΩ、C=100nF 时约 455Hz',
      '标准版 Uopp≈±6.3V（两只 5.6V 稳压管双向限幅）',
      'R1=R2=5.1kΩ，F=R2/(R1+R2)=0.5',
      '对照无稳压管简化版：输出接近电源轨 ±11V',
    ],
    tips: [
      '两只 5.6V 稳压管必须反向串联（阳极-阳极或阴极-阴极）对地，不能直接反并联，否则会钳位成 ±0.7V；反向串联才得 ±(5.6+0.7)=±6.3V。',
      'C 用 100nF 无极性薄膜电容，不要误用电解电容。',
      '无稳压管简化版输出幅度接近电源轨，频率也会偏低，属正常。',
      '调 Rx 时观察周期 T 并取倒数，不要只看示波器频率表（可能抖动）。',
    ],
    recommendedSetup: {
      psu: psuSeries12(),
      osc: scope(0.0005, channel(2, 0, 'DC'), channel(2, 0, 'DC'), { triggerLevel: 0 }),
    },
  },
  {
    id: 5,
    title: '题 5 · 两级交流放大电路（实验三 / 实验六）',
    boardMode: 'pcb-exp6',
    summary:
      '测量由 BJT 组成的两级交流放大电路 PCB，设置合理的静态工作点，最终交流放大倍数不低于 100。VCC 调到 12.8V 使 R1 上端 12.0V（抵消 FUSE 压降）；拔桥接后逐级调 RP1 使 UCE1≈7V、RP2 使 UCE2≈6V；插回桥接，输入 1kHz、10~20mVpp，Au=Uo/Ui≥100。',
    targets: [
      'Au ≥ 100（两级总电压放大倍数）',
      'VCC = 12.8 V，R1 上端 = 12.0 V',
      'UCE1 ≈ 7 V，UCE2 ≈ 6 V',
      '输入 Uipp = 10~20 mVpp',
      '逐级静态独立调整：拔 J_BRIDGE，调完再插回',
    ],
    tips: [
      '不调 VCC 到 12.8V，R1 上端不到 12V，全部静态点都会偏。',
      '必须拔下桥接帽（J_BRIDGE）再调 RP1、RP2，否则两级互相牵扯调不稳。',
      '输入 1kHz、10~20mVpp 即可；太大输出削顶，Au 读数失真。',
      '先确认 R1 上端 12.0V，再调两级静态。',
    ],
    recommendedSetup: {
      psu: psuSingle(12.8),
      awg: awgSine(0.015, 1000),
      osc: scope(0.0002, channel(0.01, 2, 'AC'), channel(1, -2, 'AC')),
    },
  },
  {
    id: 6,
    title: '题 6 · 交流负载线（实验四）',
    boardMode: 'breadboard',
    presetId: 'exam6-loadline',
    summary:
      '搭建实验四电路（题 1 共射电路）并在输出端并联 R6=3kΩ，测量电压放大倍数并画出交流负载线。参考：R_dc=R3+R4+R5=6.2kΩ，R_ac=R3∥R6≈1.89kΩ；Q(5.34V,1.09mA)，U_CE′=7.40V，I_C′=3.92mA。',
    targets: [
      'R_dc = 6.2 kΩ，R_ac = 1.89 kΩ',
      '静态点 Q（U_CEQ=5.34 V，I_CQ=1.09 mA）',
      '交流横轴截距 U_CE′ = 7.40 V，纵轴截距 I_C′ = 3.92 mA',
      '交流负载线过 Q 点、斜率 −1/R_ac；测电压放大倍数',
    ],
    tips: [
      'R_ac 是 R3∥R6，不是 R3+R6；R_dc 才是三者串联之和。',
      '交流负载线必过 Q 点，两轴截距是 U_CE′、I_C′，不要画成直流线。',
      '有 R6 后交流负载变重、斜率更陡，最大不失真输出会变小。',
      '在题 1 电路输出端直接并联 R6=3kΩ，其余参数同题 1。',
    ],
    recommendedSetup: {
      psu: psuSingle(12),
      awg: awgSine(0.01, 1000),
      osc: scope(0.0002, channel(0.005, 2, 'AC'), channel(0.1, -2, 'AC')),
    },
  },
  {
    id: 7,
    title: '题 7 · 静态工作点移动（实验三 / 实验六）',
    boardMode: 'pcb-exp6',
    summary:
      '测量两级交流放大电路 PCB 的第一级 Q1：拔桥接帽，调 RP1 使 BJT 依次处于截止、放大、饱和状态，并画出静态工作点沿直流负载线的移动过程。R_C=3kΩ，R_E=1.1kΩ，R_dc=4.1kΩ，I_C(max)≈2.93mA；饱和 U_CE≈0.2V，放大 U_CE≈6V、I_C≈1.4mA，截止 U_CE≈12V、I_C≈0。',
    targets: [
      '三种状态：饱和 U_CE≈0.2 V、放大 U_CE≈6 V / I_C≈1.4 mA、截止 U_CE≈12 V / I_C≈0',
      'R_C=3 kΩ，R_E=1.1 kΩ，R_dc=4.1 kΩ，I_C(max)≈2.93 mA',
      '画出 Q 点沿直流负载线 U_CE=12−I_C·4.1kΩ 的移动过程',
      'I_C 用 U_RC/R_C 换算，不串联电流表',
    ],
    tips: [
      '一定先拔桥接帽再调 PR1，否则后级会拖住第一级。',
      'I_C 用测 R_C 两端电压换算：I_C=U_RC/R_C，不要串联电流表。',
      '饱和 U_CE≈0.2V 与截止 U_CE≈12V 都要读，不能只记中间点。',
      '调 PR1 逐点观察 U_CE、I_C；三个状态各读两次取平均。',
    ],
    recommendedSetup: {
      psu: psuSingle(12),
      osc: scope(0.0005, channel(2, 0, 'DC'), channel(2, 0, 'DC')),
    },
  },
  {
    id: 8,
    title: '题 8 · 负反馈放大电路（实验六）',
    boardMode: 'pcb-exp6',
    summary:
      '测量两级交流放大电路 PCB，完成实验六第 4 页内容：插负反馈线（电压串联负反馈），断电实测 R9，测 F、A_uf 及空载/负载最大不失真输出，并在 1kHz~3MHz 扫频找 −3dB 频率。F≈R_E1/(R_E1+R9)，A_uf≈1/F=1+R9/R_E1，R7=10kΩ。',
    targets: [
      'F≈R_E1/(R_E1+R9)，A_uf≈1/F=1+R9/R_E1',
      '闭环电压放大倍数 A_uf：空载与接 R7=10kΩ 负载分别测',
      '1kHz~3MHz 幅频特性，20lg|A_uf| 下降 3dB 的 −3dB 频率 fL、fH',
      'R9 必须断电实测（标称 2.18kΩ 仅参考，以实测为准）',
      '最大不失真输出：空载与负载条件分别测',
    ],
    tips: [
      'R9 必须断电实测，不能用标称值直接代；F 与 A_uf 都靠它。',
      '接负反馈线要确认是电压串联负反馈（接 q1_e），不是电压并联。',
      '扫 1kHz~3MHz 时保持输入幅度不变；找 −3dB 用相对中频值下降 3dB。',
      '最大不失真输出要“刚不削顶”时读，空载与负载条件分别测。',
    ],
    recommendedSetup: {
      psu: psuSingle(12.8),
      awg: awgSine(0.015, 1000),
      osc: scope(0.0002, channel(0.01, 2, 'AC'), channel(0.5, -2, 'AC')),
    },
  },
  {
    id: 9,
    title: '题 9 · 直流差分放大电路（实验八）',
    boardMode: 'pcb-exp8',
    summary:
      '测量由 BJT 组成的直流差分放大电路 PCB（±12V，Q1/Q2/Q3=2N3904），分析三个 BJT 的静态工作点。先调 RP1/RP2 使 U_Q1B=U_Q2B=0V，再调 RP3 使双端输出 0V；测三管 U_B、U_C、U_E，并验证 I_R1≈I_R2≈0.6mA、I_R5≈1.2mA（I_C1≈I_C2≈0.6mA，I_C3≈1.2mA）。',
    targets: [
      '调零：U_Q1B=U_Q2B=0V，双端输出 Uo=0V',
      'Q1、Q2 静态：I_C1≈I_C2≈0.6 mA；Q3：I_C3≈1.2 mA',
      'I_R1≈I_R2≈0.6 mA，I_R5≈1.2 mA',
      '分别记录 Q1、Q2、Q3 的 U_B、U_C、U_E',
      'Q3 恒流源：R6=47kΩ、R7=10kΩ、R5=3kΩ',
    ],
    tips: [
      '先调 RP1/RP2 把两基极都到 0V，再调 RP3 使双端输出 0V，顺序不能反。',
      '调完 RP3 不要再动，否则零点和后续测量全偏。',
      '恒流源三极管 Q3 的偏置由 R6、R7 分压决定，不要误当普通差分对测。',
      'Q1/Q2 为差分对（R1=R2=10kΩ，R3=R4=50Ω，RP3=100Ω 调零），Q3 为恒流源。',
    ],
    recommendedSetup: {
      psu: psuSeries12(),
      osc: scope(0.0005, channel(2, 0, 'DC'), channel(2, 0, 'DC')),
    },
  },
  {
    id: 10,
    title: '题 10 · 基本运算电路（实验一）',
    boardMode: 'pcb-exp1',
    summary:
      '测量由运放组成的基本运算电路 PCB（TL084CN，±12V），验证同相比例放大、反相比例放大、反相求和运算三种电路的输入输出关系（每电路测两组数据）。跳线：IN-1/H1 反相比例 uo=−10ui；IN-2/H2 同相比例 uo=(1+R_F2/R5)ui=11ui；IN-3A/3B/H3 反相求和 uo=−10(uiA+uiB)。',
    targets: [
      '反相比例：ui=0.2V→uo=−2.0V；ui=0.5V→uo=−5.0V（−10 倍）',
      '同相比例：ui=0.1V→uo=1.1V；ui=0.2V→uo=2.2V（11 倍）',
      '反相求和：uiA=uiB=0.1V→uo=−2.0V；0.2V×2→uo=−4.0V（−10(uiA+uiB)）',
      '每电路测两组数据；空载与接负载各测一次对比',
      '|uo| 不得超 ±10.5V 饱和边界；输入从小到大调',
    ],
    tips: [
      '先看跳线：IN-1/H1 反相比例；IN-2/H2 同相比例；IN-3A/3B/H3 反相求和。',
      '输入一定从小往大调，|uo| 不得超 ±10.5V，否则读数饱和无效。',
      '同相比例增益 11 倍（不是 10 倍）；反相求和含 uiA、uiB 两路。',
      '空载与负载各测一次，负载读数会略降。',
    ],
    recommendedSetup: {
      psu: psuSeries12(),
      osc: scope(0.0005, channel(2, 0, 'DC'), channel(2, 0, 'DC')),
    },
  },
];

export default EXAM_QUESTIONS;
