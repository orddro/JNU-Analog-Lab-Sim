import * as React from 'react';
import type { InstrumentConnections, PowerSupplyState, ProbeTargetId } from '../../types/lab';
import { Knob } from '../common/Knob';

export interface PowerSupplyProps {
  state: PowerSupplyState;
  connections: InstrumentConnections;
  activeLead: ProbeTargetId | null;
  onChange: (patch: Partial<PowerSupplyState>) => void;
  onSelectLead: (lead: ProbeTargetId) => void;
  onDisconnectLead: (lead: ProbeTargetId) => void;
}

const MONO = "'Consolas', 'Courier New', monospace";

function LedDisplay({
  caption,
  text,
  lit,
}: {
  caption: string;
  text: string;
  lit: boolean;
}) {
  return (
    <div
      style={{
        flex: 1,
        minWidth: 0,
        background: '#170506',
        border: '1px solid #4b1d1d',
        borderRadius: 3,
        padding: '3px 6px 4px',
        boxShadow: 'inset 0 2px 6px rgba(0,0,0,.9)',
      }}
    >
      <div style={{ fontSize: 8, letterSpacing: 1.2, color: '#a16207', lineHeight: 1.1 }}>
        {caption}
      </div>
      <div
        style={{
          fontFamily: MONO,
          fontSize: 21,
          fontWeight: 700,
          letterSpacing: 2,
          lineHeight: '22px',
          color: lit ? '#ff3b30' : '#3b1111',
          textShadow: lit ? '0 0 8px rgba(255,60,60,.85)' : 'none',
          whiteSpace: 'pre',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {text}
      </div>
    </div>
  );
}

function StatusLamp({
  label,
  on,
  onColor = '#22c55e',
}: {
  label: string;
  on: boolean;
  onColor?: string;
}) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 3,
        fontSize: 8,
        letterSpacing: 0.5,
        color: on ? onColor : '#64748b',
      }}
    >
      <i
        aria-hidden="true"
        style={{
          display: 'inline-block',
          width: 7,
          height: 7,
          borderRadius: '50%',
          background: on ? onColor : '#1f2937',
          boxShadow: on ? `0 0 6px ${onColor}` : 'inset 0 1px 2px rgba(0,0,0,.8)',
          border: '1px solid #0b0e13',
        }}
      />
      {label}
    </span>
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
  warning,
}: {
  id: ProbeTargetId;
  label: string;
  color: string;
  active: boolean;
  connectedTo: string | null | undefined;
  onSelectLead: (lead: ProbeTargetId) => void;
  onDisconnectLead: (lead: ProbeTargetId) => void;
  warning?: string;
}) {
  const connected = Boolean(connectedTo);
  return (
    <div
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 2,
        minWidth: 62,
      }}
    >
      <div style={{ position: 'relative' }}>
        <button
          type="button"
          data-lead-id={id}
          aria-label={`接线柱 ${id} ${label}`}
          title={`${label}（${id}）— 点击选择接线，右键断开${warning ? `；${warning}` : ''}${connected ? `；已接 ${connectedTo}` : ''}`}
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
            border: active ? '2px solid #38bdf8' : '2px solid #0b0d10',
            background: `radial-gradient(circle at 35% 30%, ${color} 0%, ${color} 45%, #11141a 100%)`,
            boxShadow: active
              ? '0 0 0 3px rgba(56,189,248,.55), 0 2px 4px rgba(0,0,0,.6)'
              : '0 2px 4px rgba(0,0,0,.6), inset 0 1px 1px rgba(255,255,255,.35)',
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
              boxShadow: 'inset 0 2px 3px rgba(0,0,0,.95)',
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
              width: 15,
              height: 15,
              padding: 0,
              borderRadius: '50%',
              border: '1px solid #7f1d1d',
              background: '#ef4444',
              color: '#fff',
              fontSize: 11,
              lineHeight: '12px',
              cursor: 'pointer',
              zIndex: 2,
            }}
          >
            ×
          </button>
        ) : null}
      </div>
      <span style={{ fontSize: 9, color: '#cbd5e1', lineHeight: 1.1, whiteSpace: 'nowrap' }}>
        {label}
      </span>
      {warning ? (
        <span style={{ fontSize: 7, color: '#fbbf24', lineHeight: 1.1 }}>⚠ {warning}</span>
      ) : null}
      {connected ? (
        <span style={{ fontSize: 7, color: '#38bdf8', lineHeight: 1.1 }}>
          ● {connectedTo}
        </span>
      ) : null}
    </div>
  );
}

