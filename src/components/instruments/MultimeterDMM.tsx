import * as React from 'react';
import type { InstrumentConnections, MultimeterState, ProbeTargetId } from '../../types/lab';
import { Knob } from '../common/Knob';

export interface MultimeterProps {
  state: MultimeterState;
  connections: InstrumentConnections;
  activeLead: ProbeTargetId | null;
  onChangeMode: (mode: MultimeterState['mode']) => void;
  onSelectLead: (lead: ProbeTargetId) => void;
  onDisconnectLead: (lead: ProbeTargetId) => void;
}

const MODE_ORDER: MultimeterState['mode'][] = ['OFF', 'DCV', 'OHM'];
const MODE_LABEL: Record<MultimeterState['mode'], string> = {
  OFF: 'OFF',
  DCV: 'DCV',
  OHM: 'Ω',
};

function ProbeJack({
  id,
  label,
  sub,
  color,
  active,
  connectedTo,
  onSelectLead,
  onDisconnectLead,
}: {
  id: ProbeTargetId;
  label: string;
  sub: string;
  color: string;
  active: boolean;
  connectedTo: string | null | undefined;
  onSelectLead: (lead: ProbeTargetId) => void;
  onDisconnectLead: (lead: ProbeTargetId) => void;
}) {
  const connected = Boolean(connectedTo);
  return (
    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, minWidth: 76 }}>
      <div style={{ position: 'relative' }}>
        <button
          type="button"
          data-lead-id={id}
          aria-label={`表笔接口 ${id} ${label}`}
          title={`${label}（${id}）— 点击选择表笔，右键断开${connected ? `；已接 ${connectedTo}` : ''}`}
          onClick={() => onSelectLead(id)}
          onContextMenu={(e) => {
            e.preventDefault();
            onDisconnectLead(id);
          }}
          style={{
            width: 34,
            height: 34,
            padding: 0,
            borderRadius: '50%',
            border: active ? '2px solid #38bdf8' : '2px solid #111827',
            background: `radial-gradient(circle at 35% 30%, ${color} 0%, ${color} 58%, #111827 100%)`,
            boxShadow: active ? '0 0 0 3px rgba(56,189,248,.55)' : '0 2px 4px rgba(0,0,0,.5)',
            cursor: 'pointer',
          }}
        >
          <span
            aria-hidden="true"
            style={{
              display: 'block',
              width: 12,
              height: 12,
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
            title="断开表笔"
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
      <span style={{ fontSize: 10, fontWeight: 700, color: '#e5e7eb', whiteSpace: 'nowrap' }}>{label}</span>
      <span style={{ fontSize: 8, color: '#9ca3af' }}>{sub}</span>
      {connected ? <span style={{ fontSize: 7, color: '#38bdf8' }}>● {connectedTo}</span> : null}
    </div>
  );
}

