import * as React from 'react';
import type {
  InstrumentConnections,
  PcbBoardDefinition,
  PcbPotentiometer,
  PcbTestPoint,
  PcbVisualCapacitor,
  PcbVisualIc,
  PcbVisualLed,
  PcbVisualLayout,
  PcbVisualOpAmpSymbol,
  PcbVisualResistor,
  PcbVisualTransistor,
  ProbeTargetId,
} from '../../types/lab';
import { ZoomPanViewport } from '../common/ZoomPanViewport';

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

/** Compact voltage for the one-line hover readout, e.g. +12.00V / +2.35V */
function fmtVoltInline(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return '—';
  if (Math.abs(v) < 0.0005) return '0.00V';
  return `${v >= 0 ? '+' : ''}${Math.abs(v) < 1 ? Math.abs(v).toFixed(3) : Math.abs(v).toFixed(2)}V`;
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

function withAlpha(hex: string, alpha: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function connectorShortLabel(tp: PcbTestPoint): string {
  if (tp.kind === 'gnd') return tp.id;
  if (tp.kind === 'input') return tp.id === 'IN' ? '输入' : tp.id.replace(/^IN-?/, '输入');
  if (tp.kind === 'output') return tp.id.replace(/^OUT-?/, '输出');
  if (tp.kind === 'power') {
    if (tp.id.includes('VCC_POS')) return 'VCC';
    if (tp.id.includes('VCC_NEG')) return 'VCC-';
    return 'VCC';
  }
  return tp.id;
}

/* ------------------------------------------------------------------ */
/* Resistor colour-code helpers                                         */
/* ------------------------------------------------------------------ */

const BAND_DIGIT = ['#111827', '#7c2d12', '#dc2626', '#f97316', '#eab308', '#16a34a', '#2563eb', '#7c3aed', '#9ca3af', '#f8fafc'];

function resistorBandColors(value: number | undefined): string[] {
  if (value === undefined || !Number.isFinite(value) || value <= 0) {
    return ['#6b7280', '#6b7280', '#6b7280', '#6b7280', '#d4af37'];
  }
  let x = value;
  let exp = 0;
  while (x >= 1000) {
    x /= 10;
    exp += 1;
  }
  while (x < 100) {
    x *= 10;
    exp -= 1;
  }
  let n = Math.round(x);
  if (n >= 1000) {
    n = Math.round(n / 10);
    exp += 1;
  }
  const d = String(n).padStart(3, '0').slice(0, 3);
  const mult = exp >= 0 && exp <= 9 ? BAND_DIGIT[exp] : exp === -1 ? '#d4af37' : '#c0c0c0';
  return [BAND_DIGIT[Number(d[0])], BAND_DIGIT[Number(d[1])], BAND_DIGIT[Number(d[2])], mult, '#d4af37'];
}

/* ------------------------------------------------------------------ */
/* Blue multi-turn precision potentiometer (W 204 / W 104 style)       */
/* ------------------------------------------------------------------ */

const POT_MAIN_STEP = 0.01;
const POT_FINE_STEP = 0.002;

function potResistanceCode(resistance: number): string {
  if (resistance === 200000) return 'W 204';
  if (resistance === 100000) return 'W 104';
  if (resistance === 1000) return 'W 102';
  if (resistance === 100) return 'W 101';
  if (!Number.isFinite(resistance) || resistance <= 0) return 'W 000';
  const exp = Math.max(0, Math.floor(Math.log10(resistance)) - 1);
  const mant = Math.round(resistance / Math.pow(10, exp));
  return `W ${mant}${exp}`;
}

function PcbPrecisionPot({
  pot,
  wiper,
  onChange,
  onHoverChange,
}: {
  pot: PcbPotentiometer;
  wiper: number;
  onChange: (next: number) => void;
  onHoverChange?: (hovered: boolean) => void;
}): React.ReactElement {
  const w = Math.max(0, Math.min(1, wiper));
  const angle = -135 + w * 270;
  const liveRef = React.useRef(w);
  liveRef.current = w;
  const cfgRef = React.useRef({ onChange, w });
  cfgRef.current = { onChange, w };
  const shiftRef = React.useRef(false);
  const timerRef = React.useRef<{ timeout: number | null; interval: number | null }>({
    timeout: null,
    interval: null,
  });

  const stopRepeat = React.useCallback(() => {
    if (timerRef.current.timeout !== null) window.clearTimeout(timerRef.current.timeout);
    if (timerRef.current.interval !== null) window.clearInterval(timerRef.current.interval);
    timerRef.current.timeout = null;
    timerRef.current.interval = null;
  }, []);

  const stepOnce = React.useCallback((direction: 1 | -1, fine: boolean) => {
    const inc = fine ? POT_FINE_STEP : POT_MAIN_STEP;
    const cur = liveRef.current;
    const next = Number(Math.max(0, Math.min(1, cur + direction * inc)).toFixed(10));
    if (next === cur) return;
    liveRef.current = next;
    cfgRef.current.onChange(next);
  }, []);

  React.useEffect(() => {
    const onUp = () => stopRepeat();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') shiftRef.current = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') shiftRef.current = false;
    };
    window.addEventListener('mouseup', onUp);
    window.addEventListener('blur', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      stopRepeat();
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('blur', onUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [stopRepeat]);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.button !== 2) return;
    e.preventDefault();
    e.stopPropagation();
    stopRepeat();
    shiftRef.current = e.shiftKey;
    const direction: 1 | -1 = e.button === 0 ? -1 : 1;
    stepOnce(direction, e.shiftKey);
    timerRef.current.timeout = window.setTimeout(() => {
      timerRef.current.timeout = null;
      timerRef.current.interval = window.setInterval(() => {
        stepOnce(direction, shiftRef.current);
      }, 70);
    }, 350);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      stepOnce(1, e.shiftKey);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      stepOnce(-1, e.shiftKey);
    }
  };

  return (
    <div
      data-pot-id={pot.id}
      title={`${pot.label} · ${pot.description}`}
      onMouseEnter={() => onHoverChange?.(true)}
      onMouseLeave={() => onHoverChange?.(false)}
      style={{
        position: 'absolute',
        left: `${pot.x}%`,
        top: `${pot.y}%`,
        transform: 'translate(-50%, -50%)',
        zIndex: 30,
        width: 26,
        height: 44,
        userSelect: 'none',
        WebkitUserSelect: 'none',
      }}
    >
      {/* left-only white silkscreen ref — never overlaps surrounding parts */}
      <span
        aria-hidden="true"
        style={{
          position: 'absolute',
          right: 'calc(100% + 4px)',
          top: '50%',
          transform: 'translateY(-50%)',
          fontSize: 12,
          fontWeight: 800,
          lineHeight: 1.1,
          color: '#ffffff',
          textShadow: '0 1px 2px #000, 0 0 2px #000',
          whiteSpace: 'nowrap',
          letterSpacing: 0.2,
          pointerEvents: 'none',
        }}
      >
        {pot.label}
      </span>

      <div
        role="slider"
        tabIndex={0}
        aria-label={pot.label}
        aria-valuemin={0}
        aria-valuemax={1}
        aria-valuenow={w}
        aria-valuetext={`${pot.label} ${Math.round(w * 100)}%`}
        data-pot-knob="true"
        data-pot-value={w}
        data-pot-code={potResistanceCode(pot.resistance)}
        onMouseDown={handleMouseDown}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={handleKeyDown}
        style={{
          position: 'relative',
          width: 26,
          height: 44,
          boxSizing: 'border-box',
          borderRadius: 3,
          background: 'linear-gradient(90deg, #1746a2 0%, #2f73d8 22%, #4a8ce8 44%, #2a65c4 70%, #123a84 100%)',
          border: '1px solid #74a9f5',
          boxShadow: '0 2px 4px rgba(0,0,0,.6), inset 0 1px 0 rgba(191,219,254,.55), inset 0 -1px 2px rgba(0,0,0,.45)',
          cursor: 'pointer',
          outline: 'none',
          touchAction: 'none',
          overflow: 'hidden',
        }}
      >
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 3,
            textAlign: 'center',
            writingMode: 'vertical-rl',
            fontSize: 9.5,
            fontWeight: 800,
            lineHeight: '10px',
            letterSpacing: 0.4,
            color: '#ffffff',
            textShadow: '0 1px 1px rgba(0,0,0,.7)',
          }}
        >
          {potResistanceCode(pot.resistance)}
        </span>
        <span
          aria-hidden="true"
          style={{ position: 'absolute', left: 2, top: 5, width: 2, height: 22, borderRadius: 1, background: 'rgba(255,255,255,.16)' }}
        />
        <span
          data-pot-screw="true"
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: 2,
            bottom: 2,
            width: 14,
            height: 14,
            borderRadius: '50%',
            background: 'radial-gradient(circle at 35% 28%, #fff4c2 0%, #e9c46a 32%, #b8860b 68%, #6b4e16 100%)',
            border: '1px solid #78350f',
            boxShadow: '0 1px 2px rgba(0,0,0,.7), inset 0 1px 1px rgba(255,255,255,.55)',
          }}
        >
          <span
            data-pot-slot="true"
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: 10,
              height: 2,
              borderRadius: 1,
              background: 'linear-gradient(90deg, #3b2a12, #1c1607, #3b2a12)',
              transform: `translate(-50%, -50%) rotate(${angle}deg)`,
              transition: 'transform 90ms ease-out',
            }}
          />
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* SVG photorealistic schematic layer                                  */
/* ------------------------------------------------------------------ */

