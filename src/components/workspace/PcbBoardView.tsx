import * as React from 'react';
import type {
  InstrumentConnections,
  PcbBoardDefinition,
  PcbTestPoint,
  ProbeTargetId,
} from '../../types/lab';
import { Knob } from '../common/Knob';

export interface PcbBoardViewProps {
  board: PcbBoardDefinition;
  jumpers: Record<string, boolean>;
  pots: Record<string, number>;
  connections: InstrumentConnections;
  activeLead: ProbeTargetId | null;
  dcNodes: Record<string, number>;
  powerOn: boolean;
  onToggleJumper: (jumperId: string) => void;
  onChangePot: (potId: string, wiper: number) => void;
  onAttachLeadToNode: (lead: ProbeTargetId, testPointId: string) => void;
}

/* ------------------------------------------------------------------ */
/* Palette / lead label helpers                                        */
/* ------------------------------------------------------------------ */

const TP_COLOR: Record<PcbTestPoint['kind'], string> = {
  power: '#ef4444',
  gnd: '#111827',
  input: '#3b82f6',
  output: '#eab308',
  test: '#cbd5e1',
};

const TP_KIND_LABEL: Record<PcbTestPoint['kind'], string> = {
  power: '电源',
  gnd: '地',
  input: '输入',
  output: '输出',
  test: '测试',
};

interface LeadChip {
  label: string;
  bg: string;
  fg: string;
}

const LEAD_CHIP: Record<ProbeTargetId, LeadChip> = {
  psu_ch1_pos: { label: 'PSU+', bg: '#ef4444', fg: '#ffffff' },
  psu_ch1_neg: { label: 'PSU−', bg: '#111827', fg: '#ffffff' },
  psu_ch2_pos: { label: 'PSU2+', bg: '#f97316', fg: '#ffffff' },
  psu_ch2_neg: { label: 'PSU2−', bg: '#374151', fg: '#ffffff' },
  psu_earth: { label: 'GND', bg: '#16a34a', fg: '#ffffff' },
  awg_ch1_sig: { label: '信号', bg: '#a855f7', fg: '#ffffff' },
  awg_ch1_gnd: { label: '信号地', bg: '#7c3aed', fg: '#ffffff' },
  osc_ch1_tip: { label: 'CH1', bg: '#facc15', fg: '#1f2937' },
  osc_ch1_gnd: { label: 'CH1 GND', bg: '#ca8a04', fg: '#ffffff' },
  osc_ch2_tip: { label: 'CH2', bg: '#06b6d4', fg: '#083344' },
  osc_ch2_gnd: { label: 'CH2 GND', bg: '#0e7490', fg: '#ffffff' },
  dmm_red: { label: 'DMM红', bg: '#dc2626', fg: '#ffffff' },
  dmm_black: { label: 'DMM黑', bg: '#334155', fg: '#ffffff' },
};

function leadChipOf(lead: string): LeadChip {
  return LEAD_CHIP[lead as ProbeTargetId] ?? { label: lead, bg: '#38bdf8', fg: '#0f172a' };
}

/* ------------------------------------------------------------------ */
/* Value formatting                                                    */
/* ------------------------------------------------------------------ */

function round2(n: number): number {
  return Number(n.toFixed(2));
}

function fmtOhms(v: number): string {
  if (!Number.isFinite(v)) return '—';
  if (v >= 1e6) return `${round2(v / 1e6)}MΩ`;
  if (v >= 1000) return `${round2(v / 1000)}kΩ`;
  return `${round2(v)}Ω`;
}

function fmtVolts(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return '—';
  const abs = Math.abs(v);
  if (abs < 0.0005) return '0.00 V';
  if (abs < 10) return `${v >= 0 ? '+' : ''}${v.toFixed(3)} V`;
  return `${v >= 0 ? '+' : ''}${v.toFixed(1)} V`;
}

function cleanNodeKey(s: string): string {
  return s.trim().toLowerCase().replace(/^v\((.*)\)$/, '$1');
}

