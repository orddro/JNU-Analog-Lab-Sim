import * as React from 'react';
import type {
  ChannelMeasurements,
  InstrumentConnections,
  OscChannelState,
  OscCursorState,
  OscilloscopeState,
  ProbeTargetId,
  SimulationResult,
} from '../../types/lab';
import { Knob } from '../common/Knob';

export interface OscilloscopeProps {
  state: OscilloscopeState;
  simResult: SimulationResult | null;
  connections: InstrumentConnections;
  activeLead: ProbeTargetId | null;
  onChange: (patch: Partial<OscilloscopeState>) => void;
  onAutoset: () => void;
  onSelectLead: (lead: ProbeTargetId) => void;
  onDisconnectLead: (lead: ProbeTargetId) => void;
}

export const OSC_VOLTS_DIV_STEPS = [
  0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5,
];

export const OSC_TIME_DIV_STEPS = [
  200e-9, 500e-9, 1e-6, 2e-6, 5e-6, 10e-6, 20e-6, 50e-6, 100e-6, 200e-6, 500e-6,
  1e-3, 2e-3, 5e-3, 10e-3,
];

const CANVAS_W = 640;
const CANVAS_H = 420;
const GRID_COLS = 10;
const GRID_ROWS = 8;
const CH1_COLOR = '#facc15';
const CH2_COLOR = '#2dd4bf';
const CURSOR_A_COLOR = '#fb923c';
const CURSOR_B_COLOR = '#f472b6';
const CURSOR_HIT_RADIUS = 10;
const DEFAULT_CURSOR: OscCursorState = { mode: 'OFF', source: 'CH1', aDiv: 1.5, bDiv: -1.5 };

function fmtVoltsPerDiv(v: number): string {
  if (v >= 1) return `${v} V`;
  const mv = v * 1000;
  return `${Number(mv.toPrecision(3))} mV`;
}

function fmtTimePerDiv(v: number): string {
  if (v >= 1e-3) return `${Number((v * 1e3).toPrecision(3))} ms`;
  if (v >= 1e-6) return `${Number((v * 1e6).toPrecision(3))} µs`;
  return `${Number((v * 1e9).toPrecision(3))} ns`;
}

function fmtMeasVolt(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '--';
  const a = Math.abs(v);
  if (a >= 1) return `${v.toFixed(3)} V`;
  if (a >= 1e-3) return `${(v * 1e3).toFixed(2)} mV`;
  return `${(v * 1e6).toFixed(1)} µV`;
}