export const MultimeterDMM: React.FC<MultimeterProps> = ({
  state,
  connections,
  activeLead,
  onChangeMode,
  onSelectLead,
  onDisconnectLead,
}) => {
  const modeIndex = Math.max(0, MODE_ORDER.indexOf(state.mode));
  const warning = Boolean(state.warning);

  return (
    <div
      data-testid="multimeter-dmm"
      style={{
        width: '100%',
        boxSizing: 'border-box',
        padding: 8,
        borderRadius: 16,
        background: 'linear-gradient(145deg, #fde047 0%, #eab308 45%, #ca8a04 100%)',
        boxShadow: '0 10px 20px rgba(0,0,0,.4), inset 0 2px 0 rgba(255,255,255,.35)',
        fontFamily: 'ui-sans-serif, system-ui, sans-serif',
        userSelect: 'none',
      }}
    >
      <div
        style={{
          borderRadius: 10,
          border: '1px solid #1f2937',
          background: 'linear-gradient(155deg, #2b2d31 0%, #141519 52%, #23252b 100%)',
          padding: '7px 10px 8px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 }}>
          <span style={{ fontSize: 15, fontWeight: 900, letterSpacing: 1.4, color: '#f8fafc' }}>
            DIGITAL MULTIMETER
          </span>
          <span style={{ fontSize: 8, letterSpacing: 1, color: '#9ca3af' }}>4½ DIGIT · TRUE RMS</span>
        </div>

        {/* LCD 4½ 位大屏 */}
        <div
          style={{
            border: warning ? '2px solid #ef4444' : '2px solid #0b0b0b',
            borderRadius: 4,
            background: warning ? '#3a1010' : '#b8c4a8',
            padding: '5px 9px 4px',
            boxShadow: warning
              ? '0 0 14px rgba(239,68,68,.55), inset 0 0 10px rgba(0,0,0,.55)'
              : 'inset 0 0 8px rgba(0,0,0,.28)',
            minHeight: 70,
            boxSizing: 'border-box',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: 1, color: warning ? '#fca5a5' : '#374151' }}>
              {state.mode === 'OFF' ? '— — —' : state.mode === 'DCV' ? 'DCV' : 'Ω'}
            </span>
            <span style={{ fontSize: 8, color: warning ? '#fca5a5' : '#4b5563' }}>AUTO RANGE</span>
          </div>
          <div
            role="status"
            aria-live="polite"
            style={{
              textAlign: 'right',
              fontFamily: "'Consolas', 'Courier New', monospace",
              fontSize: 38,
              fontWeight: 700,
              lineHeight: 1.05,
              letterSpacing: 1,
              color: warning ? '#ef4444' : '#10220f',
              textShadow: warning ? '0 0 10px rgba(239,68,68,.9)' : 'none',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {state.displayText}
          </div>
          {state.warning ? (
            <div style={{ fontSize: 10, fontWeight: 800, color: '#ff6b6b', lineHeight: 1.2, marginTop: 2 }}>
              ⚠ {state.warning}
            </div>
          ) : (
            <div style={{ fontSize: 8, color: '#4b5563', marginTop: 2 }}>DC VOLTS · RESISTANCE</div>
          )}
        </div>

        {/* 3 档选择旋钮 + 可点击档位标签 */}
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 14, marginTop: 5 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3, alignItems: 'center' }}>
            {MODE_ORDER.map((m) => (
              <button
                key={m}
                type="button"
                data-mode={m}
                aria-pressed={state.mode === m}
                onClick={() => onChangeMode(m)}
                style={{
                  minWidth: 54,
                  padding: '3px 7px',
                  borderRadius: 3,
                  border: state.mode === m ? '1px solid #fde047' : '1px solid #4b5563',
                  background: state.mode === m ? '#854d0e' : '#1f2937',
                  color: state.mode === m ? '#fef08a' : '#9ca3af',
                  fontSize: 12,
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                {MODE_LABEL[m]}
              </button>
            ))}
          </div>

          <Knob
            label="量程选择"
            value={modeIndex}
            min={0}
            max={2}
            step={1}
            steps={[0, 1, 2]}
            onChange={(v) => {
              const next = MODE_ORDER[Math.round(v)];
              if (next && next !== state.mode) onChangeMode(next);
            }}
            size="lg"
            accentColor="#facc15"
            formatValue={(v) => MODE_LABEL[MODE_ORDER[Math.round(v)] ?? 'OFF']}
          />

          <div style={{ width: 72, fontSize: 8, lineHeight: 1.5, color: '#9ca3af' }}>
            <div style={{ color: '#fde047', fontWeight: 700 }}>量程选择</div>
            <div>左键逆时针</div>
            <div>右键顺时针</div>
            <div>点击档位直达</div>
          </div>
        </div>

        {/* 红黑表笔接口 */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-around',
            alignItems: 'flex-start',
            marginTop: 5,
            paddingTop: 5,
            borderTop: '1px solid #4b5563',
          }}
        >
          <ProbeJack
            id="dmm_red"
            label="红表笔"
            sub="VΩ / mA"
            color="#dc2626"
            active={activeLead === 'dmm_red'}
            connectedTo={connections['dmm_red']}
            onSelectLead={onSelectLead}
            onDisconnectLead={onDisconnectLead}
          />
          <ProbeJack
            id="dmm_black"
            label="黑表笔"
            sub="COM"
            color="#4b5563"
            active={activeLead === 'dmm_black'}
            connectedTo={connections['dmm_black']}
            onSelectLead={onSelectLead}
            onDisconnectLead={onDisconnectLead}
          />
        </div>
      </div>
    </div>
  );
};

export default MultimeterDMM;