function ChannelBlock({
  chLabel,
  voltage,
  currentLimit,
  measuredCurrent,
  cc,
  powerOn,
  onVoltage,
  onCurrentLimit,
}: {
  chLabel: 'CH1' | 'CH2';
  voltage: number;
  currentLimit: number;
  measuredCurrent: number;
  cc: boolean;
  powerOn: boolean;
  onVoltage: (v: number) => void;
  onCurrentLimit: (v: number) => void;
}) {
  const voltText = voltage.toFixed(2).padStart(5, '0');
  const ampText = (Number.isFinite(measuredCurrent) ? measuredCurrent : 0)
    .toFixed(3)
    .padStart(6, '0');
  const lit = powerOn;

  return (
    <div
      style={{
        border: '1px solid #15181d',
        borderRadius: 6,
        background: 'linear-gradient(180deg, #2f3339 0%, #24272c 100%)',
        padding: '5px 7px 6px',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,.06)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 3,
        }}
      >
        <span style={{ fontSize: 11, fontWeight: 800, color: '#e2e8f0', letterSpacing: 1.5 }}>
          {chLabel}
        </span>
        <span style={{ display: 'inline-flex', gap: 8 }}>
          <StatusLamp label="CV" on={lit && !cc} onColor="#22c55e" />
          <StatusLamp label="CC" on={lit && cc} onColor="#ef4444" />
        </span>
      </div>

      <div style={{ display: 'flex', gap: 4 }}>
        <LedDisplay caption={`${chLabel} V`} text={voltText} lit={lit} />
        <LedDisplay caption={`${chLabel} A`} text={ampText} lit={lit} />
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 2,
          marginTop: 5,
        }}
      >
        <Knob
          label={`${chLabel} COARSE`}
          value={voltage}
          min={0}
          max={30}
          step={1}
          fineStep={0.1}
          onChange={onVoltage}
          size="md"
          accentColor="#60a5fa"
          formatValue={(v) => `${v.toFixed(2)} V`}
        />
        <Knob
          label={`${chLabel} FINE`}
          value={voltage}
          min={0}
          max={30}
          step={0.1}
          fineStep={0.01}
          onChange={onVoltage}
          size="sm"
          accentColor="#93c5fd"
          formatValue={(v) => `${v.toFixed(2)} V`}
        />
        <Knob
          label={`${chLabel} CURRENT`}
          value={currentLimit}
          min={0.05}
          max={3}
          step={0.1}
          fineStep={0.01}
          onChange={onCurrentLimit}
          size="md"
          accentColor="#f59e0b"
          formatValue={(v) => `${v.toFixed(2)} A`}
        />
      </div>
      <div style={{ fontSize: 7.5, color: '#94a3b8', textAlign: 'right', marginTop: 1 }}>
        LIMIT {currentLimit.toFixed(2)} A
      </div>
    </div>
  );
}