type HoverItem =
  | { kind: 'tp'; id: string }
  | { kind: 'jumper'; id: string }
  | { kind: 'pot'; id: string }
  | { kind: 'resistor'; ref: string }
  | { kind: 'resistorPad'; ref: string; pad: 0 | 1 }
  | null;

type SetHover = React.Dispatch<React.SetStateAction<HoverItem>>;

const sz = (v: number): number => (v <= 100 ? v * 10 : v);

function attachedLeadsForNode(connections: InstrumentConnections, node: string): string[] {
  return Object.keys(connections).filter((lead) => connections[lead] === node);
}

/* ---- resistor glyph: blue metal film body, colour rings, silver pads ---- */

function PcbResistorGlyph({
  r,
  resistance,
  dcNodes,
  connections,
  activeLead,
  showLeadChips,
  hover,
  setHover,
  onAttachLeadToNode,
}: {
  r: PcbVisualResistor;
  resistance: number | undefined;
  dcNodes: Record<string, number>;
  connections: InstrumentConnections;
  activeLead: ProbeTargetId | null;
  showLeadChips: boolean;
  hover: HoverItem;
  setHover: SetHover;
  onAttachLeadToNode: (lead: ProbeTargetId, testPointId: string) => void;
}): React.ReactElement {
  const x1 = sz(r.x1);
  const y1 = sz(r.y1);
  const x2 = sz(r.x2);
  const y2 = sz(r.y2);
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.max(20, Math.hypot(dx, dy));
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const bodyLen = Math.max(36, Math.min(len * 0.64, len - 30));
  const bodyH = Math.max(14, Math.min(26, bodyLen * 0.3));
  const bands = resistorBandColors(resistance);
  const bandW = Math.max(4, Math.min(7, bodyLen * 0.055));
  const bandGap = (bodyLen * 0.42) / Math.max(1, bands.length - 1);
  const bandStart = (-(bands.length - 1) * bandGap) / 2;

  const labelPos = r.labelPos ?? 'bottom';
  let labelX = cx;
  let labelY = cy + bodyH / 2 + 21;
  let labelAnchor: 'start' | 'middle' | 'end' = 'middle';
  if (labelPos === 'left') {
    labelX = Math.min(x1, x2) - 12;
    labelY = cy + 5;
    labelAnchor = 'end';
  } else if (labelPos === 'right') {
    labelX = Math.max(x1, x2) + 12;
    labelY = cy + 5;
    labelAnchor = 'start';
  } else if (labelPos === 'top') {
    labelY = Math.min(y1, y2) - 12;
  }

  return (
    <g
      data-pcb-resistor={r.ref}
      data-pcb-part="resistor"
      onMouseOver={(e) => {
        const target = e.target as Element;
        if (target.closest('[data-pcb-resistor-pad]')) return;
        setHover({ kind: 'resistor', ref: r.ref });
      }}
      onMouseLeave={() => setHover((h) => (h?.kind === 'resistor' && h.ref === r.ref ? null : h))}
      style={{ cursor: 'pointer' }}
    >
      <title>{`${r.ref} · ${fmtOhms(resistance ?? NaN)} · ${r.nodeA} ↔ ${r.nodeB}`}</title>

      <g transform={`translate(${cx} ${cy}) rotate(${angle})`}>
        <line x1={-len / 2} y1={0} x2={-bodyLen / 2} y2={0} stroke="#d8dee9" strokeWidth={3.4} strokeLinecap="round" />
        <line x1={bodyLen / 2} y1={0} x2={len / 2} y2={0} stroke="#d8dee9" strokeWidth={3.4} strokeLinecap="round" />

        {r.isFuse ? (
          <g data-pcb-fuse="true">
            <rect
              x={-bodyLen / 2}
              y={-bodyH / 2}
              width={bodyLen}
              height={bodyH}
              rx={Math.min(6, bodyH / 3)}
              fill="url(#pcb-fuse-grad)"
              stroke="#94a3b8"
              strokeWidth={1.4}
            />
            <rect x={-bodyLen / 2} y={-bodyH / 2} width={Math.max(5, bodyLen * 0.1)} height={bodyH} rx={2} fill="#d7dde4" opacity={0.9} />
            <rect x={bodyLen / 2 - Math.max(5, bodyLen * 0.1)} y={-bodyH / 2} width={Math.max(5, bodyLen * 0.1)} height={bodyH} rx={2} fill="#d7dde4" opacity={0.9} />
            <text x={0} y={3} textAnchor="middle" fontSize={Math.max(7, bodyH * 0.48)} fontWeight={800} fill="#1f2937" letterSpacing={0.8}>
              FUSE
            </text>
          </g>
        ) : (
          <g data-pcb-resistor-body="true">
            <rect
              x={-bodyLen / 2}
              y={-bodyH / 2}
              width={bodyLen}
              height={bodyH}
              rx={bodyH / 2}
              fill="url(#pcb-res-grad)"
              stroke="#1d5f91"
              strokeWidth={1.4}
            />
            <ellipse cx={-bodyLen * 0.06} cy={-bodyH * 0.22} rx={bodyLen * 0.38} ry={bodyH * 0.16} fill="#dbeafe" opacity={0.34} />
            <ellipse cx={bodyLen * 0.1} cy={bodyH * 0.32} rx={bodyLen * 0.4} ry={bodyH * 0.1} fill="#0b3d61" opacity={0.3} />
            {bands.map((color, i) => (
              <rect
                key={i}
                x={bandStart + i * bandGap - bandW / 2}
                y={-bodyH / 2 + 1}
                width={bandW}
                height={bodyH - 2}
                rx={1.2}
                fill={color}
                fillOpacity={0.96}
                stroke="rgba(0,0,0,.18)"
                strokeWidth={0.5}
              />
            ))}
          </g>
        )}
      </g>

      <text
        x={labelX}
        y={labelY}
        textAnchor={labelAnchor}
        fontSize={16}
        fontWeight={800}
        fill="#ffffff"
        letterSpacing={0.4}
        style={{ paintOrder: 'stroke', stroke: 'rgba(6,12,24,.82)', strokeWidth: 3.2, pointerEvents: 'none', userSelect: 'none' }}
      >
        {r.ref}
      </text>

      {([0, 1] as const).map((i) => {
        const node = i === 0 ? r.nodeA : r.nodeB;
        const px = i === 0 ? x1 : x2;
        const py = i === 0 ? y1 : y2;
        const attached = attachedLeadsForNode(connections, node);
        const firstChip = attached.length ? leadChipOf(attached[0]) : null;
        const isHovered = hover?.kind === 'resistorPad' && hover.ref === r.ref && hover.pad === i;
        const showChips = attached.length > 0 && (showLeadChips || isHovered);
        const voltage = readPcbVoltage(dcNodes, node);
        const aria = `${r.ref} 焊盘 ${i + 1} · 节点 ${node} · ${fmtVoltInline(voltage)}`;

        return (
          <g
            key={i}
            transform={`translate(${px} ${py})`}
            data-resistor-pad={`${r.ref}:${i}`}
            data-pcb-resistor-pad="true"
            data-resistor-ref={r.ref}
            data-resistor-pad-index={i}
            data-resistor-node={node}
            data-resistor-pad-attached={attached.length > 0 ? 'true' : 'false'}
            role="button"
            tabIndex={0}
            aria-label={aria}
            onMouseEnter={(e) => {
              e.stopPropagation();
              setHover({ kind: 'resistorPad', ref: r.ref, pad: i });
            }}
            onMouseLeave={() => setHover((h) => (h?.kind === 'resistorPad' && h.ref === r.ref && h.pad === i ? null : h))}
            onClick={() => {
              if (activeLead) onAttachLeadToNode(activeLead, node);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (activeLead) onAttachLeadToNode(activeLead, node);
              }
            }}
            style={{ cursor: activeLead ? 'crosshair' : 'pointer', outline: 'none' }}
          >
            <title>{aria}</title>
            <circle cx={0} cy={0} r={22} fill="transparent" />
            {attached.map((lead, j) => (
              <circle
                key={lead}
                cx={0}
                cy={0}
                r={17 + j * 3.5}
                fill="none"
                stroke={leadChipOf(lead).bg}
                strokeWidth={3.2}
                opacity={0.96}
                style={{ filter: `drop-shadow(0 0 5px ${leadChipOf(lead).bg})` }}
              />
            ))}
            {activeLead && attached.length === 0 ? (
              <circle cx={0} cy={0} r={16} fill="none" stroke="#38bdf8" strokeWidth={1.6} strokeDasharray="3 3" opacity={0.85} />
            ) : null}
            {isHovered ? <circle cx={0} cy={0} r={17} fill="none" stroke="#ffffff" strokeWidth={1.6} opacity={0.95} /> : null}
            <circle cx={0} cy={0} r={13} fill="url(#pcb-pad-grad)" stroke="#64748b" strokeWidth={1.5} />
            <circle cx={0} cy={0} r={4.8} fill="#1e293b" stroke="#0f172a" strokeWidth={1} />
            <circle cx={-3.5} cy={-4} r={2.2} fill="#ffffff" opacity={0.55} />

            {attached.length > 0 && !showChips ? (
              <g data-resistor-pad-badge="true">
                <circle cx={10} cy={-10} r={6} fill={firstChip!.bg} stroke="#ffffff" strokeWidth={1} />
                <text x={10} y={-7.5} textAnchor="middle" fontSize={7.5} fontWeight={800} fill={firstChip!.fg}>
                  {attached.length}
                </text>
              </g>
            ) : null}

            {showChips
              ? attached.map((lead, j) => {
                  const chip = leadChipOf(lead);
                  const chipW = Math.max(34, chip.label.length * 7 + 13);
                  return (
                    <g
                      key={lead}
                      data-lead-chip={lead}
                      transform={`translate(${i === 0 ? -chipW - 22 : 22} ${-18 + j * 17})`}
                    >
                      <rect x={0} y={0} width={chipW} height={16} rx={8} fill={chip.bg} stroke="#ffffff" strokeWidth={1} opacity={0.98} />
                      <text x={chipW / 2} y={11.5} textAnchor="middle" fontSize={10} fontWeight={800} fill={chip.fg}>
                        {chip.label}
                      </text>
                    </g>
                  );
                })
              : null}
          </g>
        );
      })}
    </g>
  );
}

