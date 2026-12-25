import { useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { ProbeTargetId, WorkspaceMode } from './types/lab';
import { PCB_BOARDS, BREADBOARD_PRESETS } from './boards';
import { useLabStore } from './store/labStore';
import { ExamDrawer } from './components/workspace/ExamDrawer';
import { BreadboardView } from './components/workspace/BreadboardView';
import { PcbBoardView } from './components/workspace/PcbBoardView';
import { ComponentPalette } from './components/workspace/ComponentPalette';
import { SaveLoadModal } from './components/workspace/SaveLoadModal';
import { FloatingWindow } from './components/common/FloatingWindow';
import { PowerSupplyTPR3003 } from './components/instruments/PowerSupplyTPR3003';
import { SignalGenDG822 } from './components/instruments/SignalGenDG822';
import { OscilloscopeGDS1102 } from './components/instruments/OscilloscopeGDS1102';
import { MultimeterDMM } from './components/instruments/MultimeterDMM';

declare module './components/workspace/BreadboardView' {
  interface BreadboardViewProps {
    onDisconnectLead?: (lead: ProbeTargetId) => void;
  }
}

const MODE_TABS: Array<{ mode: WorkspaceMode; label: string }> = [
  { mode: 'breadboard', label: '面包板' },
  { mode: 'pcb-exp1', label: '实验1 · 基本运算' },
  { mode: 'pcb-exp2', label: '实验2 · 滞回比较' },
  { mode: 'pcb-exp6', label: '实验6 · 两级放大' },
  { mode: 'pcb-exp8', label: '实验8 · 差动放大' },
];

const LEAD_NAMES: Record<ProbeTargetId, string> = {
  psu_ch1_pos: '电源 CH1 +',
  psu_ch1_neg: '电源 CH1 −',
  psu_ch2_pos: '电源 CH2 +',
  psu_ch2_neg: '电源 CH2 −',
  psu_earth: '电源接地端',
  awg_ch1_sig: '信号源 CH1 输出',
  awg_ch1_gnd: '信号源 CH1 地',
  osc_ch1_tip: '示波器 CH1 探针',
  osc_ch1_gnd: '示波器 CH1 地夹',
  osc_ch2_tip: '示波器 CH2 探针',
  osc_ch2_gnd: '示波器 CH2 地夹',
  dmm_red: '万用表红表笔',
  dmm_black: '万用表黑表笔',
};

const ALL_LEAD_IDS = Object.keys(LEAD_NAMES) as ProbeTargetId[];

const SEVERITY_STYLE: Record<string, CSSProperties> = {
  error: { border: '1px solid #ef4444', background: '#3b0d0d', color: '#fecaca' },
  warning: { border: '1px solid #f59e0b', background: '#3b2807', color: '#fde68a' },
  info: { border: '1px solid #38bdf8', background: '#082f49', color: '#bae6fd' },
};

type FloatingInstrumentId = 'psu' | 'awg' | 'osc' | 'dmm';

interface FloatingInstrumentState {
  floating: boolean;
  x: number;
  y: number;
  z: number;
}

const FLOATING_INSTRUMENT_IDS: FloatingInstrumentId[] = ['psu', 'awg', 'osc', 'dmm'];

const FLOATING_INSTRUMENT_TITLES: Record<FloatingInstrumentId, string> = {
  psu: '直流稳压电源 TPR3003-2D',
  awg: '函数信号发生器 DG822',
  osc: '数字示波器 GDS-1102A-U',
  dmm: '数字万用表',
};

const FLOATING_INSTRUMENT_WIDTHS: Record<FloatingInstrumentId, number> = {
  psu: 480,
  awg: 480,
  osc: 640,
  dmm: 300,
};

const INITIAL_FLOATING_INSTRUMENTS: Record<FloatingInstrumentId, FloatingInstrumentState> = {
  psu: { floating: false, x: 160, y: 120, z: 1001 },
  awg: { floating: false, x: 200, y: 160, z: 1002 },
  osc: { floating: false, x: 120, y: 100, z: 1003 },
  dmm: { floating: false, x: 180, y: 180, z: 1004 },
};

interface InstrumentSlotProps {
  id: FloatingInstrumentId;
  floating: boolean;
  onOpen: () => void;
  onRestore: () => void;
  children: ReactNode;
}

function InstrumentSlot({ id, floating, onOpen, onRestore, children }: InstrumentSlotProps) {
  if (floating) {
    return (
      <div
        data-floating-placeholder={id}
        role="button"
        tabIndex={0}
        onClick={onRestore}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onRestore();
          }
        }}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: 96,
          border: '1px dashed #38bdf8',
          borderRadius: 8,
          background: 'rgba(12, 74, 110, .25)',
          color: '#7dd3fc',
          fontSize: 13,
          cursor: 'pointer',
          userSelect: 'none',
        }}
      >
        已独立为浮窗 · 点击归位
      </div>
    );
  }

  return (
    <div data-instrument-slot={id} style={{ position: 'relative', minWidth: 0 }}>
      <button
        type="button"
        onClick={onOpen}
        title="弹出为独立浮窗，方便边调电路边观察"
        style={{
          position: 'absolute',
          top: 3,
          right: 3,
          zIndex: 30,
          border: '1px solid #38bdf8',
          background: 'rgba(8, 47, 73, .92)',
          color: '#bae6fd',
          borderRadius: 5,
          padding: '2px 8px',
          fontSize: 11,
          fontWeight: 700,
          lineHeight: '16px',
          cursor: 'pointer',
          whiteSpace: 'nowrap',
        }}
      >
        <span aria-hidden="true">⧉</span> 浮窗
      </button>
      {children}
    </div>
  );
}