export const PowerSupplyTPR3003: React.FC<PowerSupplyProps> = ({
  state,
  connections,
  activeLead,
  onChange,
  onSelectLead,
  onDisconnectLead,
}) => {
  const series = state.mode === 'SERIES';

  return (
    <div
      data-testid="power-supply-tpr3003"
      style={{
        width: '100%',
        boxSizing: 'border-box',
        border: '1px solid #0c0e11',
        borderRadius: 10,
        padding: '9px 11px 10px',
        color: '#e5e7eb',
        background: 'linear-gradient(165deg, #444a52 0%, #34383f 45%, #23262b 100%)',
        boxShadow:
          '0 12px 24px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.14), inset 0 -1px 0 rgba(0,0,0,.5)',
        fontFamily: 'ui-sans-serif, system-ui, sans-serif',
        userSelect: 'none',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          borderBottom: '1px solid rgba(255,255,255,.09)',
          paddingBottom: 4,
          marginBottom: 6,
        }}
      >
        <div>
          <div
            style={{
              fontSize: 20,
              fontWeight: 900,
              letterSpacing: 2.5,
              color: '#f1f5f9',
              lineHeight: 1.05,
              textShadow: '0 1px 0 #000',
            }}
          >
            LONG WEI
          </div>
          <div style={{ fontSize: 8, letterSpacing: 1.8, color: '#9aa3ad' }}>
            DC POWER SUPPLY · 直流稳压电源
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 17, fontWeight: 800, letterSpacing: 1, color: '#f8fafc' }}>
            TPR3003-2D
          </div>
          <div style={{ fontSize: 8, color: '#9aa3ad' }}>双路可调 · 0–30V / 0–3A</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        <ChannelBlock
          chLabel="CH1"
          voltage={state.ch1Voltage}
          currentLimit={state.ch1CurrentLimit}
          measuredCurrent={state.ch1MeasuredCurrent}
          cc={state.ch1CC}
          powerOn={state.powerOn}
          onVoltage={(v) => onChange({ ch1Voltage: v })}
          onCurrentLimit={(v) => onChange({ ch1CurrentLimit: v })}
        />
        <ChannelBlock
          chLabel="CH2"
          voltage={state.ch2Voltage}
          currentLimit={state.ch2CurrentLimit}
          measuredCurrent={state.ch2MeasuredCurrent}
          cc={state.ch2CC}
          powerOn={state.powerOn}
          onVoltage={(v) => onChange({ ch2Voltage: v })}
          onCurrentLimit={(v) => onChange({ ch2CurrentLimit: v })}
        />
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          marginTop: 7,
          flexWrap: 'wrap',
        }}
      >
        <button
          type="button"
          aria-pressed={state.powerOn}
          onClick={() => onChange({ powerOn: !state.powerOn })}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            padding: '4px 9px',
            borderRadius: 4,
            border: '1px solid #0b0e13',
            background: state.powerOn
              ? 'linear-gradient(180deg, #f97316, #b45309)'
              : 'linear-gradient(180deg, #3a3f46, #25292e)',
            color: state.powerOn ? '#fff' : '#9ca3af',
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: 0.8,
            cursor: 'pointer',
            boxShadow: '0 1px 2px rgba(0,0,0,.5)',
          }}
        >
          <i
            aria-hidden="true"
            style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: state.powerOn ? '#fde047' : '#374151',
              boxShadow: state.powerOn ? '0 0 5px #fde047' : 'none',
            }}
          />
          POWER
        </button>

        <button
          type="button"
          aria-pressed={state.outputOn}
          onClick={() => onChange({ outputOn: !state.outputOn })}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            padding: '4px 9px',
            borderRadius: 4,
            border: '1px solid #0b0e13',
            background: state.outputOn
              ? 'linear-gradient(180deg, #22c55e, #15803d)'
              : 'linear-gradient(180deg, #3a3f46, #25292e)',
            color: state.outputOn ? '#fff' : '#9ca3af',
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: 0.8,
            cursor: 'pointer',
            boxShadow: '0 1px 2px rgba(0,0,0,.5)',
          }}
        >
          <i
            aria-hidden="true"
            style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: state.outputOn ? '#bbf7d0' : '#374151',
              boxShadow: state.outputOn ? '0 0 5px #86efac' : 'none',
            }}
          />
          OUTPUT
        </button>

        <div
          style={{
            display: 'inline-flex',
            borderRadius: 4,
            overflow: 'hidden',
            border: '1px solid #0b0e13',
          }}
        >
          <button
            type="button"
            aria-pressed={!series}
            onClick={() => onChange({ mode: 'INDEP' })}
            style={{
              padding: '4px 8px',
              border: 0,
              background: !series ? '#475569' : '#22262b',
              color: !series ? '#e2e8f0' : '#7c8794',
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: 0.5,
              cursor: 'pointer',
            }}
          >
            INDEP
          </button>
          <button
            type="button"
            aria-pressed={series}
            onClick={() => onChange({ mode: 'SERIES' })}
            style={{
              padding: '4px 8px',
              border: 0,
              borderLeft: '1px solid #0b0e13',
              background: series ? '#b45309' : '#22262b',
              color: series ? '#ffedd5' : '#7c8794',
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: 0.5,
              cursor: 'pointer',
            }}
          >
            SERIES
          </button>
        </div>

        <span style={{ fontSize: 8, color: '#94a3b8' }}>
          {series ? 'SERIES 串联：左黑=-V, 左红/右黑=GND, 右红=+V' : 'INDEP 独立：CH1 / CH2 互不相关'}
        </span>
      </div>

      {series ? (
        <div
          style={{
            marginTop: 4,
            padding: '3px 6px',
            border: '1px solid #b45309',
            borderRadius: 3,
            background: 'rgba(180,83,9,.15)',
            fontSize: 9,
            color: '#fcd34d',
            letterSpacing: 0.2,
          }}
        >
          SERIES 串联标注：左黑=-V, 左红/右黑=GND, 右红=+V
        </div>
      ) : null}

      <div
        style={{
          marginTop: 8,
          padding: '5px 2px 1px',
          borderTop: '1px solid rgba(255,255,255,.09)',
          display: 'flex',
          justifyContent: 'space-around',
          alignItems: 'flex-start',
          gap: 2,
        }}
      >
        <LeadJack
          id="psu_ch1_neg"
          label="CH1 −"
          color="#6b7280"
          active={activeLead === 'psu_ch1_neg'}
          connectedTo={connections['psu_ch1_neg']}
          onSelectLead={onSelectLead}
          onDisconnectLead={onDisconnectLead}
        />
        <LeadJack
          id="psu_ch1_pos"
          label="CH1 +"
          color="#dc2626"
          active={activeLead === 'psu_ch1_pos'}
          connectedTo={connections['psu_ch1_pos']}
          onSelectLead={onSelectLead}
          onDisconnectLead={onDisconnectLead}
        />
        <LeadJack
          id="psu_earth"
          label="⏚ 机壳地"
          color="#16a34a"
          active={activeLead === 'psu_earth'}
          connectedTo={connections['psu_earth']}
          onSelectLead={onSelectLead}
          onDisconnectLead={onDisconnectLead}
          warning="机壳地（PE）非电路地，勿作 GND 使用"
        />
        <LeadJack
          id="psu_ch2_neg"
          label="CH2 −"
          color="#6b7280"
          active={activeLead === 'psu_ch2_neg'}
          connectedTo={connections['psu_ch2_neg']}
          onSelectLead={onSelectLead}
          onDisconnectLead={onDisconnectLead}
        />
        <LeadJack
          id="psu_ch2_pos"
          label="CH2 +"
          color="#dc2626"
          active={activeLead === 'psu_ch2_pos'}
          connectedTo={connections['psu_ch2_pos']}
          onSelectLead={onSelectLead}
          onDisconnectLead={onDisconnectLead}
        />
      </div>
    </div>
  );
};

export default PowerSupplyTPR3003;