/* ---- capacitor, transistor, IC, LED ----------------------------------- */

function PcbCapacitorGlyph({ c }: { c: PcbVisualCapacitor }): React.ReactElement {
  const x = sz(c.x);
  const y = sz(c.y);
  const lp = c.labelPos ?? 'bottom';
  let tx = 0;
  let ty = 36;
  let anchor: 'start' | 'middle' | 'end' = 'middle';
  if (lp === 'left') {
    tx = -32;
    ty = 4;
    anchor = 'end';
  } else if (lp === 'right') {
    tx = 32;
    ty = 4;
    anchor = 'start';
  } else if (lp === 'top') ty = -32;

  return (
    <g data-pcb-capacitor={c.ref} data-pcb-part="capacitor" data-cap-kind={c.kind} transform={`translate(${x} ${y})`}>
      <title>{c.ref}</title>
      {c.kind === 'electrolytic' ? (
        <g data-cap-visual="electrolytic">
          <circle r={27} fill="#090b10" stroke="#475569" strokeWidth={1.8} />
          <circle r={22.5} fill="url(#pcb-cap-top)" stroke="#e2e8f0" strokeWidth={1.5} />
          <circle r={18} fill="none" stroke="#f8fafc" strokeOpacity={0.25} strokeWidth={1} />
          <path d="M -11 0 H 11 M 0 -11 V 11" stroke="#5b6470" strokeWidth={2.4} strokeLinecap="round" opacity={0.8} />
          <circle r={2.4} fill="#64748b" />
          <path d="M -25 -8 A 27 27 0 0 1 -18 -20" fill="none" stroke="#ffffff" strokeWidth={2.4} opacity={0.4} strokeLinecap="round" />
        </g>
      ) : (
        <g data-cap-visual="film">
          <line x1={-33} y1={0} x2={-22} y2={0} stroke="#cbd5e1" strokeWidth={3} />
          <line x1={22} y1={0} x2={33} y2={0} stroke="#cbd5e1" strokeWidth={3} />
          <rect x={-22} y={-12} width={44} height={24} rx={4} fill="#1d4ed8" stroke="#93c5fd" strokeWidth={1.4} />
          <rect x={-13} y={-12} width={9} height={24} fill="#fbbf24" opacity={0.95} />
          <rect x={-22} y={-12} width={44} height={3} rx={1.5} fill="#bfdbfe" opacity={0.4} />
        </g>
      )}
      <text
        x={tx}
        y={ty}
        textAnchor={anchor}
        fontSize={15}
        fontWeight={800}
        fill="#ffffff"
        style={{ paintOrder: 'stroke', stroke: 'rgba(6,12,24,.82)', strokeWidth: 3.2, pointerEvents: 'none', userSelect: 'none' }}
      >
        {c.ref}
      </text>
    </g>
  );
}

