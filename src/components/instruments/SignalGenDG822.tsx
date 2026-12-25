import * as React from 'react';
import type { InstrumentConnections, ProbeTargetId, SignalGenState } from '../../types/lab';
import { Knob } from '../common/Knob';

export interface SignalGenProps {
  state: SignalGenState;
  connections: InstrumentConnections;
  activeLead: ProbeTargetId | null;
  onChange: (patch: Partial<SignalGenState>) => void;
  onSelectLead: (lead: ProbeTargetId) => void;
  onDisconnectLead: (lead: ProbeTargetId) => void;
}

type Field = 'freq' | 'ampl' | 'offset';

function fmtFreq(v: number): string {
  if (v >= 1e6) return `${(v / 1e6).toFixed(3)} MHz`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(3)} kHz`;
  return `${v.toFixed(0)} Hz`;
}

function fmtAmpl(v: number): string {
  return `${v.toFixed(3)} Vpp`;
}

function fmtOffset(v: number): string {
  return `${v >= 0 ? '+' : ''}${v.toFixed(3)} V`;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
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
    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, minWidth: 70 }}>
      <div style={{ position: 'relative' }}>
        <button
          type="button"
          data-lead-id={id}
          aria-label={`BNC 输出端 ${id} ${label}`}
          title={`${label}（${id}）— 点击选择接线，右键断开${connected ? `；已接 ${connectedTo}` : ''}`}
          onClick={() => onSelectLead(id)}
          onContextMenu={(e) => {
            e.preventDefault();
            onDisconnectLead(id);
          }}
          style={{
            width: 32,
            height: 32,
            padding: 0,
            borderRadius: '50%',
            border: active ? '2px solid #38bdf8' : '2px solid #0b0d10',
            background: `radial-gradient(circle at 35% 30%, ${color} 0%, ${color} 55%, #11141a 100%)`,
            boxShadow: active ? '0 0 0 3px rgba(56,189,248,.5)' : '0 2px 4px rgba(0,0,0,.5)',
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
              boxShadow: 'inset 0 1px 2px rgba(0,0,0,.95)',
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
      <span style={{ fontSize: 9, color: '#cbd5e1', whiteSpace: 'nowrap' }}>{label}</span>
      {connected ? <span style={{ fontSize: 7, color: '#38bdf8' }}>● {connectedTo}</span> : null}
    </div>
  );
}

