import * as React from 'react';
import type { ComponentKind } from '../../types/lab';

export type PlacementTool =
  | { type: 'select' }
  | { type: 'wire'; color: string }
  | { type: 'place'; kind: Exclude<ComponentKind, 'wire'>; defaultValue?: number };

export interface DraggingComponentPayload {
  kind: Exclude<ComponentKind, 'wire'>;
  defaultValue?: number;
}

// dragover 期间浏览器禁止 dataTransfer.getData()，所以用模块级状态同步“正在拖什么元件”。
let draggingComponent: DraggingComponentPayload | null = null;

export function setDraggingComponent(payload: DraggingComponentPayload | null): void {
  draggingComponent = payload;
}

export function getDraggingComponent(): DraggingComponentPayload | null {
  return draggingComponent;
}

export interface ComponentPaletteProps {
  activeTool: PlacementTool;
  onSelectTool: (tool: PlacementTool) => void;
  onClearBoard: () => void;
  presets: Array<{ id: string; title: string }>;
  onLoadPreset: (presetId: string) => void;
}

const WIRE_COLORS: Array<{ name: string; color: string }> = [
  { name: '红', color: '#ef4444' },
  { name: '黑', color: '#1f2937' },
  { name: '蓝', color: '#3b82f6' },
  { name: '绿', color: '#22c55e' },
  { name: '黄', color: '#eab308' },
];

const RESISTOR_VALUES: Array<{ label: string; value: number }> = [
  { label: '100Ω', value: 100 },
  { label: '220Ω', value: 220 },
  { label: '330Ω', value: 330 },
  { label: '1k', value: 1000 },
  { label: '3k', value: 3000 },
  { label: '5k', value: 5000 },
  { label: '5.1k', value: 5100 },
  { label: '9.1k', value: 9100 },
  { label: '10k', value: 10000 },
  { label: '12k', value: 12000 },
  { label: '24k', value: 24000 },
  { label: '47k', value: 47000 },
];

type OhmUnit = 'Ω' | 'kΩ' | 'MΩ';

const OHM_UNIT_FACTOR: Record<OhmUnit, number> = { Ω: 1, kΩ: 1000, MΩ: 1000000 };

/** 解析「4.7k / 510 / 2.2M」这类输入；无后缀时用下拉单位。 */
function parseResistanceInput(raw: string, unit: OhmUnit): number | null {
  const s = raw.trim().replace(/\s+/g, '').replace(/,/g, '');
  if (!s) return null;
  const m = /^(\d+(?:\.\d+)?|\.\d+)([kmg])?(?:ω|Ω|ohm|欧)?$/i.exec(s);
  if (!m) return null;
  let n = Number(m[1]);
  if (!Number.isFinite(n)) return null;
  const suffix = m[2] ? m[2].toLowerCase() : '';
  if (suffix === 'k') n *= 1000;
  else if (suffix === 'm') n *= 1000000;
  else if (suffix === 'g') n *= 1000000000;
  else n *= OHM_UNIT_FACTOR[unit];
  return n > 0 && Number.isFinite(n) ? n : null;
}

function fmtOhmsShort(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return '—';
  if (v >= 1e6) return `${Number((v / 1e6).toPrecision(6))}MΩ`;
  if (v >= 1000) return `${Number((v / 1000).toPrecision(6))}kΩ`;
  return `${Number(v.toPrecision(6))}Ω`;
}

function putDragPayload(e: React.DragEvent, kind: Exclude<ComponentKind, 'wire'>, defaultValue?: number): void {
  e.dataTransfer.setData('application/x-analog-comp', JSON.stringify({ kind, defaultValue }));
  e.dataTransfer.effectAllowed = 'copy';
  setDraggingComponent({ kind, defaultValue });
}

const baseButton: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 4,
  padding: '3px 7px',
  fontSize: 11,
  lineHeight: 1.25,
  borderRadius: 5,
  border: '1px solid #334155',
  background: '#1e293b',
  color: '#cbd5e1',
  cursor: 'pointer',
  userSelect: 'none',
  whiteSpace: 'nowrap',
};

function buttonStyle(active: boolean, accent = '#38bdf8'): React.CSSProperties {
  if (!active) return baseButton;
  return {
    ...baseButton,
    border: `1px solid ${accent}`,
    background: 'rgba(56,189,248,.16)',
    color: accent,
    boxShadow: `0 0 0 1px ${accent}33, 0 0 8px ${accent}33`,
    fontWeight: 700,
  };
}

const sectionLabelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 10,
  letterSpacing: 0.5,
  color: '#94a3b8',
  marginBottom: 4,
};

const dragHintStyle: React.CSSProperties = {
  fontSize: 9,
  color: '#64748b',
  marginLeft: 4,
  fontWeight: 400,
};

export const ComponentPalette: React.FC<ComponentPaletteProps> = ({
  activeTool,
  onSelectTool,
  onClearBoard,
  presets,
  onLoadPreset,
}) => {
  const [presetValue, setPresetValue] = React.useState('');
  const [wireColor, setWireColor] = React.useState('#ef4444');
  const [customResistorText, setCustomResistorText] = React.useState('4.7k');
  const [customResistorUnit, setCustomResistorUnit] = React.useState<OhmUnit>('kΩ');

  const isSelect = activeTool.type === 'select';
  const isWireMode = activeTool.type === 'wire';
  const isPlace = (kind: Exclude<ComponentKind, 'wire'>, defaultValue?: number): boolean =>
    activeTool.type === 'place' &&
    activeTool.kind === kind &&
    (defaultValue === undefined || activeTool.defaultValue === defaultValue);
  const isWire = (color: string): boolean => activeTool.type === 'wire' && activeTool.color === color;

  const customResistorOhm = React.useMemo(
    () => parseResistanceInput(customResistorText, customResistorUnit),
    [customResistorText, customResistorUnit],
  );

  const enterWireMode = (): void => {
    onSelectTool({ type: 'wire', color: wireColor });
  };

  return (
    <div
      aria-label="元件箱"
      onDragEnd={() => setDraggingComponent(null)}
      style={{
        border: '1px solid #334155',
        borderRadius: 10,
        background: 'linear-gradient(180deg,#0f172a 0%,#111827 100%)',
        padding: 10,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        fontFamily: 'ui-sans-serif, system-ui, sans-serif',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <span style={{ fontSize: 12, fontWeight: 800, color: '#e2e8f0', letterSpacing: 0.5 }}>
          元件箱
        </span>
        <span style={{ fontSize: 9, color: '#64748b' }}>BREADBOARD PARTS</span>
      </div>

      {/* 默认连线模式：置顶、主按钮 + 5 种杜邦线颜色圆点 + 选择/编辑 */}
      <div
        data-palette-mode-bar=""
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 5,
          padding: 7,
          borderRadius: 8,
          border: '1px solid #92400e',
          background: 'linear-gradient(180deg,#422006 0%,#1c1917 100%)',
        }}
      >
        <div style={{ display: 'flex', gap: 5, alignItems: 'stretch' }}>
          <button
            type="button"
            aria-pressed={isWireMode}
            aria-label="连线模式（默认）"
            onClick={enterWireMode}
            style={{
              ...buttonStyle(isWireMode, '#fbbf24'),
              flex: '1 1 auto',
              padding: '7px 10px',
              fontSize: 13,
              fontWeight: 800,
              border: isWireMode ? '1px solid #fbbf24' : '1px solid #b45309',
              background: isWireMode ? 'rgba(251,191,36,.22)' : '#78350f',
              color: isWireMode ? '#fde68a' : '#fef3c7',
            }}
            title="连线模式（默认）：点第一个孔设起点，再点第二个孔创建彩色杜邦线"
          >
            ⚡ 连线模式（默认）
          </button>
          <button
            type="button"
            aria-pressed={isSelect}
            onClick={() => onSelectTool({ type: 'select' })}
            style={{ ...buttonStyle(isSelect), padding: '7px 9px', fontSize: 12 }}
            title="选择 / 编辑：点击已放置元件选中并编辑"
          >
            选择 / 编辑
          </button>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 9, color: '#fcd34d' }}>杜邦线颜色（5 种）</span>
          {WIRE_COLORS.map((w) => {
            const activeColor = isWire(w.color) || (isWireMode && wireColor === w.color);
            return (
              <button
                key={w.name}
                type="button"
                aria-label={`${w.name}色杜邦线`}
                aria-pressed={isWire(w.color)}
                title={`${w.name}色杜邦线：点击切换连线颜色`}
                onClick={() => {
                  setWireColor(w.color);
                  onSelectTool({ type: 'wire', color: w.color });
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 22,
                  height: 22,
                  padding: 0,
                  borderRadius: 999,
                  border: activeColor ? '2px solid #fde68a' : '2px solid #475569',
                  background: '#0f172a',
                  cursor: 'pointer',
                  boxShadow: activeColor ? `0 0 0 2px ${w.color}55` : undefined,
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    display: 'block',
                    width: 14,
                    height: 14,
                    borderRadius: 999,
                    background: w.color,
                  }}
                />
              </button>
            );
          })}
          <span style={{ fontSize: 9, color: '#94a3b8' }}>点孔连线段 · Esc/右键取消</span>
        </div>
      </div>

      <div>
        <span style={sectionLabelStyle}>
          电阻（常用阻值） <span style={dragHintStyle}>· 拖到面包板放置，或点击选中后点孔</span>
        </span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
          {RESISTOR_VALUES.map((r) => (
            <button
              key={r.value}
              type="button"
              draggable={true}
              onDragStart={(e) => putDragPayload(e, 'resistor', r.value)}
              aria-pressed={isPlace('resistor', r.value)}
              onClick={() => onSelectTool({ type: 'place', kind: 'resistor', defaultValue: r.value })}
              style={{ ...buttonStyle(isPlace('resistor', r.value)), padding: '2px 5px', fontSize: 10, cursor: 'grab' }}
              title={`放置 ${r.label} 电阻 · 拖到面包板放置`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 4,
            marginTop: 6,
            padding: '5px 6px',
            borderRadius: 6,
            border: '1px dashed #475569',
            background: '#111c2d',
          }}
        >
          <span style={{ fontSize: 10, color: '#94a3b8' }}>自定义阻值</span>
          <input
            aria-label="自定义电阻阻值"
            type="text"
            value={customResistorText}
            onChange={(e) => setCustomResistorText(e.target.value)}
            placeholder="如 4.7k / 510 / 2.2M"
            style={{
              width: 98,
              height: 22,
              fontSize: 11,
              color: '#e2e8f0',
              background: '#1e293b',
              border: '1px solid #475569',
              borderRadius: 4,
              padding: '0 4px',
            }}
          />
          <select
            aria-label="自定义电阻单位"
            value={customResistorUnit}
            onChange={(e) => setCustomResistorUnit(e.target.value as OhmUnit)}
            style={{
              height: 22,
              fontSize: 11,
              color: '#e2e8f0',
              background: '#1e293b',
              border: '1px solid #475569',
              borderRadius: 4,
            }}
          >
            <option value="Ω">Ω</option>
            <option value="kΩ">kΩ</option>
            <option value="MΩ">MΩ</option>
          </select>
          <button
            type="button"
            draggable={true}
            onDragStart={(e) => putDragPayload(e, 'resistor', customResistorOhm ?? 1000)}
            onClick={() =>
              onSelectTool({ type: 'place', kind: 'resistor', defaultValue: customResistorOhm ?? 1000 })
            }
            aria-pressed={
              activeTool.type === 'place' &&
              activeTool.kind === 'resistor' &&
              activeTool.defaultValue === (customResistorOhm ?? 1000)
            }
            style={{
              ...buttonStyle(
                activeTool.type === 'place' &&
                  activeTool.kind === 'resistor' &&
                  activeTool.defaultValue === (customResistorOhm ?? 1000),
                '#f59e0b',
              ),
              padding: '3px 7px',
              cursor: 'grab',
              color: customResistorOhm === null ? '#f87171' : undefined,
            }}
            title="拖到面包板放置 — 用自定义阻值放置电阻"
          >
            {customResistorOhm === null ? '阻值无效' : `用 ${fmtOhmsShort(customResistorOhm)} 电阻 · 拖到面包板放置`}
          </button>
        </div>
      </div>

      <div>
        <span style={sectionLabelStyle}>
          其他元件 <span style={dragHintStyle}>· 全部可拖到面包板放置</span>
        </span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
          <button
            type="button"
            draggable={true}
            onDragStart={(e) => putDragPayload(e, 'potentiometer', 20000)}
            aria-pressed={isPlace('potentiometer', 20000)}
            onClick={() => onSelectTool({ type: 'place', kind: 'potentiometer', defaultValue: 20000 })}
            style={{ ...buttonStyle(isPlace('potentiometer', 20000)), cursor: 'grab' }}
            title="电位器 20kΩ · 拖到面包板放置"
          >
            电位器 20kΩ
          </button>
          <button
            type="button"
            draggable={true}
            onDragStart={(e) => putDragPayload(e, 'electrolytic', 10e-6)}
            aria-pressed={isPlace('electrolytic', 10e-6)}
            onClick={() => onSelectTool({ type: 'place', kind: 'electrolytic', defaultValue: 10e-6 })}
            style={{ ...buttonStyle(isPlace('electrolytic', 10e-6)), cursor: 'grab' }}
            title="电解电容 10μF · 拖到面包板放置"
          >
            电解电容 10μF
          </button>
          <button
            type="button"
            draggable={true}
            onDragStart={(e) => putDragPayload(e, 'electrolytic', 100e-6)}
            aria-pressed={isPlace('electrolytic', 100e-6)}
            onClick={() => onSelectTool({ type: 'place', kind: 'electrolytic', defaultValue: 100e-6 })}
            style={{ ...buttonStyle(isPlace('electrolytic', 100e-6)), cursor: 'grab' }}
            title="电解电容 100μF · 拖到面包板放置"
          >
            电解电容 100μF
          </button>
          <button
            type="button"
            draggable={true}
            onDragStart={(e) => putDragPayload(e, 'capacitor', 100e-9)}
            aria-pressed={isPlace('capacitor', 100e-9)}
            onClick={() => onSelectTool({ type: 'place', kind: 'capacitor', defaultValue: 100e-9 })}
            style={{ ...buttonStyle(isPlace('capacitor', 100e-9)), cursor: 'grab' }}
            title="无极性电容 100nF · 拖到面包板放置"
          >
            无极性电容 100nF
          </button>
          <button
            type="button"
            draggable={true}
            onDragStart={(e) => putDragPayload(e, 'bjt_2n3904')}
            aria-pressed={isPlace('bjt_2n3904')}
            onClick={() => onSelectTool({ type: 'place', kind: 'bjt_2n3904' })}
            style={{ ...buttonStyle(isPlace('bjt_2n3904')), cursor: 'grab' }}
            title="2N3904 三极管 · 拖到面包板放置"
          >
            2N3904 三极管
          </button>
          <button
            type="button"
            draggable={true}
            onDragStart={(e) => putDragPayload(e, 'opamp_lm324')}
            aria-pressed={isPlace('opamp_lm324')}
            onClick={() => onSelectTool({ type: 'place', kind: 'opamp_lm324' })}
            style={{ ...buttonStyle(isPlace('opamp_lm324')), cursor: 'grab' }}
            title="LM324N 四运放 · 拖到面包板放置"
          >
            LM324N 四运放
          </button>
          <button
            type="button"
            draggable={true}
            onDragStart={(e) => putDragPayload(e, 'zener_5v6')}
            aria-pressed={isPlace('zener_5v6')}
            onClick={() => onSelectTool({ type: 'place', kind: 'zener_5v6' })}
            style={{ ...buttonStyle(isPlace('zener_5v6')), cursor: 'grab' }}
            title="5.6V 稳压管 1N4734A · 拖到面包板放置"
          >
            5.6V 稳压管 1N4734A
          </button>
        </div>
      </div>

      <div
        style={{
          borderTop: '1px solid #263244',
          paddingTop: 8,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          flexWrap: 'wrap',
        }}
      >
        <label htmlFor="component-palette-preset" style={{ fontSize: 10, color: '#94a3b8' }}>
          加载参考接线
        </label>
        <select
          id="component-palette-preset"
          aria-label="加载参考接线"
          value={presetValue}
          onChange={(e) => {
            const value = e.target.value;
            setPresetValue('');
            if (value) onLoadPreset(value);
          }}
          style={{
            flex: '1 1 130px',
            minWidth: 110,
            height: 24,
            fontSize: 11,
            color: '#e2e8f0',
            background: '#1e293b',
            border: '1px solid #334155',
            borderRadius: 5,
            padding: '0 4px',
          }}
        >
          <option value="">选择参考电路…</option>
          {presets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={onClearBoard}
          style={{
            ...baseButton,
            border: '1px solid #7f1d1d',
            background: '#2b1215',
            color: '#fca5a5',
          }}
          title="清空当前面包板上的全部元件"
        >
          清空面包板
        </button>
      </div>
    </div>
  );
};

export default ComponentPalette;