function PcbTransistorGlyph({ t }: { t: PcbVisualTransistor }): React.ReactElement {
  const x = sz(t.x);
  const y = sz(t.y);
  const lp = t.labelPos ?? 'bottom';
  let tx = 0;
  let ty = 46;
  let anchor: 'start' | 'middle' | 'end' = 'middle';
  if (lp === 'left') {
    tx = -30;
    ty = 5;
    anchor = 'end';
  } else if (lp === 'right') {
    tx = 30;
    ty = 5;
    anchor = 'start';
  } else if (lp === 'top') ty = -34;

  return (
    <g data-pcb-transistor={t.ref} data-pcb-part="transistor" transform={`translate(${x} ${y})`}>
      <title>{t.ref} · TO-92</title>
      <line x1={-12} y1={23} x2={-12} y2={33} stroke="#cbd5e1" strokeWidth={3} />
      <line x1={0} y1={23} x2={0} y2={35} stroke="#cbd5e1" strokeWidth={3} />
      <line x1={12} y1={23} x2={12} y2={33} stroke="#cbd5e1" strokeWidth={3} />
      <path
        d="M -23 23 L -23 -5 Q -23 -25 0 -25 Q 23 -25 23 -5 L 23 23 Z"
        fill="#111318"
        stroke="#6b7280"
        strokeWidth={1.8}
      />
      <path d="M -20 20 L -20 -4 Q -20 -22 0 -22" fill="none" stroke="#f8fafc" strokeOpacity={0.25} strokeWidth={1.4} />
      <rect x={-10} y={-33} width={20} height={9} rx={2.5} fill="#1f2937" stroke="#6b7280" strokeWidth={1} />
      <text x={0} y={4} textAnchor="middle" fontSize={11} fontWeight={800} fill="#e2e8f0">
        TO-92
      </text>
      <text
        x={tx}
        y={ty}
        textAnchor={anchor}
        fontSize={15}
        fontWeight={800}
        fill="#ffffff"
        style={{ paintOrder: 'stroke', stroke: 'rgba(6,12,24,.82)', strokeWidth: 3.2, pointerEvents: 'none', userSelect: 'none' }}
      >
        {t.ref}
      </text>
    </g>
  );
}

function PcbIcGlyph({ ic, label }: { ic: PcbVisualIc; label: string }): React.ReactElement {
  const w = sz(ic.w);
  const h = sz(ic.h);
  const x = sz(ic.x) - w / 2;
  const y = sz(ic.y) - h / 2;
  const pinW = Math.max(6, w * 0.028);
  const pinH = Math.max(8, h * 0.12);
  const cy = y + h / 2;
  const notchR = Math.min(h * 0.15, 18);
  const nameSize = Math.max(12, Math.min(h * 0.24, w * 0.16));

  return (
    <g data-pcb-ic={ic.ref} data-pcb-part="ic" data-ic-package="DIP-14">
      <title>{`${ic.ref} · ${label} · DIP-14`}</title>
      <rect x={x} y={y} width={w} height={h} rx={Math.min(12, h * 0.09)} fill="#161a21" stroke="#4b5563" strokeWidth={2.2} />
      <rect x={x + 4} y={y + 4} width={w - 8} height={h - 8} rx={Math.min(8, h * 0.06)} fill="none" stroke="#374151" strokeWidth={1.2} />
      <circle cx={x} cy={cy} r={notchR} fill="#0b1020" stroke="#4b5563" strokeWidth={1.4} />
      <path d={`M ${x + 1} ${cy - notchR} A ${notchR} ${notchR} 0 0 0 ${x + 1} ${cy + notchR}`} fill="#0b1020" stroke="#6b7280" strokeWidth={1.5} />
      {Array.from({ length: 7 }, (_, i) => {
        const px = x + w * 0.08 + (i * w * 0.84) / 6 - pinW / 2;
        return (
          <g key={i}>
            <rect x={px} y={y - pinH} width={pinW} height={pinH} rx={2} fill="url(#pcb-pin-grad)" stroke="#64748b" strokeWidth={0.8} />
            <rect x={px} y={y + h} width={pinW} height={pinH} rx={2} fill="url(#pcb-pin-grad)" stroke="#64748b" strokeWidth={0.8} />
          </g>
        );
      })}
      <text x={x + w / 2} y={cy - nameSize * 0.05} textAnchor="middle" fontSize={nameSize} fontWeight={800} fill="#f8fafc" letterSpacing={1.1}>
        {label}
      </text>
      <text x={x + w / 2} y={cy + nameSize * 0.8} textAnchor="middle" fontSize={Math.max(9, nameSize * 0.45)} fill="#cbd5e1" letterSpacing={1.2}>
        {ic.ref} · DIP-14
      </text>
      <circle cx={x + w * 0.86} cy={y + h * 0.18} r={Math.max(2, h * 0.025)} fill="#9ca3af" />
    </g>
  );
}

function PcbLedGlyph({ led, lit }: { led: PcbVisualLed; lit: boolean }): React.ReactElement {
  const x = sz(led.x);
  const y = sz(led.y);
  const color = led.color === 'green' ? '#22c55e' : '#ef4444';
  const dark = led.color === 'green' ? '#14532d' : '#7f1d1d';
  return (
    <g data-pcb-led={led.ref} data-led-color={led.color} data-led-lit={lit ? 'true' : 'false'} transform={`translate(${x} ${y})`}>
      <title>{led.ref}</title>
      {lit ? (
        <>
          <circle r={28} fill={color} opacity={0.2} style={{ filter: 'blur(5px)' }} />
          <circle r={19} fill="none" stroke={color} strokeWidth={2.4} opacity={0.55} />
        </>
      ) : null}
      <circle r={13} fill={color} opacity={lit ? 1 : 0.72} stroke={lit ? '#ffffff' : '#9ca3af'} strokeWidth={1.2} />
      <circle cx={-3.5} cy={-4} r={3.1} fill="#ffffff" opacity={lit ? 0.85 : 0.35} />
      <path d="M -13 12 L -17 23 M 13 12 L 17 23" stroke="#cbd5e1" strokeWidth={2.5} strokeLinecap="round" />
      <text
        x={0}
        y={32}
        textAnchor="middle"
        fontSize={13}
        fontWeight={800}
        fill="#ffffff"
        style={{ paintOrder: 'stroke', stroke: 'rgba(6,12,24,.82)', strokeWidth: 3, pointerEvents: 'none', userSelect: 'none' }}
      >
        {led.ref}
      </text>
      {lit ? <circle r={17} fill="none" stroke={dark} strokeWidth={1} opacity={0.8} /> : null}
    </g>
  );
}