function fmtMeasFreq(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '--';
  if (v >= 1e6) return `${(v / 1e6).toFixed(3)} MHz`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(3)} kHz`;
  return `${v.toFixed(2)} Hz`;
}

function fmtMeasPeriod(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '--';
  if (v >= 1) return `${v.toFixed(3)} s`;
  if (v >= 1e-3) return `${(v * 1e3).toFixed(3)} ms`;
  if (v >= 1e-6) return `${(v * 1e6).toFixed(3)} µs`;
  return `${(v * 1e9).toFixed(1)} ns`;
}

function fmtCursorVoltage(v: number): string {
  if (Math.abs(v) >= 1) return `${v.toFixed(3)} V`;
  return `${(v * 1000).toFixed(1)} mV`;
}

function fmtCursorTime(v: number): string {
  const a = Math.abs(v);
  if (a >= 1e-3) return `${(v * 1e3).toFixed(3)} ms`;
  if (a >= 1e-6) return `${(v * 1e6).toFixed(3)} µs`;
  return `${(v * 1e9).toFixed(1)} ns`;
}

function drawCursorLines(ctx: CanvasRenderingContext2D, state: OscilloscopeState): void {
  const cursor = state.cursor ?? DEFAULT_CURSOR;
  if (cursor.mode === 'OFF') return;
  const colW = CANVAS_W / GRID_COLS;
  const rowH = CANVAS_H / GRID_ROWS;

  const drawOne = (div: number, color: string, label: string) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    if (cursor.mode === 'VOLTAGE') {
      const y = CANVAS_H / 2 - div * rowH;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_W, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(1, y);
      ctx.lineTo(13, y - 5);
      ctx.lineTo(13, y + 5);
      ctx.closePath();
      ctx.fill();
      ctx.font = 'bold 10px monospace';
      ctx.fillText(label, 16, y + 3.5);
    } else {
      const x = CANVAS_W / 2 + div * colW;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CANVAS_H);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(x, 1);
      ctx.lineTo(x - 5, 13);
      ctx.lineTo(x + 5, 13);
      ctx.closePath();
      ctx.fill();
      ctx.font = 'bold 10px monospace';
      ctx.fillText(label, x + 6, 24);
    }
    ctx.restore();
  };

  drawOne(cursor.aDiv, CURSOR_A_COLOR, 'A');
  drawOne(cursor.bDiv, CURSOR_B_COLOR, 'B');
}

function drawScope(canvas: HTMLCanvasElement, state: OscilloscopeState, sim: SimulationResult | null) {
  const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
  const pw = Math.round(CANVAS_W * dpr);
  const ph = Math.round(CANVAS_H * dpr);
  if (canvas.width !== pw) canvas.width = pw;
  if (canvas.height !== ph) canvas.height = ph;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

  const bg = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
  bg.addColorStop(0, '#07140d');
  bg.addColorStop(1, '#030a07');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  const colW = CANVAS_W / GRID_COLS;
  const rowH = CANVAS_H / GRID_ROWS;

  // 8 x 10 graticule
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(74, 222, 128, 0.22)';
  ctx.beginPath();
  for (let i = 1; i < GRID_COLS; i++) {
    ctx.moveTo(i * colW, 0);
    ctx.lineTo(i * colW, CANVAS_H);
  }
  for (let j = 1; j < GRID_ROWS; j++) {
    ctx.moveTo(0, j * rowH);
    ctx.lineTo(CANVAS_W, j * rowH);
  }
  ctx.stroke();

  // center crosshair
  ctx.strokeStyle = 'rgba(74, 222, 128, 0.38)';
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(CANVAS_W / 2, 0);
  ctx.lineTo(CANVAS_W / 2, CANVAS_H);
  ctx.moveTo(0, CANVAS_H / 2);
  ctx.lineTo(CANVAS_W, CANVAS_H / 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = 'rgba(74, 222, 128, 0.55)';
  ctx.strokeRect(0.5, 0.5, CANVAS_W - 1, CANVAS_H - 1);

  // top status text
  ctx.fillStyle = 'rgba(190, 242, 200, 0.72)';
  ctx.font = '11px monospace';
  ctx.fillText(
    `CH1 ${state.ch1.voltsPerDiv ? fmtVoltsPerDiv(state.ch1.voltsPerDiv) : '--'}/div   CH2 ${state.ch2.voltsPerDiv ? fmtVoltsPerDiv(state.ch2.voltsPerDiv) : '--'}/div   ${state.xyMode ? 'X-Y MODE' : `M ${fmtTimePerDiv(state.timePerDiv)}/div`}`,
    8,
    14,
  );

  if (state.running === false) {
    ctx.fillStyle = 'rgba(251, 146, 60, 0.95)';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('STOP', CANVAS_W - 46, 16);
  }

  const drawRefArrow = (y: number, color: string, label: string) => {
    if (y < 0 || y > CANVAS_H) return;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(1, y);
    ctx.lineTo(13, y - 5);
    ctx.lineTo(13, y + 5);
    ctx.closePath();
    ctx.fill();
    ctx.font = '10px monospace';
    ctx.fillText(label, 16, y + 3.5);
  };

  if (!sim) {
    ctx.fillStyle = 'rgba(148, 163, 184, 0.9)';
    ctx.font = '16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('NO SIGNAL · 等待仿真', CANVAS_W / 2, CANVAS_H / 2);
    ctx.textAlign = 'left';
    drawCursorLines(ctx, state);
    return;
  }

  if (!sim.ok) {
    ctx.fillStyle = 'rgba(248, 113, 113, 0.95)';
    ctx.font = '14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`仿真失败：${sim.error ?? '未知错误'}`, CANVAS_W / 2, CANVAS_H / 2);
    ctx.textAlign = 'left';
    drawCursorLines(ctx, state);
    return;
  }

  const time = sim.time ?? [];
  const n = Math.min(time.length, sim.ch1Wave?.length ?? 0, sim.ch2Wave?.length ?? 0);

  if (state.xyMode) {
    // X-Y: CH1 → X axis, CH2 → Y axis (draws a hysteresis loop for reactive circuits)
    ctx.strokeStyle = 'rgba(163, 230, 53, 0.95)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    let started = false;
    for (let i = 0; i < n; i++) {
      const x = CANVAS_W / 2 + (sim.ch1Wave[i] / Math.max(1e-12, state.ch1.voltsPerDiv)) * colW;
      const y = CANVAS_H / 2 - (sim.ch2Wave[i] / Math.max(1e-12, state.ch2.voltsPerDiv)) * rowH;
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(163, 230, 53, 0.9)';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('X-Y', CANVAS_W - 38, 34);
    drawCursorLines(ctx, state);
    return;
  }

  const totalT = state.timePerDiv * GRID_COLS;
  const t0 = time.length ? time[0] : 0;

  const drawChannelWave = (wave: number[], ch: OscChannelState, color: string) => {
    if (!ch.enabled) return;
    const baseY = CANVAS_H / 2 - ch.positionDiv * rowH;
    drawRefArrow(baseY, color, `CH ${color === CH1_COLOR ? '1' : '2'} 0V`);

    if (ch.coupling === 'GND') {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, baseY);
      ctx.lineTo(CANVAS_W, baseY);
      ctx.stroke();
      return;
    }

    let mean = 0;
    if (ch.coupling === 'AC' && n > 0) {
      for (let i = 0; i < n; i++) mean += wave[i];
      mean /= n;
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, CANVAS_W, CANVAS_H);
    ctx.clip();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    let started = false;
    for (let i = 0; i < n; i++) {
      const x = ((time[i] - t0) / totalT) * CANVAS_W + state.horizPosDiv * colW;
      const vv = ch.coupling === 'AC' ? wave[i] - mean : wave[i];
      const y = baseY - (vv / Math.max(1e-12, ch.voltsPerDiv)) * rowH;
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  };

  drawChannelWave(sim.ch1Wave, state.ch1, CH1_COLOR);
  drawChannelWave(sim.ch2Wave, state.ch2, CH2_COLOR);

  // Trigger level line (dashed orange) + right-edge marker
  const trigCh = state.triggerSource === 'CH1' ? state.ch1 : state.ch2;
  const yTrig = CANVAS_H / 2 - (state.triggerLevel / Math.max(1e-12, trigCh.voltsPerDiv)) * rowH;
  if (yTrig >= 0 && yTrig <= CANVAS_H) {
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.95)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([7, 4]);
    ctx.beginPath();
    ctx.moveTo(0, yTrig);
    ctx.lineTo(CANVAS_W, yTrig);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.95)';
    ctx.beginPath();
    ctx.moveTo(CANVAS_W - 1, yTrig);
    ctx.lineTo(CANVAS_W - 12, yTrig - 5);
    ctx.lineTo(CANVAS_W - 12, yTrig + 5);
    ctx.closePath();
    ctx.fill();
    ctx.font = '10px monospace';
    ctx.fillText('T', CANVAS_W - 24, yTrig - 4);
  }

  drawCursorLines(ctx, state);
}

function MeasureStrip({ measurements }: { measurements: ChannelMeasurements | null | undefined }) {
  const m = measurements;
  const items: Array<[string, string]> = [
    ['Vpp', fmtMeasVolt(m?.vpp)],
    ['Vmax', fmtMeasVolt(m?.vmax)],
    ['Vmin', fmtMeasVolt(m?.vmin)],
    ['Vavg', fmtMeasVolt(m?.vavg)],
    ['Freq', fmtMeasFreq(m?.freq)],
    ['Period', fmtMeasPeriod(m?.period)],
  ];
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 9px' }}>
      {items.map(([label, val]) => (
        <span key={label} style={{ whiteSpace: 'nowrap' }}>
          <span style={{ color: '#64748b' }}>{label} </span>
          {val}
        </span>
      ))}
    </div>
  );
}

function CouplingSegment({
  value,
  onChange,
}: {
  value: OscChannelState['coupling'];
  onChange: (v: OscChannelState['coupling']) => void;
}) {
  return (
    <span style={{ display: 'inline-flex', border: '1px solid #94a3b8', borderRadius: 2, overflow: 'hidden' }}>
      {(['DC', 'AC', 'GND'] as const).map((c) => (
        <button
          key={c}
          type="button"
          aria-pressed={value === c}
          onClick={() => onChange(c)}
          style={{
            border: 0,
            borderRight: c === 'GND' ? 0 : '1px solid #94a3b8',
            padding: '1px 3px',
            fontSize: 8,
            lineHeight: 1.2,
            background: value === c ? '#1d4ed8' : '#e5e7eb',
            color: value === c ? '#fff' : '#334155',
            cursor: 'pointer',
            fontFamily: 'inherit',
          }}
        >
          {c}
        </button>
      ))}
    </span>
  );
}

function ChannelControls({
  ch,
  color,
  name,
  onPatch,
}: {
  ch: OscChannelState;
  color: string;
  name: 'CH1' | 'CH2';
  onPatch: (patch: Partial<OscChannelState>) => void;
}) {
  return (
    <div
      style={{
        border: `1px solid ${ch.enabled ? color : '#9ca3af'}`,
        borderLeft: `4px solid ${color}`,
        borderRadius: 3,
        background: 'rgba(255,255,255,0.55)',
        padding: '3px 4px 2px',
        opacity: ch.enabled ? 1 : 0.72,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 3 }}>
        <button
          type="button"
          aria-pressed={ch.enabled}
          onClick={() => onPatch({ enabled: !ch.enabled })}
          style={{
            border: '1px solid ' + color,
            borderRadius: 3,
            background: ch.enabled ? color : '#e2e8f0',
            color: ch.enabled ? '#111827' : '#475569',
            fontSize: 11,
            fontWeight: 900,
            padding: '1px 6px',
            cursor: 'pointer',
          }}
        >
          {name}
        </button>
        <CouplingSegment value={ch.coupling} onChange={(v) => onPatch({ coupling: v })} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-around', marginTop: 1 }}>
        <Knob
          label="VOLTS/DIV"
          value={ch.voltsPerDiv}
          steps={OSC_VOLTS_DIV_STEPS}
          onChange={(v) => onPatch({ voltsPerDiv: v })}
          size="sm"
          theme="light"
          accentColor={color}
          formatValue={fmtVoltsPerDiv}
        />
        <Knob
          label="POSITION"
          value={ch.positionDiv}
          min={-4}
          max={4}
          step={0.1}
          fineStep={0.05}
          onChange={(v) => onPatch({ positionDiv: v })}
          size="sm"
          theme="light"
          accentColor={color}
          formatValue={(v) => `${v.toFixed(1)} div`}
        />
      </div>
    </div>
  );
}

function LeadJack({
  id,
  label,
  color,
  active,
  connectedTo,
  onSelectLead,
  onDisconnectLead,
}: {
  id: ProbeTargetId;
  label: string;
  color: string;
  active: boolean;
  connectedTo: string | null | undefined;
  onSelectLead: (lead: ProbeTargetId) => void;
  onDisconnectLead: (lead: ProbeTargetId) => void;
}) {
  const connected = Boolean(connectedTo);
  return (
    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, minWidth: 68 }}>
      <div style={{ position: 'relative' }}>
        <button
          type="button"
          data-lead-id={id}
          aria-label={`探头接口 ${id} ${label}`}
          title={`${label}（${id}）— 点击选择接线，右键断开${connected ? `；已接 ${connectedTo}` : ''}`}
          onClick={() => onSelectLead(id)}
          onContextMenu={(e) => {
            e.preventDefault();
            onDisconnectLead(id);
          }}
          style={{
            width: 30,
            height: 30,
            padding: 0,
            borderRadius: '50%',
            border: active ? '2px solid #2563eb' : '2px solid #111827',
            background: `radial-gradient(circle at 35% 30%, ${color} 0%, ${color} 50%, #1e293b 100%)`,
            boxShadow: active ? '0 0 0 3px rgba(37,99,235,.4), 0 1px 3px rgba(0,0,0,.5)' : '0 1px 3px rgba(0,0,0,.5)',
            cursor: 'pointer',
          }}
        >
          <span
            aria-hidden="true"
            style={{
              display: 'block',
              width: 10,
              height: 10,
              margin: '0 auto',
              borderRadius: '50%',
              background: '#0b0d10',
              boxShadow: 'inset 0 1px 2px rgba(0,0,0,.9)',
            }}
          />
        </button>
        {connected ? (
          <button
            type="button"
            aria-label={`断开 ${id}`}
            title="断开引线"
            onClick={(e) => {
              e.stopPropagation();
              onDisconnectLead(id);
            }}
            style={{
              position: 'absolute',
              top: -5,
              right: -5,
              width: 14,
              height: 14,
              padding: 0,
              borderRadius: '50%',
              border: '1px solid #7f1d1d',
              background: '#ef4444',
              color: '#fff',
              fontSize: 10,
              lineHeight: '11px',
              cursor: 'pointer',
              zIndex: 2,
            }}
          >
            ×
          </button>
        ) : null}
      </div>
      <span style={{ fontSize: 8.5, color: '#1f2937', fontWeight: 600, whiteSpace: 'nowrap' }}>{label}</span>
      {connected ? <span style={{ fontSize: 7, color: '#1d4ed8' }}>● {connectedTo}</span> : null}
    </div>
  );
}