export default function App() {
  const state = useLabStore();
  const boardMode = state.boardMode;
  const [floatingInstruments, setFloatingInstruments] = useState<
    Record<FloatingInstrumentId, FloatingInstrumentState>
  >(INITIAL_FLOATING_INSTRUMENTS);
  const [saveLoadOpen, setSaveLoadOpen] = useState(false);

  useEffect(() => {
    const s = useLabStore.getState();
    s.selectExam(s.currentExamId ?? 1);
  }, []);

  const boardTitle =
    boardMode === 'breadboard' ? '面包板工作区' : PCB_BOARDS[boardMode].title;
  const connectedCount = ALL_LEAD_IDS.filter((id) => state.connections[id]).length;
  const displayAlerts = state.alerts;
  const disconnectLead = state.disconnectLead;

  const openFloatingInstrument = (id: FloatingInstrumentId): void => {
    setFloatingInstruments((prev) => {
      const top = Math.max(...FLOATING_INSTRUMENT_IDS.map((key) => prev[key].z));
      return { ...prev, [id]: { ...prev[id], floating: true, z: top + 1 } };
    });
  };

  const restoreFloatingInstrument = (id: FloatingInstrumentId): void => {
    setFloatingInstruments((prev) => ({ ...prev, [id]: { ...prev[id], floating: false } }));
  };

  const focusFloatingInstrument = (id: FloatingInstrumentId): void => {
    setFloatingInstruments((prev) => {
      const top = Math.max(...FLOATING_INSTRUMENT_IDS.map((key) => prev[key].z));
      if (prev[id].z === top) return prev;
      return { ...prev, [id]: { ...prev[id], z: top + 1 } };
    });
  };

  const moveFloatingInstrument = (id: FloatingInstrumentId, x: number, y: number): void => {
    setFloatingInstruments((prev) => ({ ...prev, [id]: { ...prev[id], x, y } }));
  };

  const instrumentNodes: Record<FloatingInstrumentId, ReactNode> = {
    psu: (
      <PowerSupplyTPR3003
        state={state.psu}
        connections={state.connections}
        activeLead={state.activeLead}
        onChange={state.updatePsu}
        onSelectLead={state.setActiveLead}
        onDisconnectLead={state.disconnectLead}
      />
    ),
    awg: (
      <SignalGenDG822
        state={state.awg}
        connections={state.connections}
        activeLead={state.activeLead}
        onChange={state.updateAwg}
        onSelectLead={state.setActiveLead}
        onDisconnectLead={state.disconnectLead}
      />
    ),
    osc: (
      <OscilloscopeGDS1102
        state={state.osc}
        simResult={state.simResult}
        connections={state.connections}
        activeLead={state.activeLead}
        onChange={state.updateOsc}
        onAutoset={state.autosetOscilloscope}
        onSelectLead={state.setActiveLead}
        onDisconnectLead={state.disconnectLead}
      />
    ),
    dmm: (
      <MultimeterDMM
        state={state.dmm}
        connections={state.connections}
        activeLead={state.activeLead}
        onChangeMode={state.setDmmMode}
        onSelectLead={state.setActiveLead}
        onDisconnectLead={state.disconnectLead}
      />
    ),
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'radial-gradient(circle at 50% 0%, #0b1e34 0%, #050a12 55%)',
        color: '#e2e8f0',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* 顶栏：工作台切换 + 安全检测开关 */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 200,
          borderBottom: '1px solid #1e3a5f',
          background: 'rgba(6, 14, 26, .96)',
          padding: '8px 14px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ fontSize: 17, fontWeight: 800, color: '#7dd3fc', whiteSpace: 'nowrap' }}>
            模拟电子技术实验台
          </div>
          <button
            type="button"
            onClick={() => setSaveLoadOpen(true)}
            title="保存 / 加载接线"
            style={{
              border: '1px solid #fbbf24',
              background: 'linear-gradient(180deg, #78350f 0%, #451a03 100%)',
              color: '#fef3c7',
              borderRadius: 6,
              padding: '5px 11px',
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            💾 保存 / 加载
          </button>
          <nav style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }} aria-label="工作台切换">
            {MODE_TABS.map((tab) => {
              const active = boardMode === tab.mode;
              return (
                <button
                  key={tab.mode}
                  type="button"
                  onClick={() => state.setBoardMode(tab.mode)}
                  style={{
                    border: active ? '1px solid #38bdf8' : '1px solid #334155',
                    background: active ? '#0c4a6e' : '#0f172a',
                    color: active ? '#f0f9ff' : '#94a3b8',
                    borderRadius: 5,
                    padding: '4px 10px',
                    fontSize: 12,
                    fontWeight: active ? 700 : 500,
                    cursor: 'pointer',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
          <div style={{ flex: 1 }} />
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12,
              color: state.safetyChecksEnabled ? '#86efac' : '#94a3b8',
              border: '1px solid #334155',
              borderRadius: 5,
              padding: '3px 9px',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            <input
              type="checkbox"
              checked={state.safetyChecksEnabled}
              onChange={(e) => state.setSafetyChecksEnabled(e.target.checked)}
              style={{ accentColor: '#22c55e' }}
            />
            安全检测
          </label>
          <div style={{ fontSize: 11, color: '#64748b', whiteSpace: 'nowrap' }}>
            {state.isSimulating ? '仿真中…' : state.simResult ? `已仿真 #${state.reqId}` : '等待仿真'}
          </div>
        </div>
      </header>

      {/* 告警提示条 */}
      {(displayAlerts.length > 0 || state.simError) && (
        <div style={{ padding: '6px 14px 0' }}>
          {state.simError && (
            <div
              style={{
                border: '1px solid #ef4444',
                background: '#3b0d0d',
                color: '#fecaca',
                borderRadius: 5,
                padding: '5px 9px',
                fontSize: 12,
                marginBottom: 4,
              }}
            >
              仿真错误：{state.simError}
            </div>
          )}
          {displayAlerts.map((alert) => (
            <div
              key={alert.id}
              style={{
                ...(SEVERITY_STYLE[alert.severity] ?? SEVERITY_STYLE.info),
                borderRadius: 5,
                padding: '5px 9px',
                fontSize: 12,
                marginBottom: 4,
                display: 'flex',
                gap: 8,
              }}
            >
              <strong style={{ whiteSpace: 'nowrap' }}>{alert.title}</strong>
              <span>{alert.message}</span>
            </div>
          ))}
        </div>
      )}

      <div style={{ padding: '10px 14px 0' }}>
        <ExamDrawer />
      </div>

      {/* 主电路画布区 */}
      <main style={{ padding: '0 14px', flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <span style={{ fontWeight: 700, color: '#e0f2fe' }}>主电路画布</span>
          <span style={{ fontSize: 12, color: '#64748b' }}>{boardTitle}</span>
          <span style={{ fontSize: 12, color: '#64748b' }}>
            默认连线模式 / 元件拖拽添加 / 引脚可拖动掰动
          </span>
          {state.simResult && !state.simResult.ok && state.simResult.error && (
            <span style={{ fontSize: 12, color: '#f87171' }}>{state.simResult.error}</span>
          )}
        </div>

        {boardMode === 'breadboard' ? (
          <>
            <ComponentPalette
              activeTool={state.activeTool}
              onSelectTool={state.setActiveTool}
              onClearBoard={state.clearBoard}
              presets={Object.values(BREADBOARD_PRESETS).map((p) => ({ id: p.id, title: p.title }))}
              onLoadPreset={state.loadPreset}
            />
            <BreadboardView
              components={state.breadboardComponents}
              connections={state.connections}
              activeLead={state.activeLead}
              activeTool={state.activeTool}
              selectedCompId={state.selectedCompId}
              dcNodes={state.simResult?.dcNodes ?? {}}
              onSelectComp={state.selectComp}
              onAddComponent={state.addComponent}
              onUpdateComponent={state.updateComponent}
              onDeleteComponent={state.deleteComponent}
              onAttachLeadToNode={state.attachLeadToNode}
              onDisconnectLead={disconnectLead}
            />
          </>
        ) : (
          <PcbBoardView
            board={PCB_BOARDS[boardMode]}
            jumpers={state.pcbJumpers}
            pots={state.pcbPots}
            connections={state.connections}
            activeLead={state.activeLead}
            dcNodes={state.simResult?.dcNodes ?? {}}
            powerOn={state.psu.powerOn && state.psu.outputOn}
            onToggleJumper={state.toggleJumper}
            onChangePot={state.changePot}
            onAttachLeadToNode={state.attachLeadToNode}
          />
        )}

        {/* 4 台仪器网格 */}
        <section
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 12,
            alignItems: 'start',
            marginTop: 12,
            paddingBottom: 12,
          }}
          aria-label="四台仪器"
        >
          {FLOATING_INSTRUMENT_IDS.map((id) => (
            <InstrumentSlot
              key={id}
              id={id}
              floating={floatingInstruments[id].floating}
              onOpen={() => openFloatingInstrument(id)}
              onRestore={() => restoreFloatingInstrument(id)}
            >
              {!floatingInstruments[id].floating ? instrumentNodes[id] : null}
            </InstrumentSlot>
          ))}
        </section>

        {FLOATING_INSTRUMENT_IDS.filter((id) => floatingInstruments[id].floating).map((id) => (
          <FloatingWindow
            key={`floating-${id}`}
            title={FLOATING_INSTRUMENT_TITLES[id]}
            x={floatingInstruments[id].x}
            y={floatingInstruments[id].y}
            zIndex={floatingInstruments[id].z}
            width={FLOATING_INSTRUMENT_WIDTHS[id]}
            onFocus={() => focusFloatingInstrument(id)}
            onMove={(x, y) => moveFloatingInstrument(id, x, y)}
            onRestore={() => restoreFloatingInstrument(id)}
          >
            {instrumentNodes[id]}
          </FloatingWindow>
        ))}
      </main>

      {/* 底部接线状态提示条 */}
      <footer
        style={{
          position: 'sticky',
          bottom: 0,
          zIndex: 150,
          borderTop: '1px solid #1e3a5f',
          background: 'rgba(6, 14, 26, .96)',
          padding: '5px 14px',
          fontSize: 12,
          color: '#94a3b8',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <span>
          接线状态：已接 <strong style={{ color: '#38bdf8' }}>{connectedCount}</strong> /{' '}
          {ALL_LEAD_IDS.length}
        </span>
        {state.activeLead ? (
          <span style={{ color: '#fbbf24' }}>
            当前导线：{LEAD_NAMES[state.activeLead]} —— 点击电路节点落线
            <button
              type="button"
              onClick={() => state.setActiveLead(null)}
              style={{
                marginLeft: 6,
                border: '1px solid #475569',
                background: '#0f172a',
                color: '#cbd5e1',
                borderRadius: 3,
                fontSize: 11,
                cursor: 'pointer',
              }}
            >
              取消
            </button>
          </span>
        ) : (
          <span>默认连线模式：点击仪器插孔选择导线，再点击电路节点接线；元件拖拽添加，引脚可拖动掰动。</span>
        )}
        {state.simResult?.ok && (
          <span style={{ marginLeft: 'auto', color: '#64748b' }}>
            CH1 Vpp {state.simResult.ch1Meas.vpp.toFixed(3)} V · CH2 Vpp{' '}
            {state.simResult.ch2Meas.vpp.toFixed(3)} V
          </span>
        )}
      </footer>
      <SaveLoadModal open={saveLoadOpen} onClose={() => setSaveLoadOpen(false)} />
    </div>
  );
}