function PcbOpAmpSymbolGlyph({ sym }: { sym: PcbVisualOpAmpSymbol }): React.ReactElement {
  const cx = sz(sym.x);
  const cy = sz(sym.y);
  const dir = sym.flip ? -1 : 1;
  const xBase = -26 * dir;
  const xTip = 28 * dir;
  const xSign = -16 * dir;
  const topSign = sym.plusTop ? '+' : '−';
  const botSign = sym.plusTop ? '−' : '+';
  return (
    <g
      data-pcb-opamp-symbol={sym.label ?? 'OP'}
      transform={`translate(${cx} ${cy})`}
      pointerEvents="none"
    >
      <polygon
        points={`${xBase},-28 ${xBase},28 ${xTip},0`}
        fill="rgba(8, 12, 24, 0.24)"
        stroke="#ffffff"
        strokeWidth={2.6}
        strokeLinejoin="round"
      />
      <text x={xSign} y={-8} textAnchor="middle" fontSize={14} fontWeight={800} fill="#ffffff">
        {topSign}
      </text>
      <text x={xSign} y={17} textAnchor="middle" fontSize={14} fontWeight={800} fill="#ffffff">
        {botSign}
      </text>
      {sym.label ? (
        <text
          x={-4 * dir}
          y={4}
          textAnchor="middle"
          fontSize={10.5}
          fontWeight={800}
          fill="#fef08a"
          opacity={0.95}
        >
          {sym.label}
        </text>
      ) : null}
    </g>
  );
}

/* ---- complete SVG schematic layer ------------------------------------- */

function PcbSchematicLayer({
  board,
  layout,
  dcNodes,
  connections,
  activeLead,
  ledLit,
  showLeadChips,
  hover,
  setHover,
  onAttachLeadToNode,
}: {
  board: PcbBoardDefinition;
  layout: PcbVisualLayout;
  dcNodes: Record<string, number>;
  connections: InstrumentConnections;
  activeLead: ProbeTargetId | null;
  ledLit: boolean;
  showLeadChips: boolean;
  hover: HoverItem;
  setHover: SetHover;
  onAttachLeadToNode: (lead: ProbeTargetId, testPointId: string) => void;
}): React.ReactElement {
  return (
    <svg
      data-pcb-schematic="true"
      data-pcb-backdrop={board.id}
      viewBox="0 0 1000 1000"
      preserveAspectRatio="none"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }}
    >
      <defs>
        <linearGradient id="pcb-res-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8fd4ff" />
          <stop offset="34%" stopColor="#4ea8de" />
          <stop offset="72%" stopColor="#3892c7" />
          <stop offset="100%" stopColor="#1d6fa5" />
        </linearGradient>
        <linearGradient id="pcb-fuse-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f1f5f9" />
          <stop offset="55%" stopColor="#cbd5e1" />
          <stop offset="100%" stopColor="#94a3b8" />
        </linearGradient>
        <radialGradient id="pcb-pad-grad" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="45%" stopColor="#cbd5e1" />
          <stop offset="100%" stopColor="#64748b" />
        </radialGradient>
        <radialGradient id="pcb-cap-top" cx="35%" cy="28%" r="70%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor="#d8dee7" />
          <stop offset="100%" stopColor="#8b95a5" />
        </radialGradient>
        <linearGradient id="pcb-pin-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f8fafc" />
          <stop offset="45%" stopColor="#cbd5e1" />
          <stop offset="100%" stopColor="#64748b" />
        </linearGradient>
        <pattern id="pcb-grid" width={25} height={25} patternUnits="userSpaceOnUse">
          <path d="M 0 0 H 25 M 0 0 V 25" stroke="#ffffff" strokeOpacity={0.035} strokeWidth={1} />
        </pattern>
      </defs>

      {/* board micro-texture, never gold fake traces */}
      <rect width={1000} height={1000} fill="url(#pcb-grid)" pointerEvents="none" />
      <rect width={1000} height={1000} fill="none" stroke="rgba(255,255,255,.14)" strokeWidth={2} pointerEvents="none" />

      {/* Title block — white silkscreen in the top-right, just like the JNU board */}
      <g data-pcb-board-title="true">
        <text x={962} y={43} textAnchor="end" fontSize={21} fontWeight={800} fill="#ffffff" letterSpacing={0.8}>
          {layout.boardTitleCn}
        </text>
        <text x={962} y={63} textAnchor="end" fontSize={11.5} fontWeight={700} fill="#ffffff" opacity={0.9} letterSpacing={1.8}>
          {layout.boardSubtitleEn}
        </text>
      </g>

      {/* Pure-white silkscreen schematic traces (from PcbVisualLayout.traces) */}
      <g data-pcb-traces="true">
        {layout.traces.map((d, i) =>
          /^[Mm]/.test(d.trim()) ? (
            <path
              key={i}
              data-pcb-trace={i}
              d={d}
              stroke="#ffffff"
              strokeWidth={3.4}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          ) : (
            <polyline
              key={i}
              data-pcb-trace={i}
              points={d}
              stroke="#ffffff"
              strokeWidth={3.4}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          ),
        )}
      </g>

      {layout.sectionLabels?.map((s, i) => (
        <text
          key={i}
          data-pcb-section-label={s.text}
          x={sz(s.x)}
          y={sz(s.y)}
          textAnchor="middle"
          fontSize={13}
          fontWeight={700}
          fill="#ffffff"
          opacity={0.76}
          letterSpacing={0.8}
          style={{ paintOrder: 'stroke', stroke: 'rgba(6,12,24,.6)', strokeWidth: 2.4 }}
        >
          {s.text}
        </text>
      ))}

      {layout.capacitors?.map((c) => <PcbCapacitorGlyph key={c.ref} c={c} />)}
      {layout.transistors?.map((t) => <PcbTransistorGlyph key={t.ref} t={t} />)}
      {layout.ics?.map((ic) => (
        <PcbIcGlyph key={ic.ref} ic={ic} label={board.icLabel ?? 'DIP-14'} />
      ))}
      {layout.opAmpSymbols?.map((sym, i) => (
        <PcbOpAmpSymbolGlyph key={sym.label ?? i} sym={sym} />
      ))}
      {layout.leds?.map((l) => <PcbLedGlyph key={l.ref} led={l} lit={ledLit} />)}

      {layout.resistors.map((r) => (
        <PcbResistorGlyph
          key={r.ref}
          r={r}
          resistance={r.resistance ?? board.measurableResistors.find((m) => m.ref === r.ref)?.resistance}
          dcNodes={dcNodes}
          connections={connections}
          activeLead={activeLead}
          showLeadChips={showLeadChips}
          hover={hover}
          setHover={setHover}
          onAttachLeadToNode={onAttachLeadToNode}
        />
      ))}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Test-point / pin-header marker                                      */