function readPcbVoltage(dcNodes: Record<string, number>, nodeName: string): number | null {
  const target = cleanNodeKey(nodeName);
  for (const [key, value] of Object.entries(dcNodes)) {
    if (cleanNodeKey(key) === target && typeof value === 'number' && Number.isFinite(value)) return value;
  }
  if (nodeName.trim() === '0' || target === '0' || target === 'gnd') return 0;
  return null;
}

/* ------------------------------------------------------------------ */
/* PCB backdrop (solder mask decoration)                               */
/* ------------------------------------------------------------------ */

const PCB_TRACES = [
  'M 60 110 H 180 V 185 H 285',
  'M 940 110 H 820 V 185 H 715',
  'M 65 310 H 210 V 355 H 365',
  'M 935 310 H 800 V 355 H 635',
  'M 120 470 H 345 V 425 H 470',
  'M 880 470 H 655 V 425 H 530',
  'M 500 55 V 140 H 610 V 210',
  'M 500 505 V 425 H 390 V 365',
  'M 250 280 V 250 H 350 V 285',
  'M 750 280 V 250 H 650 V 285',
  'M 60 220 H 160 V 250',
  'M 940 220 H 840 V 250',
  'M 60 390 H 150 V 370',
  'M 940 390 H 850 V 370',
];

const PCB_VIAS: Array<[number, number]> = [
  [60, 110],
  [180, 185],
  [940, 110],
  [820, 185],
  [65, 310],
  [210, 355],
  [935, 310],
  [800, 355],
  [120, 470],
  [345, 425],
  [880, 470],
  [655, 425],
  [500, 55],
  [610, 210],
  [500, 505],
  [390, 365],
];

function BoardBackdrop({ board }: { board: PcbBoardDefinition }): React.ReactElement {
  const rawId = React.useId();
  const patternId = `pcb-grid-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1000 560"
      preserveAspectRatio="none"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
    >
      <defs>
        <pattern id={patternId} width={28} height={28} patternUnits="userSpaceOnUse">
          <path d="M 0 0 H 28 M 0 0 V 28" stroke="#ffffff" strokeOpacity={0.04} strokeWidth={1} />
        </pattern>
      </defs>
      <rect width={1000} height={560} fill={`url(#${patternId})`} />
      <rect width={1000} height={560} fill="#ffffff" opacity={0.015} />

      <g fill="none" stroke="#d4a72c" strokeOpacity={0.28} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
        {PCB_TRACES.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>

      <g fill="#ca8a04" opacity={0.35}>
        {PCB_VIAS.map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r={4.2} />
            <circle cx={x} cy={y} r={1.7} fill="#0f172a" />
          </g>
        ))}
      </g>

      {/* white silkscreen board outline */}
      <rect x={13} y={13} width={974} height={534} rx={18} fill="none" stroke="#f8fafc" strokeOpacity={0.82} strokeWidth={2} />
      <rect x={22} y={22} width={956} height={516} rx={14} fill="none" stroke="#f8fafc" strokeOpacity={0.22} strokeWidth={1} strokeDasharray="3 4" />

      {/* corner mounting holes */}
      {[
        [30, 30],
        [970, 30],
        [30, 530],
        [970, 530],
      ].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={9} fill="#0b1220" stroke="#d4af37" strokeWidth={2.2} />
          <circle cx={x} cy={y} r={4} fill="#111827" />
        </g>
      ))}

      <text x={975} y={546} textAnchor="end" fontSize={8} fill="#f8fafc" opacity={0.32}>
        ANALOG LAB PCB · {board.id.toUpperCase()} · REV A
      </text>
      <text x={25} y={546} fontSize={8} fill="#f8fafc" opacity={0.32}>
        ★ 实验教学专用板 ★
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Main component                                                      */
/* ------------------------------------------------------------------ */

type HoverItem = { kind: 'tp' | 'jumper' | 'pot'; id: string } | null;