export const SignalGenDG822: React.FC<SignalGenProps> = ({
  state,
  connections,
  activeLead,
  onChange,
  onSelectLead,
  onDisconnectLead,
}) => {
  const [field, setField] = React.useState<Field>('freq');
  const [entry, setEntry] = React.useState('');
  const [notice, setNotice] = React.useState('');

  const fieldValue = field === 'freq' ? state.frequency : field === 'ampl' ? state.amplitudeVpp : state.offset;
  const fieldDisplay =
    field === 'freq' ? fmtFreq(state.frequency) : field === 'ampl' ? fmtAmpl(state.amplitudeVpp) : fmtOffset(state.offset);

  const selectField = (next: Field) => {
    setField(next);
    setEntry('');
    setNotice('');
  };

  const pressKey = (k: string) => {
    if (k === '⌫') {
      setEntry((prev) => prev.slice(0, -1));
      return;
    }
    if (k === '-') {
      setEntry((prev) => (prev.startsWith('-') ? prev.slice(1) : '-' + prev));
      return;
    }
    if (k === '.') {
      setEntry((prev) => {
        if (prev.includes('.')) return prev;
        if (prev === '' || prev === '-') return prev + '0.';
        return prev + '.';
      });
      return;
    }
    setEntry((prev) => (prev === '0' ? k : prev + k));
  };

  const commitUnit = (factor: number) => {
    if (entry === '' || entry === '-' || entry === '.' || entry === '-.') return;
    const num = Number(entry);
    if (!Number.isFinite(num)) return;
    if (field === 'freq') {
      const next = clamp(num * factor, 1, 5e6);
      onChange({ frequency: next });
      setNotice(`Freq = ${fmtFreq(next)}`);
    } else if (field === 'ampl') {
      const next = clamp(num * factor, 0.001, 10);
      onChange({ amplitudeVpp: Number(next.toPrecision(6)) });
      setNotice(`Ampl = ${fmtAmpl(next)}`);
    } else {
      const next = clamp(num * factor, -5, 5);
      onChange({ offset: Number(next.toPrecision(6)) });
      setNotice(`Offset = ${fmtOffset(next)}`);
    }
    setEntry('');
  };

  let unitButtons: Array<{ label: string; factor: number }>;
  if (field === 'freq') {
    unitButtons = [
      { label: 'Hz', factor: 1 },
      { label: 'kHz', factor: 1e3 },
      { label: 'MHz', factor: 1e6 },
    ];
  } else if (field === 'ampl') {
    unitButtons = [
      { label: 'mVpp', factor: 1e-3 },
      { label: 'Vpp', factor: 1 },
    ];
  } else {
    unitButtons = [
      { label: 'mV', factor: 1e-3 },
      { label: 'V', factor: 1 },
    ];
  }

  const knobStep =
    field === 'freq'
      ? state.frequency >= 1e6
        ? 1e5
        : state.frequency >= 1e5
          ? 1e4
          : state.frequency >= 1e4
            ? 1e3
            : state.frequency >= 1e3
              ? 100
              : 1
      : field === 'ampl'
        ? 0.1
        : 0.1;
  const knobFineStep = field === 'freq' ? Math.max(1, knobStep / 10) : 0.01;

  const handleKnob = (v: number) => {
    if (field === 'freq') onChange({ frequency: clamp(v, 1, 5e6) });
    else if (field === 'ampl') onChange({ amplitudeVpp: clamp(v, 0.001, 10) });
    else onChange({ offset: clamp(v, -5, 5) });
  };

  const numKeyStyle: React.CSSProperties = {
    padding: '5px 0',
    borderRadius: 3,
    border: '1px solid #4b5563',
    background: 'linear-gradient(180deg, #3f4650, #242a31)',
    color: '#e5e7eb',
    fontSize: 14,
    fontWeight: 700,
    cursor: 'pointer',
    fontFamily: "'Consolas', monospace",
  };

  const paramBoxStyle = (active: boolean): React.CSSProperties => ({
    textAlign: 'left',
    padding: '4px 6px',
    borderRadius: 3,
    border: active ? '1px solid #22d3ee' : '1px solid #1e293b',
    background: active ? 'rgba(34,211,238,.10)' : 'rgba(15,23,42,.55)',
    color: '#e2e8f0',
    cursor: 'pointer',
    boxShadow: active ? '0 0 8px rgba(34,211,238,.2)' : 'none',
  });

  const labelStyle: React.CSSProperties = { fontSize: 8, letterSpacing: 1, color: '#7dd3fc' };
  const valueStyle: React.CSSProperties = {
    fontSize: 20,
    fontWeight: 800,
    lineHeight: 1.05,
    color: '#22d3ee',
    fontFamily: "'Consolas', monospace",
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  };

  return (
    <div
      data-testid="signalgen-dg822"
      style={{
        width: '100%',
        boxSizing: 'border-box',
        borderRadius: 10,
        border: '1px solid #6b7280',
        padding: '8px 10px 9px',
        background: 'linear-gradient(145deg, #2c3138 0%, #12151a 55%, #242930 100%)',
        boxShadow: '0 10px 22px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.16)',
        color: '#e5e7eb',
        fontFamily: 'ui-sans-serif, system-ui, sans-serif',
        userSelect: 'none',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          borderBottom: '1px solid #4b5563',
          paddingBottom: 3,
          marginBottom: 5,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{ fontSize: 20, fontWeight: 900, letterSpacing: 2.5, color: '#f8fafc' }}>RIGOL</span>
          <span style={{ fontSize: 8, letterSpacing: 1.5, color: '#94a3b8' }}>FUNCTION / ARBITRARY WAVEFORM GENERATOR</span>
        </div>
        <span style={{ fontSize: 15, fontWeight: 800, color: '#e2e8f0', letterSpacing: 1 }}>DG822</span>
      </div>

      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        {/* -------- left parameter screen -------- */}
        <div style={{ flex: '1 1 330px', minWidth: 280 }}>
          <div
            style={{
              border: '1px solid #334155',
              borderRadius: 4,
              background: 'linear-gradient(180deg, #071018, #0a1620)',
              padding: 6,
              boxShadow: 'inset 0 0 16px rgba(0,0,0,.65)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <span style={{ fontSize: 8, color: '#64748b', letterSpacing: 1.4 }}>
                CH1 PARAMETER DISPLAY
              </span>
              <span
                style={{
                  fontSize: 8,
                  color: state.ch1Enabled ? '#4ade80' : '#64748b',
                  fontWeight: 700,
                }}
              >
                {state.ch1Enabled ? '● CH1 OUTPUT ON' : '○ CH1 OUTPUT OFF'}
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1.25fr 1fr', gap: 4 }}>
              <button type="button" onClick={() => selectField('freq')} style={paramBoxStyle(field === 'freq')}>
                <div style={labelStyle}>Freq</div>
                <div style={valueStyle}>{field === 'freq' && entry ? entry : fmtFreq(state.frequency)}</div>
              </button>
              <div style={{ ...paramBoxStyle(false), cursor: 'default' }}>
                <div style={labelStyle}>Waveform</div>
                <div style={{ ...valueStyle, fontSize: 20 }}>
                  {state.waveform === 'SINE' ? 'Sine' : 'Square'}
                </div>
              </div>
              <button type="button" onClick={() => selectField('ampl')} style={paramBoxStyle(field === 'ampl')}>
                <div style={labelStyle}>Ampl</div>
                <div style={valueStyle}>{field === 'ampl' && entry ? entry : fmtAmpl(state.amplitudeVpp)}</div>
              </button>
              <div style={{ ...paramBoxStyle(false), cursor: 'default' }}>
                <div style={labelStyle}>Load</div>
                <div style={{ ...valueStyle, fontSize: 20 }}>
                  {state.loadMode === 'HIGHZ' ? 'HighZ' : '50Ω'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => selectField('offset')}
                style={{ ...paramBoxStyle(field === 'offset'), gridColumn: '1 / span 2' }}
              >
                <div style={labelStyle}>Offset</div>
                <div style={valueStyle}>{field === 'offset' && entry ? entry : fmtOffset(state.offset)}</div>
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 5, marginTop: 5, flexWrap: 'wrap' }}>
            <button
              type="button"
              aria-pressed={state.waveform === 'SINE'}
              onClick={() => onChange({ waveform: 'SINE' })}
              style={{
                padding: '4px 10px',
                fontSize: 11,
                fontWeight: 700,
                borderRadius: 3,
                border: '1px solid #475569',
                background: state.waveform === 'SINE' ? '#0e7490' : '#1f2937',
                color: state.waveform === 'SINE' ? '#ecfeff' : '#94a3b8',
                cursor: 'pointer',
              }}
            >
              Sine
            </button>
            <button
              type="button"
              aria-pressed={state.waveform === 'SQUARE'}
              onClick={() => onChange({ waveform: 'SQUARE' })}
              style={{
                padding: '4px 10px',
                fontSize: 11,
                fontWeight: 700,
                borderRadius: 3,
                border: '1px solid #475569',
                background: state.waveform === 'SQUARE' ? '#0e7490' : '#1f2937',
                color: state.waveform === 'SQUARE' ? '#ecfeff' : '#94a3b8',
                cursor: 'pointer',
              }}
            >
              Square
            </button>

            <span style={{ width: 8 }} />

            <button
              type="button"
              aria-pressed={state.loadMode === 'HIGHZ'}
              onClick={() => onChange({ loadMode: 'HIGHZ' })}
              style={{
                padding: '4px 8px',
                fontSize: 11,
                fontWeight: 700,
                borderRadius: 3,
                border: '1px solid #475569',
                background: state.loadMode === 'HIGHZ' ? '#334155' : '#111827',
                color: state.loadMode === 'HIGHZ' ? '#f8fafc' : '#64748b',
                cursor: 'pointer',
              }}
            >
              HighZ
            </button>
            <button
              type="button"
              aria-pressed={state.loadMode === '50OHM'}
              onClick={() => onChange({ loadMode: '50OHM' })}
              style={{
                padding: '4px 8px',
                fontSize: 11,
                fontWeight: 700,
                borderRadius: 3,
                border: '1px solid #475569',
                background: state.loadMode === '50OHM' ? '#334155' : '#111827',
                color: state.loadMode === '50OHM' ? '#f8fafc' : '#64748b',
                cursor: 'pointer',
              }}
            >
              50Ω
            </button>
          </div>

          <button
            type="button"
            aria-pressed={state.ch1Enabled}
            onClick={() => onChange({ ch1Enabled: !state.ch1Enabled })}
            style={{
              marginTop: 5,
              width: '100%',
              padding: '6px 0',
              borderRadius: 4,
              border: state.ch1Enabled ? '1px solid #22c55e' : '1px solid #374151',
              background: state.ch1Enabled
                ? 'linear-gradient(180deg, #16a34a, #15803d)'
                : 'linear-gradient(180deg, #27303a, #171c22)',
              color: state.ch1Enabled ? '#f0fdf4' : '#64748b',
              fontSize: 12,
              fontWeight: 800,
              letterSpacing: 0.6,
              cursor: 'pointer',
              boxShadow: state.ch1Enabled ? '0 0 10px rgba(34,197,94,.5)' : 'none',
            }}
          >
            CH1 Output
          </button>
        </div>

        {/* -------- right: knob + keypad -------- */}
        <div style={{ flex: '1 1 260px', minWidth: 250 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              border: '1px solid #334155',
              borderRadius: 4,
              padding: '4px 6px',
              background: 'rgba(15,23,42,.5)',
            }}
          >
            <Knob
              label="多功能旋钮"
              value={fieldValue}
              min={field === 'freq' ? 1 : field === 'ampl' ? 0.001 : -5}
              max={field === 'freq' ? 5e6 : field === 'ampl' ? 10 : 5}
              step={knobStep}
              fineStep={knobFineStep}
              onChange={handleKnob}
              size="md"
              accentColor="#22d3ee"
              formatValue={() =>
                field === 'freq' ? fmtFreq(state.frequency) : field === 'ampl' ? fmtAmpl(state.amplitudeVpp) : fmtOffset(state.offset)
              }
            />
            <div style={{ fontSize: 9, color: '#94a3b8', lineHeight: 1.5 }}>
              <div>
                当前选中：<b style={{ color: '#22d3ee' }}>{field === 'freq' ? 'Freq' : field === 'ampl' ? 'Ampl' : 'Offset'}</b>
              </div>
              <div>左键逆时针 / 右键顺时针</div>
              <div>Shift 微调</div>
            </div>
          </div>

          <div
            style={{
              marginTop: 4,
              border: '1px solid #334155',
              borderRadius: 4,
              padding: 4,
              background: 'rgba(15,23,42,.45)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 8, color: '#94a3b8' }}>
              <span>数字键盘 · 输入后按单位确认</span>
              <span style={{ color: '#22d3ee', fontFamily: 'monospace' }}>
                {entry ? `输入: ${entry}` : ''}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 3, marginTop: 3 }}>
              {['7', '8', '9', '⌫', '4', '5', '6', '.', '1', '2', '3', '-', '0'].map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-label={k === '⌫' ? '退格' : k}
                  onClick={() => pressKey(k)}
                  style={{
                    ...numKeyStyle,
                    gridColumn: k === '0' ? '1 / span 3' : undefined,
                  }}
                >
                  {k}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 3, marginTop: 3 }}>
              {unitButtons.map((u) => (
                <button
                  key={u.label}
                  type="button"
                  onClick={() => commitUnit(u.factor)}
                  style={{
                    flex: 1,
                    padding: '5px 0',
                    borderRadius: 3,
                    border: '1px solid #0891b2',
                    background: 'linear-gradient(180deg, #155e75, #0e7490)',
                    color: '#ecfeff',
                    fontSize: 11,
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  {u.label}
                </button>
              ))}
            </div>
            {notice ? (
              <div style={{ fontSize: 8, color: '#4ade80', marginTop: 2, fontFamily: 'monospace' }}>{notice}</div>
            ) : null}
          </div>
        </div>
      </div>

      {/* -------- bottom BNC -------- */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-around',
          alignItems: 'flex-start',
          marginTop: 6,
          paddingTop: 5,
          borderTop: '1px solid #4b5563',
        }}
      >
        <LeadJack
          id="awg_ch1_sig"
          label="CH1 SIGNAL"
          color="#dc2626"
          active={activeLead === 'awg_ch1_sig'}
          connectedTo={connections['awg_ch1_sig']}
          onSelectLead={onSelectLead}
          onDisconnectLead={onDisconnectLead}
        />
        <LeadJack
          id="awg_ch1_gnd"
          label="CH1 GND"
          color="#4b5563"
          active={activeLead === 'awg_ch1_gnd'}
          connectedTo={connections['awg_ch1_gnd']}
          onSelectLead={onSelectLead}
          onDisconnectLead={onDisconnectLead}
        />
      </div>
    </div>
  );
};

export default SignalGenDG822;