/* ------------------------------------------------------------------ */

function TestPointMarker({
  tp,
  voltage,
  attached,
  activeLead,
  hovered,
  showLeadChips,
  onEnter,
  onLeave,
  onAttach,
}: {
  tp: PcbTestPoint;
  voltage: number | null;
  attached: string[];
  activeLead: ProbeTargetId | null;
  hovered: boolean;
  showLeadChips: boolean;
  onEnter: () => void;
  onLeave: () => void;
  onAttach: () => void;
}): React.ReactElement {
  const isTest = tp.kind === 'test';
  const firstChip = attached.length ? leadChipOf(attached[0]) : null;
  const showChips = attached.length > 0 && (showLeadChips || hovered);
  const labelRight = tp.x < 85;
  const labelText = isTest ? tp.id : connectorShortLabel(tp);
  const glow = attached.map((lead) => `0 0 0 2px ${leadChipOf(lead).bg}, 0 0 10px ${leadChipOf(lead).bg}`).join(', ');

  const base: React.CSSProperties = isTest
    ? {
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 15,
        height: 15,
        padding: 0,
        border: '1.5px solid #f8fafc',
        borderRadius: 1.5,
        background: 'rgba(10,15,25,.08)',
        cursor: activeLead ? 'crosshair' : 'pointer',
        outline: 'none',
        boxSizing: 'border-box',
      }
    : {
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-evenly',
        width: 22,
        height: 13,
        padding: 0,
        border: '1px solid #020617',
        borderRadius: 2,
        background: 'linear-gradient(180deg,#2b3038 0%,#090b0f 100%)',
        cursor: activeLead ? 'crosshair' : 'pointer',
        outline: 'none',
        boxSizing: 'border-box',
      };

  return (
    <div
      style={{
        position: 'absolute',
        left: `${tp.x}%`,
        top: `${tp.y}%`,
        transform: 'translate(-50%, -50%)',
        zIndex: hovered ? 50 : 20,
      }}
    >
      <button
        type="button"
        data-testpoint-id={tp.id}
        data-testpoint-kind={tp.kind}
        data-testpoint-visual={isTest ? 'test-box' : 'pin-header'}
        aria-label={`${tp.label}（节点 ${tp.nodeName}）`}
        title={`${tp.label} · 节点 ${tp.nodeName} · ${fmtVolts(voltage)}${
          attached.length ? ` · 已接: ${attached.map((l) => leadChipOf(l).label).join(', ')}` : ''
        }`}
        onClick={() => {
          if (activeLead) onAttach();
        }}
        onMouseEnter={onEnter}
        onMouseLeave={onLeave}
        style={{ ...base, boxShadow: glow || (hovered ? '0 0 0 2px #38bdf8' : undefined) }}
      >
        {isTest ? (
          <span
            data-testpoint-pin="true"
            aria-hidden="true"
            style={{
              display: 'block',
              width: 9,
              height: 9,
              borderRadius: '50%',
              border: '1px solid #64748b',
              background: 'radial-gradient(circle at 35% 30%, #ffffff 0%, #e2e8f0 42%, #94a3b8 100%)',
              boxShadow: '0 1px 1px rgba(0,0,0,.45)',
              pointerEvents: 'none',
            }}
          />
        ) : (
          <>
            <span
              data-testpoint-pin="true"
              aria-hidden="true"
              style={{
                display: 'block',
                width: 5,
                height: 7,
                borderRadius: 1,
                border: '1px solid #713f12',
                background: 'linear-gradient(135deg,#fff7cc 0%,#facc15 45%,#ca8a04 100%)',
                pointerEvents: 'none',
              }}
            />
            <span
              data-testpoint-pin="true"
              aria-hidden="true"
              style={{
                display: 'block',
                width: 5,
                height: 7,
                borderRadius: 1,
                border: '1px solid #713f12',
                background: 'linear-gradient(135deg,#fff7cc 0%,#facc15 45%,#ca8a04 100%)',
                pointerEvents: 'none',
              }}
            />
          </>
        )}
      </button>

      <span
        data-testpoint-label="true"
        style={
          tp.kind === 'input'
            ? {
                position: 'absolute',
                left: '50%',
                bottom: 'calc(100% + 3px)',
                transform: 'translateX(-50%)',
                fontSize: 11.5,
                fontWeight: 800,
                lineHeight: 1.15,
                color: '#ffffff',
                textShadow: '0 1px 2px #000, 0 0 2px #000',
                whiteSpace: 'nowrap',
                pointerEvents: 'none',
                letterSpacing: 0.2,
              }
            : {
                position: 'absolute',
                left: labelRight ? 'calc(100% + 4px)' : undefined,
                right: labelRight ? undefined : 'calc(100% + 4px)',
                top: '50%',
                transform: 'translateY(-50%)',
                fontSize: 12,
                fontWeight: 800,
                lineHeight: 1.15,
                color: '#ffffff',
                textShadow: '0 1px 2px #000, 0 0 2px #000',
                whiteSpace: 'nowrap',
                pointerEvents: 'none',
                letterSpacing: 0.2,
              }
        }
      >
        {labelText}
      </span>

      {attached.length > 0 && !showChips ? (
        <span
          aria-hidden="true"
          data-testpoint-lead-badge="true"
          style={{
            position: 'absolute',
            right: -5,
            top: -5,
            minWidth: 12,
            height: 12,
            padding: '0 2px',
            borderRadius: 99,
            background: firstChip!.bg,
            color: firstChip!.fg,
            border: '1px solid #ffffff',
            fontSize: 8,
            fontWeight: 800,
            lineHeight: '10px',
            textAlign: 'center',
            pointerEvents: 'none',
          }}
        >
          {attached.length > 1 ? attached.length : ''}
        </span>
      ) : null}

      {showChips ? (
        <span
          data-testpoint-lead-chips="true"
          style={{
            position: 'absolute',
            left: tp.x > 76 ? undefined : 'calc(50% + 18px)',
            right: tp.x > 76 ? 'calc(50% + 18px)' : undefined,
            top: 'calc(50% - 4px)',
            display: 'flex',
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: tp.x > 76 ? 'flex-end' : 'flex-start',
            alignItems: 'center',
            width: 92,
            gap: 2,
            pointerEvents: 'none',
            zIndex: 30,
          }}
        >
          {attached.map((lead) => {
            const chip = leadChipOf(lead);
            return (
              <span
                key={lead}
                data-lead-chip={lead}
                style={{
                  padding: '1px 5px',
                  borderRadius: 99,
                  border: '1px solid rgba(255,255,255,.6)',
                  background: chip.bg,
                  color: chip.fg,
                  fontSize: 9.5,
                  fontWeight: 800,
                  lineHeight: 1.35,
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
}

/* ------------------------------------------------------------------ */
/* Main component                                                      */
/* ------------------------------------------------------------------ */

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
  const [showLeadChips, setShowLeadChips] = React.useState(false);

  const layout = board.visualLayout;
  const powerConnected = Object.entries(connections).some(
    ([lead, node]) => lead !== 'psu_earth' && lead.startsWith('psu_') && !!node,
  );
  const ledLit = powerOn && powerConnected;

  const attachedForTp = (tp: PcbTestPoint): string[] =>
    Object.keys(connections).filter((lead) => connections[lead] === tp.id);

  const resistanceOf = (r: PcbVisualResistor): number | undefined =>
    r.resistance ?? board.measurableResistors.find((m) => m.ref === r.ref)?.resistance;

  let hoverText: React.ReactNode = null;
  if (hover) {
    if (hover.kind === 'tp') {
      const tp = board.testPoints.find((t) => t.id === hover.id);
      if (tp) {
        const attached = attachedForTp(tp);
        hoverText = (
          <>
            <b style={{ color: '#7dd3fc' }}>{tp.label}</b>
            <span style={{ margin: '0 4px', color: '#64748b' }}>·</span>
            节点 <code style={{ color: '#fde68a' }}>{tp.nodeName}</code>
            <span style={{ margin: '0 4px', color: '#64748b' }}>·</span>
            直流 <b>{fmtVoltInline(readPcbVoltage(dcNodes, tp.nodeName))}</b>
            <span style={{ margin: '0 4px', color: '#64748b' }}>·</span>
            已接探头：<b style={{ color: attached.length ? '#86efac' : '#94a3b8' }}>{attached.length ? attached.map((l) => leadChipOf(l).label).join('、') : '无'}</b>
            {tp.description ? <span style={{ color: '#94a3b8' }}> · {tp.description}</span> : null}
          </>
        );
      }
    } else if (hover.kind === 'jumper') {
      const j = board.jumpers.find((x) => x.id === hover.id);
      if (j) {
        const closed = jumpers[j.id] ?? j.closed;
        const va = readPcbVoltage(dcNodes, j.nodeA);
        const vb = readPcbVoltage(dcNodes, j.nodeB);
        const attached = Object.keys(connections).filter((lead) => connections[lead] === j.nodeA || connections[lead] === j.nodeB);
        hoverText = (
          <>
            <b style={{ color: '#fde68a' }}>{j.label}</b>
            <span style={{ margin: '0 4px', color: '#64748b' }}>·</span>
            节点 <code>{j.nodeA}</code> {fmtVoltInline(va)} ↔ <code>{j.nodeB}</code> {fmtVoltInline(vb)}
            <span style={{ margin: '0 4px', color: '#64748b' }}>·</span>
            {j.description}
            <span style={{ margin: '0 4px', color: '#64748b' }}>·</span>
            <b style={{ color: closed ? '#86efac' : '#fca5a5' }}>{closed ? '已插短路帽（闭合）' : '开路（未插）'}</b>
            <span style={{ margin: '0 4px', color: '#64748b' }}>·</span>
            已接探头：{attached.length ? attached.map((l) => leadChipOf(l).label).join('、') : '无'}
          </>
        );
      }
    } else if (hover.kind === 'pot') {
      const p = board.potentiometers.find((x) => x.id === hover.id);
      if (p) {
        const w = Math.max(0, Math.min(1, pots[p.id] ?? p.wiper));
        hoverText = (
          <>
            <b style={{ color: '#93c5fd' }}>{p.label}</b>
            <span style={{ margin: '0 4px', color: '#64748b' }}>·</span>
            {p.description}
            <span style={{ margin: '0 4px', color: '#64748b' }}>·</span>
            比例 {Math.round(w * 100)}% · 等效阻值 <b>{fmtOhms(p.resistance * w)}</b> / {fmtOhms(p.resistance * (1 - w))} · 总阻{' '}
            {fmtOhms(p.resistance)}
          </>
        );
      }
    } else if (hover.kind === 'resistor' || hover.kind === 'resistorPad') {
      const r = layout?.resistors.find((x) => x.ref === hover.ref);
      if (r) {
        const res = resistanceOf(r);
        if (hover.kind === 'resistorPad') {
          const node = hover.pad === 0 ? r.nodeA : r.nodeB;
          const v = readPcbVoltage(dcNodes, node);
          hoverText = (
            <span data-pcb-hover-resistor-pad="true">
              {`${r.ref} (${fmtOhms(res ?? NaN)}) · 焊盘 ${node} (${fmtVoltInline(v)})`}
            </span>
          );
        } else {
          const va = readPcbVoltage(dcNodes, r.nodeA);
          const vb = readPcbVoltage(dcNodes, r.nodeB);
          hoverText = (
            <span data-pcb-hover-resistor="true">
              {`${r.ref} (${fmtOhms(res ?? NaN)}) · 焊盘 ${r.nodeA} (${fmtVoltInline(va)}) ↔ ${r.nodeB} (${fmtVoltInline(vb)})`}
            </span>
          );
        }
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
      {/* Status strip — OUTSIDE the zoom/pan viewport so it never covers the board. */}
      <div
        data-pcb-status-bar="true"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          minHeight: 30,
          padding: '4px 10px',
          borderRadius: 8,
          border: '1px solid #334155',
          background: 'linear-gradient(180deg,#111c2e,#0b1220)',
          color: '#e2e8f0',
          fontSize: 11.5,
          lineHeight: 1.35,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <span style={{ fontSize: 12.5, fontWeight: 800, color: '#f8fafc', whiteSpace: 'nowrap' }}>{board.title}</span>
          <span
            aria-label={`PWR ON/OFF 指示：${ledLit ? '已通电' : '未通电'}`}
            data-power-led={ledLit ? 'on' : 'off'}
            title={`PWR ON/OFF 指示：${ledLit ? '已通电' : '未通电'}`}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}
          >
            <span
              style={{
                display: 'block',
                width: 10,
                height: 10,
                borderRadius: '50%',
                border: '1px solid #7f1d1d',
                background: ledLit
                  ? 'radial-gradient(circle at 35% 30%, #fff 0%, #ff4040 45%, #b91c1c 100%)'
                  : '#3f1d1d',
                boxShadow: ledLit ? '0 0 9px 3px rgba(255,64,64,.85)' : 'none',
              }}
            />
            <span style={{ fontSize: 10.5, fontWeight: 800, color: ledLit ? '#fca5a5' : '#94a3b8' }}>
              PWR {ledLit ? 'ON' : 'OFF'}
            </span>
          </span>
          <button
            type="button"
            data-pcb-lead-chip-toggle="true"
            onClick={() => setShowLeadChips((v) => !v)}
            title="切换 PCB 测试排针上探头标签的显示方式"
            style={{
              padding: '1px 7px',
              borderRadius: 5,
              border: `1px solid ${showLeadChips ? '#38bdf8' : '#475569'}`,
              background: showLeadChips ? 'rgba(56,189,248,.18)' : 'rgba(15,23,42,.7)',
              color: showLeadChips ? '#7dd3fc' : '#cbd5e1',
              fontSize: 10.5,
              fontWeight: 700,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            探头标示：{showLeadChips ? '常驻' : '悬停'}
          </button>
        </div>
        <div
          data-pcb-hover-readout="true"
          style={{ flex: 1, minWidth: 220, textAlign: 'right', color: '#e2e8f0', overflow: 'hidden', textOverflow: 'ellipsis' }}
        >
          {hoverText ?? (activeLead && activeChip ? (
            <span style={{ color: activeChip.fg === '#1f2937' ? '#fef08a' : '#e2e8f0', fontWeight: 700 }}>
              接线中：{activeChip.label} → 点击测试点 / 电阻焊盘 / 排针挂接
            </span>
          ) : (
            <span style={{ opacity: 0.55 }}>悬停电阻或电阻焊盘看节点与直流电压 · 悬停测试点看探头列表 · 悬停跳线/电位器看状态与等效阻值</span>
          ))}
        </div>
      </div>

      <ZoomPanViewport resetKey={board.id}>
        <div
          style={{
            width: '100%',
            display: 'flex',
            justifyContent: 'center',
            padding: '8px 12px',
          }}
        >
          <div
            data-pcb-board-id={board.id}
            data-pcb-has-visual-layout={layout ? 'true' : 'false'}
            style={{
              position: 'relative',
              width: '100%',
              maxWidth: 560,
              aspectRatio: layout?.aspectRatio ?? '1 / 1.02',
              overflow: 'hidden',
              borderRadius: 16,
              backgroundColor: board.boardColor,
              backgroundImage:
                'radial-gradient(ellipse at 20% 8%, rgba(255,255,255,.15) 0%, rgba(255,255,255,0) 46%), radial-gradient(ellipse at 82% 96%, rgba(0,0,0,.30) 0%, rgba(0,0,0,0) 55%), linear-gradient(135deg, rgba(255,255,255,.06) 0%, rgba(0,0,0,.20) 100%)',
              boxShadow: '0 8px 24px rgba(2,6,23,.45), inset 0 0 60px rgba(0,0,0,.28), inset 0 0 0 1px rgba(255,255,255,.14)',
            }}
          >
            {layout ? (
              <PcbSchematicLayer
                board={board}
                layout={layout}
                dcNodes={dcNodes}
                connections={connections}
                activeLead={activeLead}
                ledLit={ledLit}
                showLeadChips={showLeadChips}
                hover={hover}
                setHover={setHover}
                onAttachLeadToNode={onAttachLeadToNode}
              />
            ) : (
              <div
                data-pcb-no-visual-layout="true"
                style={{
                  position: 'absolute',
                  top: 18,
                  right: 20,
                  color: 'rgba(255,255,255,.55)',
                  fontSize: 12,
                  fontWeight: 700,
                  letterSpacing: 1,
                  pointerEvents: 'none',
                }}
              >
                {board.id.toUpperCase()}
              </div>
            )}

            {/* all test points — white test-hole squares / black 1x2 pin headers */}
            {board.testPoints.map((tp) => {
              const isHovered = hover?.kind === 'tp' && hover.id === tp.id;
              return (
                <TestPointMarker
                  key={tp.id}
                  tp={tp}
                  voltage={readPcbVoltage(dcNodes, tp.nodeName)}
                  attached={attachedForTp(tp)}
                  activeLead={activeLead}
                  hovered={isHovered}
                  showLeadChips={showLeadChips}
                  onEnter={() => setHover({ kind: 'tp', id: tp.id })}
                  onLeave={() => setHover((h) => (h?.kind === 'tp' && h.id === tp.id ? null : h))}
                  onAttach={() => {
                    if (activeLead) onAttachLeadToNode(activeLead, tp.id);
                  }}
                />
              );
            })}

            {/* all jumpers — black jumper header, gold exposed pins or shorting cap */}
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
                    zIndex: 25,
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
                      width: 30,
                      height: 18,
                      padding: 0,
                      border: 'none',
                      background: 'transparent',
                      cursor: 'pointer',
                    }}
                  >
                    {/* black plastic 1x2 header housing */}
                    <span
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        inset: 0,
                        borderRadius: 2,
                        background: 'linear-gradient(180deg,#2b3038 0%,#090b0f 100%)',
                        border: '1px solid #020617',
                        boxShadow: '0 1px 2px rgba(0,0,0,.8)',
                      }}
                    />
                    {closed ? (
                      <span
                        data-jumper-cap="true"
                        aria-hidden="true"
                        style={{
                          position: 'absolute',
                          left: 1,
                          top: 0,
                          width: 28,
                          height: 18,
                          borderRadius: 3,
                          background: 'linear-gradient(180deg,#24272d 0%,#050607 100%)',
                          border: '1px solid #000',
                          boxShadow: '0 2px 3px rgba(0,0,0,.8), inset 0 1px 0 rgba(255,255,255,.12)',
                        }}
                      >
                        <span
                          style={{
                            position: 'absolute',
                            left: 5,
                            top: 3,
                            width: 18,
                            height: 1.6,
                            background: '#f8fafc',
                            borderRadius: 1,
                          }}
                        />
                      </span>
                    ) : (
                      <>
                        {[4, 20].map((left) => (
                          <span
                            key={left}
                            aria-hidden="true"
                            style={{
                              position: 'absolute',
                              left,
                              top: 4,
                              width: 6,
                              height: 10,
                              borderRadius: 1,
                              border: '1px solid #713f12',
                              background: 'linear-gradient(135deg,#fff7cc 0%,#facc15 45%,#ca8a04 100%)',
                              boxShadow: '0 0 2px rgba(250,204,21,.7)',
                            }}
                          />
                        ))}
                      </>
                    )}
                  </button>
                  <div
                    style={{
                      position: 'absolute',
                      left: '50%',
                      top: 20,
                      transform: 'translateX(-50%)',
                      fontSize: 10,
                      fontWeight: 800,
                      color: '#ffffff',
                      textShadow: '0 1px 2px #000, 0 0 2px #000',
                      whiteSpace: 'nowrap',
                      pointerEvents: 'none',
                      letterSpacing: 0.2,
                    }}
                  >
                    {j.id}
                  </div>
                </div>
              );
            })}

            {/* blue W 204 / W 104 vertical precision potentiometers */}
            {board.potentiometers.map((p) => (
              <PcbPrecisionPot
                key={p.id}
                pot={p}
                wiper={Math.max(0, Math.min(1, pots[p.id] ?? p.wiper))}
                onChange={(next) => onChangePot(p.id, next)}
                onHoverChange={(isHover) =>
                  setHover((h) => (isHover ? { kind: 'pot', id: p.id } : h?.kind === 'pot' && h.id === p.id ? null : h))
                }
              />
            ))}
          </div>
        </div>
      </ZoomPanViewport>

      {/* colour legend — moved outside the board so it never covers a test point */}
      <div
        data-pcb-color-legend="true"
        style={{
          display: 'flex',
          gap: 10,
          alignItems: 'center',
          flexWrap: 'wrap',
          fontSize: 9,
          color: '#94a3b8',
          paddingLeft: 2,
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
        <span style={{ color: '#64748b' }}>· W 204 / W 104 蓝壳电位器：左键逆时针 / 右键顺时针 · 长按连调 · Shift 微调 0.002</span>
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
          <span style={{ color: '#64748b' }}>（红黑表笔分别接两端节点，或直接点电阻两端银色焊盘）</span>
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