export const PcbBoardView: React.FC<PcbBoardViewProps> = ({
  board,
  jumpers,
  pots,
  connections,
  activeLead,
  dcNodes,
  powerOn,
  onToggleJumper,
  onChangePot,
  onAttachLeadToNode,
}) => {
  const [hover, setHover] = React.useState<HoverItem>(null);

  const powerConnected = Object.entries(connections).some(
    ([lead, node]) => lead !== 'psu_earth' && lead.startsWith('psu_') && !!node,
  );
  const ledLit = powerOn && powerConnected;

  let hoverText: React.ReactNode = null;
  if (hover) {
    if (hover.kind === 'tp') {
      const tp = board.testPoints.find((t) => t.id === hover.id);
      if (tp) {
        hoverText = (
          <>
            <b style={{ color: '#7dd3fc' }}>{tp.label}</b>
            <span style={{ margin: '0 4px', color: '#64748b' }}>·</span>
            节点 <code style={{ color: '#fde68a' }}>{tp.nodeName}</code>
            <span style={{ margin: '0 4px', color: '#64748b' }}>·</span>
            直流 <b>{fmtVolts(readPcbVoltage(dcNodes, tp.nodeName))}</b>
            {tp.description ? <span style={{ color: '#94a3b8' }}> · {tp.description}</span> : null}
          </>
        );
      }
    } else if (hover.kind === 'jumper') {
      const j = board.jumpers.find((x) => x.id === hover.id);
      if (j) {
        const closed = jumpers[j.id] ?? j.closed;
        hoverText = (
          <>
            <b style={{ color: '#fde68a' }}>{j.label}</b>
            <span style={{ margin: '0 4px', color: '#64748b' }}>·</span>
            {j.description}
            <span style={{ margin: '0 4px', color: '#64748b' }}>·</span>
            <b style={{ color: closed ? '#86efac' : '#fca5a5' }}>{closed ? '已插短路帽（闭合）' : '开路（未插）'}</b>
          </>
        );
      }
    } else if (hover.kind === 'pot') {
      const p = board.potentiometers.find((x) => x.id === hover.id);
      if (p) {
        const w = pots[p.id] ?? p.wiper;
        hoverText = (
          <>
            <b style={{ color: '#93c5fd' }}>{p.label}</b>
            <span style={{ margin: '0 4px', color: '#64748b' }}>·</span>
            {p.description}
            <span style={{ margin: '0 4px', color: '#64748b' }}>·</span>
            比例 {Math.round(w * 100)}% · 总阻 {fmtOhms(p.resistance)}
          </>
        );
      }
    }
  }

  const activeChip = activeLead ? leadChipOf(activeLead) : null;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 7,
        width: '100%',
        minWidth: 0,
        fontFamily: 'ui-sans-serif, system-ui, sans-serif',
      }}
    >
      <div
        data-pcb-board-id={board.id}
        style={{
          position: 'relative',
          width: '100%',
          aspectRatio: '16 / 9',
          overflow: 'hidden',
          borderRadius: 18,
          backgroundColor: board.boardColor,
          boxShadow: '0 8px 24px rgba(2,6,23,.45), inset 0 0 80px rgba(0,0,0,.25)',
        }}
      >
        <BoardBackdrop board={board} />

        {/* board title / silkscreen text */}
        <div
          style={{
            position: 'absolute',
            top: '2.2%',
            left: '50%',
            transform: 'translateX(-50%)',
            textAlign: 'center',
            color: '#f8fafc',
            pointerEvents: 'none',
            zIndex: 3,
            textShadow: '0 1px 3px rgba(0,0,0,.8)',
            whiteSpace: 'nowrap',
          }}
        >
          <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: 0.8 }}>{board.title}</div>
          <div style={{ fontSize: 10, opacity: 0.85 }}>{board.subtitle}</div>
        </div>

        {/* chip / transistor silkscreen in centre */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: '35%',
            top: '38%',
            width: '30%',
            height: '23%',
            border: '2px dashed rgba(248,250,252,.45)',
            borderRadius: 8,
            color: 'rgba(248,250,252,.55)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
            zIndex: 1,
            letterSpacing: 1.5,
          }}
        >
          <span style={{ fontSize: 22, fontWeight: 800 }}>{board.icLabel ?? board.id}</span>
          <span style={{ fontSize: 10 }}>U1  ·  IC SOCKET</span>
        </div>

        {/* power LED */}
        <div
          aria-label={ledLit ? '电源指示灯（亮）' : '电源指示灯（灭）'}
          data-power-led={ledLit ? 'on' : 'off'}
          title={ledLit ? '电源指示灯：已接电源并通电' : '电源指示灯：未通电'}
          style={{
            position: 'absolute',
            right: '2.2%',
            top: '2.2%',
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            zIndex: 7,
            pointerEvents: 'none',
          }}
        >
          <span
            style={{
              display: 'block',
              width: 13,
              height: 13,
              borderRadius: '50%',
              border: '1px solid #7f1d1d',
              background: ledLit
                ? 'radial-gradient(circle at 35% 30%, #fff 0%, #ff4040 45%, #b91c1c 100%)'
                : '#3f1d1d',
              boxShadow: ledLit ? '0 0 12px 4px rgba(255,64,64,.9)' : 'none',
            }}
          />
          <span style={{ fontSize: 8, fontWeight: 800, letterSpacing: 1, color: ledLit ? '#fca5a5' : '#64748b' }}>
            PWR {ledLit ? 'ON' : 'OFF'}
          </span>
        </div>

        {/* top-right hover readout */}
        <div
          style={{
            position: 'absolute',
            right: '2.2%',
            top: '8.5%',
            maxWidth: '46%',
            padding: '3px 7px',
            borderRadius: 6,
            background: 'rgba(2,6,23,.88)',
            border: '1px solid rgba(125,211,252,.45)',
            color: '#e2e8f0',
            fontSize: 10,
            lineHeight: 1.4,
            zIndex: 30,
            pointerEvents: 'none',
          }}
        >
          {hoverText ?? <span style={{ opacity: 0.55 }}>悬停测试排针可看节点名与实时直流电压 · 悬停跳线看功能</span>}
        </div>

        {/* all test points */}
        {board.testPoints.map((tp) => {
          const voltage = readPcbVoltage(dcNodes, tp.nodeName);
          const attached = Object.keys(connections).filter((lead) => connections[lead] === tp.id);
          const color = TP_COLOR[tp.kind];
          const isActive = !!activeLead;
          return (
            <div
              key={tp.id}
              style={{
                position: 'absolute',
                left: `${tp.x}%`,
                top: `${tp.y}%`,
                transform: 'translate(-50%, -50%)',
                zIndex: 8,
              }}
            >
              <button
                type="button"
                data-testpoint-id={tp.id}
                data-testpoint-kind={tp.kind}
                aria-label={`${tp.label}（节点 ${tp.nodeName}）`}
                title={`${tp.label} · 节点 ${tp.nodeName} · ${fmtVolts(voltage)}`}
                onClick={() => {
                  if (activeLead) onAttachLeadToNode(activeLead, tp.id);
                }}
                onMouseEnter={() => setHover({ kind: 'tp', id: tp.id })}
                onMouseLeave={() => setHover((h) => (h?.kind === 'tp' && h.id === tp.id ? null : h))}
                style={{
                  display: 'block',
                  width: 18,
                  height: 18,
                  padding: 0,
                  borderRadius: '50%',
                  border: '2px solid rgba(248,250,252,.9)',
                  background: `radial-gradient(circle at 32% 28%, #ffffff 0%, ${color} 46%, #111111 100%)`,
                  boxShadow: isActive
                    ? `0 0 0 3px #38bdf8, 0 0 12px #38bdf8`
                    : `0 0 0 1px ${color}, 0 0 6px ${color}66`,
                  cursor: activeLead ? 'crosshair' : 'default',
                  outline: 'none',
                }}
              />
              <span
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: 'calc(50% + 10px)',
                  transform: 'translateX(-50%)',
                  fontSize: 8,
                  fontWeight: 700,
                  color: '#f8fafc',
                  textShadow: '0 1px 2px #000',
                  whiteSpace: 'nowrap',
                  pointerEvents: 'none',
                }}
              >
                {tp.id}
              </span>
              {attached.length > 0 ? (
                <span
                  style={{
                    position: 'absolute',
                    left: tp.x > 78 ? undefined : 'calc(50% + 13px)',
                    right: tp.x > 78 ? 'calc(50% + 13px)' : undefined,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: tp.x > 78 ? 'flex-end' : 'flex-start',
                    gap: 2,
                    pointerEvents: 'none',
                    zIndex: 20,
                  }}
                >
                  {attached.map((lead) => {
                    const chip = leadChipOf(lead);
                    return (
                      <span
                        key={lead}
                        data-lead-chip={lead}
                        style={{
                          padding: '1px 4px',
                          borderRadius: 3,
                          border: '1px solid rgba(255,255,255,.55)',
                          background: chip.bg,
                          color: chip.fg,
                          fontSize: 8,
                          fontWeight: 800,
                          lineHeight: 1.3,
                          whiteSpace: 'nowrap',
                          boxShadow: '0 1px 3px rgba(0,0,0,.5)',
                        }}
                      >
                        {chip.label}
                      </span>
                    );
                  })}
                </span>
              ) : null}
            </div>
          );
        })}

        {/* all jumpers */}
        {board.jumpers.map((j) => {
          const closed = jumpers[j.id] ?? j.closed;
          return (
            <div
              key={j.id}
              style={{
                position: 'absolute',
                left: `${j.x}%`,
                top: `${j.y}%`,
                transform: 'translate(-50%, -50%)',
                zIndex: 10,
              }}
            >
              <button
                type="button"
                data-jumper-id={j.id}
                data-jumper-state={closed ? 'closed' : 'open'}
                aria-pressed={closed}
                aria-label={`${j.label} ${closed ? '已闭合' : '断开'}`}
                title={`${j.label} · ${j.description}`}
                onClick={() => onToggleJumper(j.id)}
                onMouseEnter={() => setHover({ kind: 'jumper', id: j.id })}
                onMouseLeave={() => setHover((h) => (h?.kind === 'jumper' && h.id === j.id ? null : h))}
                style={{
                  position: 'relative',
                  display: 'block',
                  width: 50,
                  height: 27,
                  padding: 0,
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: 5,
                    top: 10,
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: '#eab308',
                    border: '1px solid #713f12',
                  }}
                />
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: 37,
                    top: 10,
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: '#eab308',
                    border: '1px solid #713f12',
                  }}
                />
                {closed ? (
                  <span
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      left: 3,
                      top: 4,
                      width: 44,
                      height: 18,
                      borderRadius: 4,
                      background: 'linear-gradient(180deg,#1f2937,#020617)',
                      border: '1px solid #000',
                      boxShadow: '0 2px 4px rgba(0,0,0,.65)',
                      color: '#e2e8f0',
                      fontSize: 7,
                      fontWeight: 800,
                      lineHeight: '18px',
                      textAlign: 'center',
                    }}
                  >
                    已插
                  </span>
                ) : (
                  <span
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      left: 10,
                      top: 13,
                      width: 30,
                      height: 2,
                      borderTop: '2px dashed rgba(250,204,21,.55)',
                    }}
                  />
                )}
              </button>
              <div
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: 27,
                  transform: 'translateX(-50%)',
                  fontSize: 7.5,
                  fontWeight: 700,
                  color: '#fef3c7',
                  textShadow: '0 1px 2px #000',
                  whiteSpace: 'nowrap',
                  pointerEvents: 'none',
                }}
              >
                {j.label}
              </div>
            </div>
          );
        })}

        {/* all board potentiometers */}
        {board.potentiometers.map((p) => {
          const w = Math.max(0, Math.min(1, pots[p.id] ?? p.wiper));
          const total = p.resistance;
          return (
            <div
              key={p.id}
              data-pot-id={p.id}
              style={{
                position: 'absolute',
                left: `${p.x}%`,
                top: `${p.y}%`,
                transform: 'translate(-50%, -50%)',
                zIndex: 12,
                padding: '3px 5px 4px',
                borderRadius: 8,
                border: '1px solid #60a5fa',
                background: 'linear-gradient(145deg,#1e40af 0%,#1d4ed8 55%,#1e3a8a 100%)',
                boxShadow: '0 2px 8px rgba(0,0,0,.45), inset 0 1px 0 rgba(191,219,254,.35)',
              }}
              onMouseEnter={() => setHover({ kind: 'pot', id: p.id })}
              onMouseLeave={() => setHover((h) => (h?.kind === 'pot' && h.id === p.id ? null : h))}
            >
              <Knob
                label={p.label}
                value={w}
                min={0}
                max={1}
                step={0.01}
                fineStep={0.001}
                size="sm"
                accentColor="#93c5fd"
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => onChangePot(p.id, v)}
              />
              <div
                style={{
                  marginTop: 1,
                  fontSize: 7.5,
                  lineHeight: 1.2,
                  color: '#dbeafe',
                  textAlign: 'center',
                  whiteSpace: 'nowrap',
                }}
              >
                等效 {fmtOhms(total * w)} / {fmtOhms(total * (1 - w))}
              </div>
            </div>
          );
        })}

        {/* colour legend */}
        <div
          style={{
            position: 'absolute',
            left: '1.5%',
            bottom: '1.2%',
            display: 'flex',
            gap: 7,
            fontSize: 8,
            color: '#e2e8f0',
            opacity: 0.8,
            zIndex: 4,
            pointerEvents: 'none',
            textShadow: '0 1px 2px #000',
          }}
        >
          {(Object.keys(TP_KIND_LABEL) as PcbTestPoint['kind'][]).map((k) => (
            <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              <i
                aria-hidden="true"
                style={{
                  display: 'inline-block',
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: TP_COLOR[k],
                  border: '1px solid rgba(255,255,255,.65)',
                }}
              />
              {TP_KIND_LABEL[k]}
            </span>
          ))}
        </div>

        {activeLead && activeChip ? (
          <div
            style={{
              position: 'absolute',
              left: '50%',
              bottom: '1.2%',
              transform: 'translateX(-50%)',
              padding: '3px 10px',
              borderRadius: 6,
              border: `1px solid ${activeChip.bg}`,
              background: 'rgba(2,6,23,.92)',
              color: activeChip.fg === '#1f2937' ? '#fef08a' : '#e2e8f0',
              fontSize: 10,
              fontWeight: 700,
              zIndex: 30,
              pointerEvents: 'none',
            }}
          >
            接线中：{activeChip.label} → 点击任一测试排针挂接
          </div>
        ) : null}
      </div>

      {/* compact measurable-resistor quick reference */}
      <div
        data-measurable-resistors="true"
        style={{
          border: '1px solid #334155',
          borderRadius: 8,
          background: '#0b1220',
          padding: '5px 8px',
          color: '#cbd5e1',
          fontSize: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 800, color: '#fbbf24' }}>可测电阻速查</span>
          <span style={{ color: '#fca5a5' }}>⚠ 请先断电！用万用表 Ω 档测阻</span>
          <span style={{ color: '#64748b' }}>（红黑表笔分别接两端节点）</span>
        </div>
        <div style={{ display: 'flex', gap: 4, overflowX: 'auto', paddingTop: 3, paddingBottom: 1 }}>
          {board.measurableResistors.map((r) => (
            <span
              key={r.ref}
              title={`${r.ref} · ${r.nodeA} ↔ ${r.nodeB} · ${fmtOhms(r.resistance)}`}
              style={{
                flex: '0 0 auto',
                padding: '1px 5px',
                borderRadius: 4,
                border: '1px solid #334155',
                background: '#111827',
                color: '#fde68a',
                fontSize: 9,
                whiteSpace: 'nowrap',
              }}
            >
              {r.label || `${r.ref} ${fmtOhms(r.resistance)}`}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

export default PcbBoardView;