export const OscilloscopeGDS1102: React.FC<OscilloscopeProps> = ({
  state,
  simResult,
  connections,
  activeLead,
  onChange,
  onAutoset,
  onSelectLead,
  onDisconnectLead,
}) => {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const cursor = state.cursor ?? DEFAULT_CURSOR;
  const cursorMode = cursor.mode;
  const cursorRange = cursorMode === 'TIME' ? 5 : 4;
  const [dragCursor, setDragCursor] = React.useState<'A' | 'B' | null>(null);
  const dragCursorRef = React.useRef<'A' | 'B' | null>(null);
  const [hoverCursor, setHoverCursor] = React.useState<'A' | 'B' | null>(null);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) drawScope(canvas, state, simResult);
  }, [state, simResult]);

  const patchCh1 = (patch: Partial<OscChannelState>) =>
    onChange({ ch1: { ...state.ch1, ...patch } });
  const patchCh2 = (patch: Partial<OscChannelState>) =>
    onChange({ ch2: { ...state.ch2, ...patch } });

  const patchCursor = (patch: Partial<OscCursorState>) =>
    onChange({ cursor: { ...cursor, ...patch } });

  const cursorModeText =
    cursorMode === 'VOLTAGE' ? 'VOLTAGE (ΔV)' : cursorMode === 'TIME' ? 'TIME (ΔT)' : 'OFF';

  const cycleCursorMode = () => {
    const nextMode: OscCursorState['mode'] =
      cursorMode === 'OFF' ? 'VOLTAGE' : cursorMode === 'VOLTAGE' ? 'TIME' : 'OFF';
    patchCursor({ mode: nextMode });
  };

  const cursorChannel = cursor.source === 'CH2' ? state.ch2 : state.ch1;
  const cursorVA = (cursor.aDiv - cursorChannel.positionDiv) * cursorChannel.voltsPerDiv;
  const cursorVB = (cursor.bDiv - cursorChannel.positionDiv) * cursorChannel.voltsPerDiv;
  const cursorDV = cursorVB - cursorVA;
  const cursorTA = (cursor.aDiv - state.horizPosDiv) * state.timePerDiv;
  const cursorTB = (cursor.bDiv - state.horizPosDiv) * state.timePerDiv;
  const cursorDT = Math.abs(cursorTB - cursorTA);
  const cursorFreq = cursorDT > 1e-12 ? 1 / cursorDT : null;

  const getCanvasPoint = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = rect.width > 0 ? CANVAS_W / rect.width : 1;
    const scaleY = rect.height > 0 ? CANVAS_H / rect.height : 1;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const hitTestCursor = (x: number, y: number): 'A' | 'B' | null => {
    if (cursorMode === 'OFF') return null;
    if (cursorMode === 'VOLTAGE') {
      const rowH = CANVAS_H / GRID_ROWS;
      const da = Math.abs(y - (CANVAS_H / 2 - cursor.aDiv * rowH));
      const db = Math.abs(y - (CANVAS_H / 2 - cursor.bDiv * rowH));
      if (da <= CURSOR_HIT_RADIUS || db <= CURSOR_HIT_RADIUS) return da <= db ? 'A' : 'B';
      return null;
    }
    const colW = CANVAS_W / GRID_COLS;
    const da = Math.abs(x - (CANVAS_W / 2 + cursor.aDiv * colW));
    const db = Math.abs(x - (CANVAS_W / 2 + cursor.bDiv * colW));
    if (da <= CURSOR_HIT_RADIUS || db <= CURSOR_HIT_RADIUS) return da <= db ? 'A' : 'B';
    return null;
  };

  const dragCursorTo = (which: 'A' | 'B', x: number, y: number) => {
    if (cursorMode === 'VOLTAGE') {
      const rowH = CANVAS_H / GRID_ROWS;
      const v = Math.max(-4, Math.min(4, Number(((CANVAS_H / 2 - y) / rowH).toFixed(2))));
      patchCursor(which === 'A' ? { aDiv: v } : { bDiv: v });
    } else if (cursorMode === 'TIME') {
      const colW = CANVAS_W / GRID_COLS;
      const v = Math.max(-5, Math.min(5, Number(((x - CANVAS_W / 2) / colW).toFixed(2))));
      patchCursor(which === 'A' ? { aDiv: v } : { bDiv: v });
    }
  };

  const handleCursorMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (cursorMode === 'OFF') return;
    const p = getCanvasPoint(e);
    const hit = hitTestCursor(p.x, p.y);
    if (!hit) return;
    e.preventDefault();
    dragCursorRef.current = hit;
    setDragCursor(hit);
  };

  const handleCursorMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const p = getCanvasPoint(e);
    if (dragCursorRef.current) {
      dragCursorTo(dragCursorRef.current, p.x, p.y);
      return;
    }
    setHoverCursor(hitTestCursor(p.x, p.y));
  };

  const handleCursorMouseUp = () => {
    dragCursorRef.current = null;
    setDragCursor(null);
  };

  const handleCursorMouseLeave = () => {
    dragCursorRef.current = null;
    setDragCursor(null);
    setHoverCursor(null);
  };

  const cursorCss = dragCursor || hoverCursor
    ? cursorMode === 'VOLTAGE'
      ? 'ns-resize'
      : 'ew-resize'
    : 'default';

  const fkey = (active: boolean): React.CSSProperties => ({
    padding: '3px 2px',
    fontSize: 9.5,
    fontWeight: 800,
    letterSpacing: 0.3,
    border: '1px solid #6b7280',
    borderRadius: 3,
    background: active ? '#1d4ed8' : 'linear-gradient(180deg, #f8fafc, #cbd5e1)',
    color: active ? '#fff' : '#1f2937',
    cursor: 'pointer',
    boxShadow: '0 1px 1px rgba(0,0,0,.25)',
    fontFamily: 'inherit',
  });

  return (
    <div
      data-testid="oscilloscope-gds1102"
      style={{
        width: '100%',
        boxSizing: 'border-box',
        borderRadius: 10,
        border: '1px solid #8d929a',
        padding: '7px 9px 9px',
        background: 'linear-gradient(180deg, #eceef0 0%, #d7dade 22%, #c6cacf 100%)',
        boxShadow: '0 10px 22px rgba(0,0,0,.38), inset 0 1px 0 #fff',
        color: '#1f2937',
        fontFamily: 'ui-sans-serif, system-ui, sans-serif',
        userSelect: 'none',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          borderBottom: '1px solid #9ca3af',
          marginBottom: 5,
          paddingBottom: 3,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{ fontSize: 18, fontWeight: 900, letterSpacing: 1.5, color: '#111827' }}>
            GW INSTEK
          </span>
          <span style={{ fontSize: 8, letterSpacing: 1.2, color: '#4b5563' }}>
            DIGITAL STORAGE OSCILLOSCOPE
          </span>
        </div>
        <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: 0.5 }}>GDS-1102A-U</div>
      </div>

      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        {/* ---------------- screen + measurements ---------------- */}
        <div style={{ flex: '1 1 360px', minWidth: 300 }}>
          <div
            style={{
              border: '7px solid #12161b',
              borderRadius: 6,
              background: '#0b110e',
              boxShadow: 'inset 0 0 20px rgba(0,0,0,.8)',
              padding: 0,
              overflow: 'hidden',
              position: 'relative',
            }}
          >
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              aria-label="示波器波形屏幕"
              onMouseDown={handleCursorMouseDown}
              onMouseMove={handleCursorMouseMove}
              onMouseUp={handleCursorMouseUp}
              onMouseLeave={handleCursorMouseLeave}
              style={{ display: 'block', width: '100%', height: 'auto', background: '#05100b', cursor: cursorCss }}
            />
            {cursorMode !== 'OFF' ? (
              <div
                data-testid="cursor-readout"
                style={{
                  position: 'absolute',
                  top: 26,
                  right: 12,
                  zIndex: 2,
                  padding: '3px 6px 4px',
                  border: '1px solid rgba(134, 239, 172, 0.55)',
                  borderRadius: 3,
                  background: 'rgba(2, 12, 8, 0.86)',
                  color: '#bbf7d0',
                  fontFamily: "'Consolas', 'Courier New', monospace",
                  fontSize: 9.5,
                  lineHeight: 1.5,
                  textAlign: 'left',
                  whiteSpace: 'nowrap',
                  pointerEvents: 'none',
                }}
              >
                <div style={{ color: '#86efac', fontWeight: 700 }}>
                  CURSOR {cursorModeText} · {cursor.source}
                </div>
                {cursorMode === 'VOLTAGE' ? (
                  <>
                    <div style={{ color: CURSOR_A_COLOR }}>VA {fmtCursorVoltage(cursorVA)}</div>
                    <div style={{ color: CURSOR_B_COLOR }}>VB {fmtCursorVoltage(cursorVB)}</div>
                    <div>ΔV {fmtCursorVoltage(cursorDV)}</div>
                  </>
                ) : (
                  <>
                    <div style={{ color: CURSOR_A_COLOR }}>TA {fmtCursorTime(cursorTA)}</div>
                    <div style={{ color: CURSOR_B_COLOR }}>TB {fmtCursorTime(cursorTB)}</div>
                    <div>ΔT {fmtCursorTime(cursorDT)}</div>
                    <div>1/ΔT {cursorFreq != null ? fmtMeasFreq(cursorFreq) : '--'}</div>
                  </>
                )}
              </div>
            ) : null}
            {state.measureEnabled ? (
              <div
                style={{
                  borderTop: '1px solid #1f4d3a',
                  background: '#08130d',
                  color: '#86efac',
                  fontSize: 9,
                  lineHeight: 1.45,
                  padding: '2px 6px 3px',
                  fontFamily: "'Consolas', 'Courier New', monospace",
                }}
              >
                <div>
                  <b style={{ color: CH1_COLOR }}>CH1</b>{' '}
                  <MeasureStrip measurements={simResult?.ch1Meas} />
                </div>
                <div>
                  <b style={{ color: CH2_COLOR }}>CH2</b>{' '}
                  <MeasureStrip measurements={simResult?.ch2Meas} />
                </div>
              </div>
            ) : null}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 7.5, color: '#6b7280', padding: '2px 3px 0' }}>
            <span>8×10 GRATICULE · 1.25 µs/div DISPLAY</span>
            <span>CH1 ━ {CH1_COLOR} · CH2 ━ {CH2_COLOR}</span>
          </div>
        </div>

        {/* ---------------- right control column ---------------- */}
        <div style={{ flex: '1 1 250px', minWidth: 235, display: 'flex', flexDirection: 'column', gap: 5 }}>
          {/* function keys */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 3 }}>
            <button type="button" onClick={onAutoset} style={fkey(false)}>
              AUTOSET
            </button>
            <button
              type="button"
              onClick={() => onChange({ running: !state.running })}
              aria-pressed={state.running}
              style={fkey(state.running)}
            >
              RUN/STOP
            </button>
            <button
              type="button"
              onClick={() => onChange({ measureEnabled: !state.measureEnabled })}
              aria-pressed={state.measureEnabled}
              style={fkey(state.measureEnabled)}
            >
              MEASURE
            </button>
            <button
              type="button"
              onClick={() => onChange({ xyMode: !state.xyMode })}
              aria-pressed={state.xyMode}
              style={fkey(state.xyMode)}
            >
              X-Y
            </button>
          </div>

          {/* CURSOR function key, source selector and knobs */}
          <div style={{ display: 'flex', gap: 3, alignItems: 'stretch' }}>
            <button
              type="button"
              data-cursor-mode={cursorMode}
              onClick={cycleCursorMode}
              aria-pressed={cursorMode !== 'OFF'}
              title="游标测量：OFF → VOLTAGE (ΔV) → TIME (ΔT) → OFF"
              style={{ ...fkey(cursorMode !== 'OFF'), flex: 1 }}
            >
              CURSOR
            </button>
            {cursorMode !== 'OFF' ? (
              <span style={{ display: 'inline-flex', border: '1px solid #6b7280', borderRadius: 2, overflow: 'hidden' }}>
                {(['CH1', 'CH2'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={cursor.source === s}
                    onClick={() => patchCursor({ source: s })}
                    style={{
                      border: 0,
                      borderLeft: s === 'CH1' ? 0 : '1px solid #6b7280',
                      padding: '0 6px',
                      fontSize: 8.5,
                      background: cursor.source === s ? '#1d4ed8' : '#e5e7eb',
                      color: cursor.source === s ? '#fff' : '#334155',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                    }}
                  >
                    {s}
                  </button>
                ))}
              </span>
            ) : null}
          </div>
          {cursorMode !== 'OFF' ? (
            <div
              style={{
                border: '1px solid #9ca3af',
                borderRadius: 4,
                padding: '2px 4px 4px',
                background: 'rgba(255,255,255,.4)',
              }}
            >
              <div style={{ fontSize: 8, fontWeight: 800, letterSpacing: 1.2, color: '#374151', marginBottom: 2 }}>
                CURSOR · {cursorModeText}
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-around', gap: 2 }}>
                <Knob
                  label="CURSOR A"
                  value={cursor.aDiv}
                  min={-cursorRange}
                  max={cursorRange}
                  step={0.1}
                  fineStep={0.02}
                  onChange={(v) => patchCursor({ aDiv: v })}
                  size="sm"
                  theme="light"
                  accentColor={CURSOR_A_COLOR}
                  formatValue={(v) => `${v.toFixed(2)} div`}
                />
                <Knob
                  label="CURSOR B"
                  value={cursor.bDiv}
                  min={-cursorRange}
                  max={cursorRange}
                  step={0.1}
                  fineStep={0.02}
                  onChange={(v) => patchCursor({ bDiv: v })}
                  size="sm"
                  theme="light"
                  accentColor={CURSOR_B_COLOR}
                  formatValue={(v) => `${v.toFixed(2)} div`}
                />
              </div>
            </div>
          ) : null}

          {/* VERTICAL */}
          <div
            style={{
              border: '1px solid #9ca3af',
              borderRadius: 4,
              padding: '2px 4px 4px',
              background: 'rgba(255,255,255,.4)',
            }}
          >
            <div style={{ fontSize: 8, fontWeight: 800, letterSpacing: 1.2, color: '#374151', marginBottom: 2 }}>
              VERTICAL
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
              <ChannelControls ch={state.ch1} color={CH1_COLOR} name="CH1" onPatch={patchCh1} />
              <ChannelControls ch={state.ch2} color={CH2_COLOR} name="CH2" onPatch={patchCh2} />
            </div>
          </div>

          {/* HORIZONTAL + TRIGGER */}
          <div
            style={{
              border: '1px solid #9ca3af',
              borderRadius: 4,
              padding: '2px 4px 4px',
              background: 'rgba(255,255,255,.4)',
            }}
          >
            <div style={{ fontSize: 8, fontWeight: 800, letterSpacing: 1.2, color: '#374151', marginBottom: 2 }}>
              HORIZONTAL · TRIGGER
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
              <Knob
                label="TIME/DIV"
                value={state.timePerDiv}
                steps={OSC_TIME_DIV_STEPS}
                onChange={(v) => onChange({ timePerDiv: v })}
                size="sm"
                theme="light"
                accentColor="#0ea5e9"
                formatValue={fmtTimePerDiv}
              />
              <Knob
                label="HORIZ POS"
                value={state.horizPosDiv}
                min={-5}
                max={5}
                step={0.1}
                fineStep={0.05}
                onChange={(v) => onChange({ horizPosDiv: v })}
                size="sm"
                theme="light"
                accentColor="#0ea5e9"
                formatValue={(v) => `${v.toFixed(1)} div`}
              />
              <Knob
                label="LEVEL"
                value={state.triggerLevel}
                min={-5}
                max={5}
                step={0.1}
                fineStep={0.01}
                onChange={(v) => onChange({ triggerLevel: v })}
                size="sm"
                theme="light"
                accentColor="#f97316"
                formatValue={(v) => `${v.toFixed(2)} V`}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 8, fontWeight: 700, color: '#374151' }}>TRIGGER 源</span>
              <span style={{ display: 'inline-flex', border: '1px solid #6b7280', borderRadius: 2, overflow: 'hidden' }}>
                {(['CH1', 'CH2'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={state.triggerSource === s}
                    onClick={() => onChange({ triggerSource: s })}
                    style={{
                      border: 0,
                      padding: '1px 5px',
                      fontSize: 8,
                      background: state.triggerSource === s ? '#1d4ed8' : '#e5e7eb',
                      color: state.triggerSource === s ? '#fff' : '#334155',
                      cursor: 'pointer',
                    }}
                  >
                    {s}
                  </button>
                ))}
              </span>
              <span style={{ fontSize: 8, fontWeight: 700, color: '#374151' }}>边沿</span>
              <span style={{ display: 'inline-flex', border: '1px solid #6b7280', borderRadius: 2, overflow: 'hidden' }}>
                <button
                  type="button"
                  aria-pressed={state.triggerSlope === 'RISING'}
                  title="上升沿"
                  onClick={() => onChange({ triggerSlope: 'RISING' })}
                  style={{
                    border: 0,
                    padding: '0 6px',
                    fontSize: 12,
                    lineHeight: '15px',
                    background: state.triggerSlope === 'RISING' ? '#1d4ed8' : '#e5e7eb',
                    color: state.triggerSlope === 'RISING' ? '#fff' : '#334155',
                    cursor: 'pointer',
                  }}
                >
                  ↑
                </button>
                <button
                  type="button"
                  aria-pressed={state.triggerSlope === 'FALLING'}
                  title="下降沿"
                  onClick={() => onChange({ triggerSlope: 'FALLING' })}
                  style={{
                    border: 0,
                    borderLeft: '1px solid #6b7280',
                    padding: '0 6px',
                    fontSize: 12,
                    lineHeight: '15px',
                    background: state.triggerSlope === 'FALLING' ? '#1d4ed8' : '#e5e7eb',
                    color: state.triggerSlope === 'FALLING' ? '#fff' : '#334155',
                    cursor: 'pointer',
                  }}
                >
                  ↓
                </button>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ---------------- bottom probe connectors ---------------- */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-around',
          alignItems: 'flex-start',
          gap: 2,
          marginTop: 6,
          paddingTop: 5,
          borderTop: '1px solid #9ca3af',
        }}
      >
        <LeadJack
          id="osc_ch1_tip"
          label="CH1 TIP"
          color="#eab308"
          active={activeLead === 'osc_ch1_tip'}
          connectedTo={connections['osc_ch1_tip']}
          onSelectLead={onSelectLead}
          onDisconnectLead={onDisconnectLead}
        />
        <LeadJack
          id="osc_ch1_gnd"
          label="CH1 GND"
          color="#6b7280"
          active={activeLead === 'osc_ch1_gnd'}
          connectedTo={connections['osc_ch1_gnd']}
          onSelectLead={onSelectLead}
          onDisconnectLead={onDisconnectLead}
        />
        <LeadJack
          id="osc_ch2_tip"
          label="CH2 TIP"
          color="#14b8a6"
          active={activeLead === 'osc_ch2_tip'}
          connectedTo={connections['osc_ch2_tip']}
          onSelectLead={onSelectLead}
          onDisconnectLead={onDisconnectLead}
        />
        <LeadJack
          id="osc_ch2_gnd"
          label="CH2 GND"
          color="#6b7280"
          active={activeLead === 'osc_ch2_gnd'}
          connectedTo={connections['osc_ch2_gnd']}
          onSelectLead={onSelectLead}
          onDisconnectLead={onDisconnectLead}
        />
      </div>
    </div>
  );
};

export default OscilloscopeGDS1102;
