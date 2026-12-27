import * as React from 'react';
import type { BreadboardComponent, ComponentKind, InstrumentConnections, ProbeTargetId } from '../../types/lab';
import { getDraggingComponent, setDraggingComponent } from './ComponentPalette';
import type { PlacementTool } from './ComponentPalette';
import { Knob } from '../common/Knob';
import { ZoomPanViewport } from '../common/ZoomPanViewport';

export interface BreadboardViewProps {
  components: BreadboardComponent[];
  connections: InstrumentConnections;
  activeLead: ProbeTargetId | null;
  activeTool: PlacementTool;
  selectedCompId: string | null;
  dcNodes: Record<string, number>;
  onSelectComp: (id: string | null) => void;
  onAddComponent: (comp: BreadboardComponent) => void;
  onUpdateComponent: (id: string, patch: Partial<BreadboardComponent>) => void;
  onDeleteComponent: (id: string) => void;
  onAttachLeadToNode: (lead: ProbeTargetId, holeId: string) => void;
  /** 点击仪器引线徽章上的 × 时断开该引线。 */
  onDisconnectLead?: (lead: ProbeTargetId) => void;
  /** Esc 取消 activeLead（可选；未提供时组件自行抑制本轮 activeLead 提示）。 */
  onCancelActiveLead?: () => void;
}

/* ------------------------------------------------------------------ */
/* 30 列 × 10 行（300 孔）+ 4 条电源轨（4 × 25 孔）= 400 孔面包板几何   */
/* ------------------------------------------------------------------ */

interface Point {
  x: number;
  y: number;
}

interface HoleDef extends Point {
  id: string;
  group: string;
  uid: string;
  index?: number;
}

const VIEW_W = 1120;
const VIEW_H = 600;
const COLS = 30;
const X0 = 100;
const DX = 31;

const TOP_ROWS = ['a', 'b', 'c', 'd', 'e'] as const;
const BOTTOM_ROWS = ['f', 'g', 'h', 'i', 'j'] as const;
const TOP_ROW_SET = new Set<string>(TOP_ROWS);

const ROW_Y: Record<string, number> = {
  a: 150,
  b: 178,
  c: 206,
  d: 234,
  e: 262,
  f: 335,
  g: 363,
  h: 391,
  i: 419,
  j: 447,
};

interface RailDef {
  id: 'top+' | 'top-' | 'bot+' | 'bot-';
  y: number;
  color: string;
  bg: string;
  sign: string;
}

const RAIL_DEFS: RailDef[] = [
  { id: 'top+', y: 60, color: '#dc2626', bg: '#fee2e2', sign: '+' },
  { id: 'top-', y: 96, color: '#2563eb', bg: '#dbeafe', sign: '−' },
  { id: 'bot+', y: 487, color: '#dc2626', bg: '#fee2e2', sign: '+' },
  { id: 'bot-', y: 523, color: '#2563eb', bg: '#dbeafe', sign: '−' },
];

const RAIL_BAND_X0 = 44;
const RAIL_BAND_X1 = 1076;
const RAIL_LINE_X0 = 72;
const RAIL_LINE_X1 = 1048;

function normHoleId(raw: string): string {
  const s = String(raw ?? '').trim().toLowerCase().replace(/\s+/g, '');
  if (s === 'bottom+') return 'bot+';
  if (s === 'bottom-') return 'bot-';
  if (s.startsWith('bottom+:')) return `bot+:${s.slice('bottom+:'.length)}`;
  if (s.startsWith('bottom-:')) return `bot-:${s.slice('bottom-:'.length)}`;
  return s;
}

type RailBaseId = 'top+' | 'top-' | 'bot+' | 'bot-';

/** 既认旧预设的裸电源轨 id，也认精确物理孔位 `top+:3` 这类 id。 */
function railBaseOf(raw: string): RailBaseId | null {
  const s = normHoleId(raw);
  const m = /^(top\+|top-|bot\+|bot-)(?::\d+)?$/.exec(s);
  return m ? (m[1] as RailBaseId) : null;
}

function railIndexFromId(raw: string): number | null {
  const m = /^(?:top\+|top-|bot\+|bot-):(\d+)$/.exec(normHoleId(raw));
  return m ? Number(m[1]) : null;
}

function isRailId(raw: string): boolean {
  return railBaseOf(raw) !== null;
}

const HOLE_DEFS: HoleDef[] = [];
const HOLE_POINTS_BY_ID = new Map<string, Point[]>();

{
  let seq = 0;
  const put = (id: string, x: number, y: number, group: string, index?: number): void => {
    HOLE_DEFS.push({ id, x, y, group, uid: `hole-${seq++}`, index });
    const arr = HOLE_POINTS_BY_ID.get(id) ?? [];
    arr.push({ x, y });
    HOLE_POINTS_BY_ID.set(id, arr);
  };

  for (let c = 1; c <= COLS; c++) {
    for (const r of TOP_ROWS) put(`${c}${r}`, X0 + (c - 1) * DX, ROW_Y[r], `col:${c}:t`);
    for (const r of BOTTOM_ROWS) put(`${c}${r}`, X0 + (c - 1) * DX, ROW_Y[r], `col:${c}:b`);
  }

  // 每条电源轨 5 组 × 5 孔 = 25 孔（组间留 1 列空隙），每孔用精确 ID `<rail>:<index>`。
  for (const rail of RAIL_DEFS) {
    let idx = 0;
    for (let g = 0; g < 5; g++) {
      for (let i = 0; i < 5; i++) {
        const col = g * 6 + i + 1;
        put(`${rail.id}:${idx}`, X0 + (col - 1) * DX, rail.y, `rail:${rail.id}`, idx++);
      }
    }
  }
}

const RAIL_HOLE_DEFS_BY_ID = new Map<string, HoleDef[]>();
for (const h of HOLE_DEFS) {
  if (h.index === undefined) continue;
  const base = h.group.replace(/^rail:/, '');
  const arr = RAIL_HOLE_DEFS_BY_ID.get(base) ?? [];
  arr.push(h);
  RAIL_HOLE_DEFS_BY_ID.set(base, arr);
}

function getHolePoints(holeId: string): Point[] {
  const id = normHoleId(holeId);
  const direct = HOLE_POINTS_BY_ID.get(id);
  if (direct) return direct;
  // 旧预设/旧输入里的裸 rail id 仍可查看整条轨的孔位（向后兼容）。
  if (railBaseOf(id) === id) return RAIL_HOLE_DEFS_BY_ID.get(id) ?? [];
  return [];
}

function groupKeyOf(holeId: string): string | null {
  const id = normHoleId(holeId);
  const rail = railBaseOf(id);
  if (rail !== null) return `rail:${rail}`;
  const m = /^(\d+)([a-j])$/.exec(id);
  if (!m) return null;
  return `col:${Number(m[1])}:${TOP_ROW_SET.has(m[2]) ? 't' : 'b'}`;
}

function nearestHoleDef(pt: Point): HoleDef {
  let best = HOLE_DEFS[0];
  let bestD = Number.POSITIVE_INFINITY;
  for (const h of HOLE_DEFS) {
    const d = (h.x - pt.x) * (h.x - pt.x) + (h.y - pt.y) * (h.y - pt.y);
    if (d < bestD) {
      bestD = d;
      best = h;
    }
  }
  return best;
}

function averagePoint(pts: Point[]): Point {
  let sx = 0;
  let sy = 0;
  for (const p of pts) {
    sx += p.x;
    sy += p.y;
  }
  return { x: sx / pts.length, y: sy / pts.length };
}

function columnXOfPin(pin: string): number | null {
  const m = /^(\d+)([a-j])$/.exec(normHoleId(pin));
  if (!m) return null;
  const col = Number(m[1]);
  if (col < 1 || col > COLS) return null;
  return X0 + (col - 1) * DX;
}

/* ------------------------------------------------------------------ */
/* 电源轨多孔智能分配：同一轨的元件引脚 / 仪器引线分到不同物理孔位     */
/* ------------------------------------------------------------------ */

interface RailAllocation {
  /** key = `${comp.id}::${pinIndex}` */
  pinPoints: Map<string, Point>;
  /** key = leadId */
  leadPoints: Map<string, Point>;
}

const pinAllocKey = (compId: string, pinIndex: number): string => `${compId}::${pinIndex}`;

function computeRailAllocation(
  components: BreadboardComponent[],
  connections: InstrumentConnections,
): RailAllocation {
  const allocation: RailAllocation = { pinPoints: new Map(), leadPoints: new Map() };

  for (const rail of RAIL_DEFS) {
    const slots = RAIL_HOLE_DEFS_BY_ID.get(rail.id) ?? [];
    if (slots.length === 0) continue;

    // 已被精确孔位（top+:3）占用的槽位不再参与裸 rail 的自动分配。
    const used = new Set<number>();
    for (const comp of components) {
      for (const pin of comp.pins) {
        if (railBaseOf(pin) !== rail.id) continue;
        const idx = railIndexFromId(pin);
        if (idx !== null && idx >= 0 && idx < slots.length) used.add(idx);
      }
    }
    for (const target of Object.values(connections ?? {})) {
      if (!target || railBaseOf(String(target)) !== rail.id) continue;
      const idx = railIndexFromId(String(target));
      if (idx !== null && idx >= 0 && idx < slots.length) used.add(idx);
    }

    interface Claim {
      key: string;
      kind: number; // 0 = 元件引脚，1 = 仪器引线
      pref: number;
      place: (p: Point) => void;
    }
    const claims: Claim[] = [];

    for (const comp of components) {
      for (let i = 0; i < comp.pins.length; i++) {
        if (normHoleId(comp.pins[i]) !== rail.id) continue;
        let sum = 0;
        let n = 0;
        for (let j = 0; j < comp.pins.length; j++) {
          if (j === i) continue;
          const x = columnXOfPin(comp.pins[j]);
          if (x !== null) {
            sum += x;
            n += 1;
          }
        }
        claims.push({
          key: `p|${comp.id}|${i}`,
          kind: 0,
          pref: n > 0 ? sum / n : VIEW_W / 2,
          place: (p: Point) => allocation.pinPoints.set(pinAllocKey(comp.id, i), p),
        });
      }
    }

    for (const [leadId, target] of Object.entries(connections ?? {})) {
      if (!target || normHoleId(String(target)) !== rail.id) continue;
      claims.push({
        key: `l|${leadId}`,
        kind: 1,
        pref: VIEW_W / 2,
        place: (p: Point) => allocation.leadPoints.set(leadId, p),
      });
    }

    claims.sort((a, b) => a.kind - b.kind || a.pref - b.pref || a.key.localeCompare(b.key));
    for (const claim of claims) {
      let best = -1;
      let bestD = Number.POSITIVE_INFINITY;
      for (let i = 0; i < slots.length; i++) {
        if (used.has(i)) continue;
        const d = Math.abs(slots[i].x - claim.pref);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      if (best >= 0) {
        used.add(best);
        claim.place(slots[best]);
      }
    }
  }

  return allocation;
}

function componentPinPoints(comp: BreadboardComponent, allocation: RailAllocation): Point[] | null {
  const out: Point[] = [];
  for (let i = 0; i < comp.pins.length; i++) {
    const pin = comp.pins[i];
    if (isRailId(pin)) {
      const allocated = allocation.pinPoints.get(pinAllocKey(comp.id, i));
      if (allocated) out.push(allocated);
      else {
        const pts = getHolePoints(pin);
        if (pts.length === 0) return null;
        out.push(pts[0]);
      }
    } else {
      const pts = getHolePoints(pin);
      if (pts.length === 0) return null;
      out.push(pts[0]);
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 元件外观：动态引脚几何 + 贝塞尔金属引脚                             */
/* ------------------------------------------------------------------ */

const KIND_NAME: Record<ComponentKind, string> = {
  resistor: '电阻',
  potentiometer: '电位器',
  capacitor: '无极性电容',
  electrolytic: '电解电容',
  bjt_2n3904: '2N3904 三极管',
  opamp_lm324: 'LM324N 四运放',
  opamp_tl084: 'TL084 四运放',
  zener_5v6: '5.6V 稳压管',
  zener_6v2: '6.2V 稳压管',
  wire: '导线',
};

const RESISTOR_BAND_COLORS = [
  '#0f172a', // 0 黑
  '#7c2d12', // 1 棕
  '#dc2626', // 2 红
  '#ea580c', // 3 橙
  '#eab308', // 4 黄
  '#16a34a', // 5 绿
  '#2563eb', // 6 蓝
  '#7c3aed', // 7 紫
  '#94a3b8', // 8 灰
  '#f8fafc', // 9 白
];

/** 4 色环电阻色环：前两位有效数字 + 倍率 + 金色误差环。 */
function resistorBandColors(value: number | undefined): [string, string, string, string] {
  const tolerance = '#d4af37';
  if (value === undefined || !Number.isFinite(value) || value <= 0) {
    return [RESISTOR_BAND_COLORS[0], RESISTOR_BAND_COLORS[0], RESISTOR_BAND_COLORS[0], tolerance];
  }
  const exp = Math.floor(Math.log10(value)) - 1;
  let scaled = value / Math.pow(10, exp);
  scaled = Math.round(scaled * 10) / 10; // 47 -> 4,7
  let first = Math.floor(scaled / 10);
  let second = Math.floor(scaled - first * 10 + 1e-9);
  if (first > 9) first = 9;
  if (second < 0) second = 0;
  const mult = exp < 0 ? (exp === -1 ? '#d4af37' : '#c0c0c0') : RESISTOR_BAND_COLORS[Math.min(9, exp)];
  return [RESISTOR_BAND_COLORS[first], RESISTOR_BAND_COLORS[second], mult, tolerance];
}

function fmtOhms(v: number | undefined): string {
  if (v === undefined || !Number.isFinite(v)) return '';
  if (v >= 1e6) return `${Number((v / 1e6).toPrecision(5))}MΩ`;
  if (v >= 1000) return `${Number((v / 1000).toPrecision(5))}kΩ`;
  return `${Number(v.toPrecision(5))}Ω`;
}

function fmtFarads(v: number | undefined): string {
  if (v === undefined || !Number.isFinite(v)) return '';
  if (v >= 1e-6) return `${Number((v * 1e6).toPrecision(4))}μF`;
  if (v >= 1e-9) return `${Number((v * 1e9).toPrecision(4))}nF`;
  return `${Number((v * 1e12).toPrecision(4))}pF`;
}

/** 画布上的极简紧凑型号/阻值标（不带 Ω 后缀的短写法）。 */
function compactLabelOf(comp: BreadboardComponent): string {
  switch (comp.kind) {
    case 'resistor':
    case 'potentiometer':
      return fmtOhms(comp.value).replace('Ω', '') || '?';
    case 'capacitor':
    case 'electrolytic':
      return fmtFarads(comp.value) || '?';
    case 'bjt_2n3904':
      return '2N3904';
    case 'opamp_lm324':
      return 'LM324';
    case 'opamp_tl084':
      return 'TL084';
    case 'zener_5v6':
      return '5.6V';
    case 'zener_6v2':
      return '6.2V';
    default:
      return comp.label || KIND_NAME[comp.kind];
  }
}

function pinLabelOf(comp: BreadboardComponent, i: number): string {
  if (comp.kind === 'bjt_2n3904') return ['E', 'B', 'C'][i] ?? `Pin ${i + 1}`;
  if (comp.kind === 'electrolytic') return ['+(正极)', '-(负极)'][i] ?? `Pin ${i + 1}`;
  if (comp.kind === 'zener_5v6' || comp.kind === 'zener_6v2') return ['阳极(A)', '阴极(K)'][i] ?? `Pin ${i + 1}`;
  return `Pin ${i + 1}`;
}

/** 从引脚中心到插孔的平滑贝塞尔金属引脚。 */
function pinCurvePath(a: Point, b: Point, i: number): string {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const bend = Math.min(24, Math.max(5, len * 0.16)) * (i % 2 === 0 ? 1 : -1);
  const c1x = a.x + dx * 0.32 + nx * bend;
  const c1y = a.y + dy * 0.32 + ny * bend;
  const c2x = a.x + dx * 0.68 - nx * bend;
  const c2y = a.y + dy * 0.68 - ny * bend;
  return `M ${a.x} ${a.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${b.x} ${b.y}`;
}

function wireCurvePath(a: Point, b: Point): string {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const bend = Math.min(40, Math.max(10, len * 0.1));
  const mx = (a.x + b.x) / 2 + nx * bend;
  const my = (a.y + b.y) / 2 + ny * bend;
  return `M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`;
}

interface ComponentGlyphProps {
  comp: BreadboardComponent;
  points: Point[];
  selected: boolean;
  hovered: boolean;
  draggingPinIndex: number | null;
  onSelect: () => void;
  onHoverChange: (hover: boolean) => void;
  onPinMouseDown: (index: number, e: React.MouseEvent) => void;
  onDelete: () => void;
}

function ComponentGlyph({
  comp,
  points,
  selected,
  hovered,
  draggingPinIndex,
  onSelect,
  onHoverChange,
  onPinMouseDown,
  onDelete,
}: ComponentGlyphProps): React.ReactElement | null {
  const [deleteHover, setDeleteHover] = React.useState(false);
  if (points.length === 0) return null;
  const mid = averagePoint(points);
  const isWire = comp.kind === 'wire';

  const pinCurves = !isWire
    ? points.map((p, i) => {
        const d = pinCurvePath(mid, p, i);
        return (
          <g key={`pincurve-${i}`} pointerEvents="none">
            <path d={d} fill="none" stroke="#475569" strokeWidth={3.4} strokeLinecap="round" />
            <path d={d} fill="none" stroke="#cbd5e1" strokeWidth={1.1} strokeLinecap="round" />
          </g>
        );
      })
    : null;

  let body: React.ReactNode = null;

  if (isWire) {
    const a = points[0];
    const b = points[points.length - 1] ?? points[0];
    const d = wireCurvePath(a, b);
    const wireColor = comp.color ?? '#ef4444';
    body = (
      <g>
        <path d={d} fill="none" stroke="#ffffff" strokeWidth={8} strokeOpacity={0.85} strokeLinecap="round" />
        <path d={d} fill="none" stroke={wireColor} strokeWidth={4.4} strokeLinecap="round" />
        <path d={d} fill="none" stroke="#ffffff" strokeWidth={1} strokeOpacity={0.45} strokeLinecap="round" />
      </g>
    );
  } else if (comp.kind === 'resistor') {
    const dx = points[points.length - 1].x - points[0].x;
    const dy = points[points.length - 1].y - points[0].y;
    const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
    const len = Math.max(34, Math.min(70, Math.hypot(dx, dy) * 0.55));
    const bands = resistorBandColors(comp.value);
    body = (
      <g transform={`translate(${mid.x} ${mid.y}) rotate(${ang})`} data-resistor-bands={bands.join('|')}>
        <rect x={-len / 2} y={-8.5} width={len} height={17} rx={5} fill="#d6b18a" stroke="#7c4a1e" strokeWidth={1.4} />
        <rect x={-len / 2 + 2} y={-6.5} width={len - 4} height={4} rx={2} fill="#f3ddc0" opacity={0.55} />
        {bands.map((c, i) => (
          <rect key={i} x={-len / 2 + len * (0.18 + i * 0.2)} y={-8.5} width={len * 0.055 + 2} height={17} fill={c} />
        ))}
      </g>
    );
  } else if (comp.kind === 'capacitor') {
    const dx = points[points.length - 1].x - points[0].x;
    const dy = points[points.length - 1].y - points[0].y;
    const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
    body = (
      <g transform={`translate(${mid.x} ${mid.y}) rotate(${ang})`}>
        <line x1={-4} y1={-15} x2={-4} y2={15} stroke="#334155" strokeWidth={3.5} strokeLinecap="round" />
        <line x1={4} y1={-15} x2={4} y2={15} stroke="#334155" strokeWidth={3.5} strokeLinecap="round" />
        <line x1={-4} y1={-15} x2={-4} y2={15} stroke="#cbd5e1" strokeWidth={1} />
        <line x1={4} y1={-15} x2={4} y2={15} stroke="#cbd5e1" strokeWidth={1} />
      </g>
    );
  } else if (comp.kind === 'electrolytic') {
    const dx = points[points.length - 1].x - points[0].x;
    const dy = points[points.length - 1].y - points[0].y;
    const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
    // 局部坐标系 -X 指向 pins[0]（正极），+X 指向 pins[1]（负极）
    body = (
      <g transform={`translate(${mid.x} ${mid.y}) rotate(${ang})`}>
        <rect x={-14} y={-10} width={28} height={20} rx={4} fill="#1e3a8a" stroke="#0f172a" strokeWidth={1.3} />
        <rect x={7} y={-8} width={4} height={16} fill="#93c5fd" />
        <text x={-7} y={4} textAnchor="middle" fontSize={12} fontWeight={900} fill="#f8fafc">
          +
        </text>
      </g>
    );
  } else if (comp.kind === 'zener_5v6' || comp.kind === 'zener_6v2') {
    const dx = points[points.length - 1].x - points[0].x;
    const dy = points[points.length - 1].y - points[0].y;
    const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
    body = (
      <g transform={`translate(${mid.x} ${mid.y}) rotate(${ang})`}>
        <polygon points="-12,-11 12,0 -12,11" fill="#334155" stroke="#0f172a" strokeWidth={1.3} />
        <path d="M 12 -12 L 12 12 L 8 9 M 12 -12 L 16 -15" fill="none" stroke="#0f172a" strokeWidth={2.4} />
        <line x1={-15} y1={0} x2={15} y2={0} stroke="#334155" strokeWidth={2} />
      </g>
    );
  } else if (comp.kind === 'bjt_2n3904') {
    body = (
      <g>
        <circle cx={mid.x} cy={mid.y} r={19} fill="#1e293b" stroke="#0f172a" strokeWidth={1.5} />
        <circle cx={mid.x} cy={mid.y} r={14} fill="none" stroke="#475569" strokeWidth={1} />
        <text x={mid.x} y={mid.y + 4} textAnchor="middle" fontSize={10} fontWeight={800} fill="#e2e8f0">
          NPN
        </text>
      </g>
    );
  } else if (comp.kind === 'potentiometer') {
    body = (
      <g>
        <rect x={mid.x - 30} y={mid.y - 22} width={60} height={44} rx={7} fill="#3f3f46" stroke="#18181b" strokeWidth={1.5} />
        <circle cx={mid.x} cy={mid.y - 2} r={13} fill="#a1a1aa" stroke="#27272a" strokeWidth={1.5} />
        <line x1={mid.x} y1={mid.y - 2} x2={mid.x + 9} y2={mid.y - 10} stroke="#27272a" strokeWidth={2} />
        <text x={mid.x} y={mid.y + 19} textAnchor="middle" fontSize={9} fill="#e4e4e7">
          {fmtOhms(comp.value)}
        </text>
      </g>
    );
  } else if (comp.kind === 'opamp_lm324' || comp.kind === 'opamp_tl084') {
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const minX = Math.min(...xs) - 20;
    const maxX = Math.max(...xs) + 20;
    const minY = Math.min(...ys) - 14;
    const maxY = Math.max(...ys) + 14;
    body = (
      <g>
        <rect x={minX} y={minY} width={maxX - minX} height={maxY - minY} rx={8} fill="#1f2937" stroke="#0f172a" strokeWidth={1.5} />
        <text x={(minX + maxX) / 2} y={(minY + maxY) / 2 + 4} textAnchor="middle" fontSize={12} fontWeight={800} fill="#e2e8f0">
          {comp.kind === 'opamp_lm324' ? 'LM324N' : 'TL084'}
        </text>
      </g>
    );
  } else {
    body = <circle cx={mid.x} cy={mid.y} r={12} fill="#334155" />;
  }

  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const deleteBtnX = Math.max(...xs) + 14;
  const deleteBtnY = Math.min(...ys) - 20;

  return (
    <g
      data-component-id={comp.id}
      data-component-kind={comp.kind}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onMouseEnter={() => onHoverChange(true)}
      onMouseLeave={() => onHoverChange(false)}
      style={{ cursor: 'pointer' }}
    >
      {selected && (
        <rect
          x={Math.min(...xs) - 22}
          y={Math.min(...ys) - 22}
          width={Math.max(...xs) - Math.min(...xs) + 44}
          height={Math.max(...ys) - Math.min(...ys) + 44}
          rx={10}
          fill="none"
          stroke="#38bdf8"
          strokeWidth={1.5}
          strokeDasharray="5 4"
          pointerEvents="none"
        />
      )}
      {pinCurves}
      {body}
      {!isWire && (
        <text
          x={mid.x}
          y={Math.min(...ys) - 27}
          textAnchor="middle"
          fontSize={9}
          fontWeight={hovered || selected ? 800 : 600}
          fill={hovered || selected ? '#0f172a' : '#475569'}
          stroke="#f8fafc"
          strokeWidth={2.5}
          paintOrder="stroke"
          pointerEvents="none"
          opacity={hovered || selected ? 1 : 0.78}
        >
          {compactLabelOf(comp)}
        </text>
      )}

      {selected && (
        <g
          data-inline-delete={comp.id}
          role="button"
          aria-label="删除 (Backspace / Delete)"
          onMouseEnter={() => setDeleteHover(true)}
          onMouseLeave={() => setDeleteHover(false)}
          onMouseDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
          }}
          onClick={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onDelete();
          }}
          style={{ cursor: 'pointer' }}
        >
          <title>删除 (Backspace / Delete)</title>
          <circle
            cx={deleteBtnX}
            cy={deleteBtnY}
            r={deleteHover ? 11 : 8.5}
            fill="#dc2626"
            stroke="#ffffff"
            strokeWidth={1.6}
          />
          <text
            x={deleteBtnX}
            y={deleteBtnY + 3.6}
            textAnchor="middle"
            fontSize={deleteHover ? 15 : 13}
            fontWeight={900}
            fill="#ffffff"
            pointerEvents="none"
          >
            ×
          </text>
        </g>
      )}

      {points.map((p, i) => {
        const hot = selected || hovered || draggingPinIndex === i;
        const r = hot ? 8.4 : 5.6;
        return (
          <g
            key={`pin-handle-${i}`}
            data-pin-handle={`${comp.id}:${i}`}
            onMouseDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              onPinMouseDown(i, e);
            }}
            onClick={(e) => e.stopPropagation()}
            style={{ cursor: 'grab' }}
          >
            <circle cx={p.x} cy={p.y} r={r} fill={hot ? '#fde047' : '#fbbf24'} fillOpacity={hot ? 0.95 : 0.72} stroke="#92400e" strokeWidth={1.2} />
            <circle cx={p.x} cy={p.y} r={Math.max(1.8, r - 3.5)} fill="#fff7ed" fillOpacity={0.85} pointerEvents="none" />
            {comp.kind === 'bjt_2n3904' && (
              <text x={p.x + 9} y={p.y - 9} fontSize={9} fontWeight={800} fill="#0f172a" stroke="#f8fafc" strokeWidth={2} paintOrder="stroke" pointerEvents="none">
                {pinLabelOf(comp, i)}
              </text>
            )}
            <title>{`拖拽掰动引脚 ${pinLabelOf(comp, i)}（当前 ${comp.pins[i] ?? '—'}）`}</title>
          </g>
        );
      })}
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* 仪器引线视觉层                                                      */
/* ------------------------------------------------------------------ */

const LEAD_IDS: ProbeTargetId[] = [
  'psu_ch1_pos',
  'psu_ch1_neg',
  'psu_ch2_pos',
  'psu_ch2_neg',
  'psu_earth',
  'awg_ch1_sig',
  'awg_ch1_gnd',
  'osc_ch1_tip',
  'osc_ch1_gnd',
  'osc_ch2_tip',
  'osc_ch2_gnd',
  'dmm_red',
  'dmm_black',
];

const LEAD_META: Record<ProbeTargetId, { label: string; desc: string; color: string }> = {
  psu_ch1_pos: { label: 'PSU CH1+', desc: '电源 CH1 正极夹', color: '#dc2626' },
  psu_ch1_neg: { label: 'PSU CH1−', desc: '电源 CH1 负极夹', color: '#1f2937' },
  psu_ch2_pos: { label: 'PSU CH2+', desc: '电源 CH2 正极夹', color: '#ea580c' },
  psu_ch2_neg: { label: 'PSU CH2−', desc: '电源 CH2 负极夹', color: '#374151' },
  psu_earth: { label: 'PSU GND', desc: '电源接地夹', color: '#16a34a' },
  awg_ch1_sig: { label: 'AWG SIG', desc: '信号源 CH1 信号线', color: '#b45309' },
  awg_ch1_gnd: { label: 'AWG GND', desc: '信号源 CH1 地线', color: '#475569' },
  osc_ch1_tip: { label: 'OSC CH1', desc: '示波器 CH1 探头', color: '#0369a1' },
  osc_ch1_gnd: { label: 'CH1 GND', desc: '示波器 CH1 接地夹', color: '#0f766e' },
  osc_ch2_tip: { label: 'OSC CH2', desc: '示波器 CH2 探头', color: '#6d28d9' },
  osc_ch2_gnd: { label: 'CH2 GND', desc: '示波器 CH2 接地夹', color: '#7e22ce' },
  dmm_red: { label: 'DMM 红', desc: '万用表红表笔', color: '#be123c' },
  dmm_black: { label: 'DMM 黑', desc: '万用表黑表笔', color: '#111827' },
};

interface LeadVisual {
  lead: ProbeTargetId;
  node: string;
  label: string;
  desc: string;
  color: string;
  point: Point;
  anchorX: number;
  anchorY: number;
  fanIndex: number;
  fanCount: number;
  badgeText: string;
  badgeX: number;
  badgeY: number;
  badgeW: number;
}

function leadBadgeWidth(label: string): number {
  let w = 0;
  for (const ch of label) w += /[\u4e00-\u9fff]/.test(ch) ? 12 : 7;
  return Math.max(54, w + 34);
}

function buildLeadVisuals(connections: InstrumentConnections, allocation: RailAllocation): LeadVisual[] {
  const out: LeadVisual[] = [];

  for (const lead of LEAD_IDS) {
    const raw = connections?.[lead];
    if (raw === null || raw === undefined || String(raw).trim() === '') continue;
    const node = normHoleId(String(raw));
    let point: Point | undefined;
    if (isRailId(node)) point = allocation.leadPoints.get(lead);
    if (!point) point = getHolePoints(node)[0];
    if (!point) continue;
    const meta = LEAD_META[lead];
    const badgeText = `${meta.label} · ${node}`;
    out.push({
      lead,
      node,
      label: meta.label,
      desc: meta.desc,
      color: meta.color,
      point,
      anchorX: point.x,
      anchorY: point.y,
      fanIndex: 0,
      fanCount: 1,
      badgeText,
      badgeX: point.x,
      badgeY: point.y,
      badgeW: leadBadgeWidth(badgeText),
    });
  }

  // 同一孔位多个引线：环心 + 徽章做扇形错开
  const groups = new Map<string, LeadVisual[]>();
  for (const v of out) {
    const key = `${Math.round(v.point.x * 10)}/${Math.round(v.point.y * 10)}`;
    const arr = groups.get(key) ?? [];
    arr.push(v);
    groups.set(key, arr);
  }
  for (const arr of groups.values()) {
    arr.forEach((v, i) => {
      v.fanIndex = i;
      v.fanCount = arr.length;
      v.anchorX = v.point.x + (i - (arr.length - 1) / 2) * 5;
      v.anchorY = v.point.y + (i % 2 === 0 ? -2 : 2) * (arr.length > 1 ? 1 : 0);
    });
  }

  // 上方/下方各自分车道排徽章，绝不互相覆盖
  for (const side of ['top', 'bottom'] as const) {
    const list = out.filter((v) => (v.point.y < VIEW_H / 2 ? 'top' : 'bottom') === side);
    list.sort((a, b) => a.point.x - b.point.x || a.lead.localeCompare(b.lead));
    if (list.length === 0) continue;
    const lanes = Math.ceil(list.length / 6);
    const per = Math.ceil(list.length / lanes);
    list.forEach((v, i) => {
      const lane = Math.floor(i / per);
      const posInLane = i % per;
      const slot = (VIEW_W - 40) / per;
      v.badgeX = 20 + slot * (posInLane + 0.5);
      v.badgeY = side === 'top' ? 12 + lane * 18 : VIEW_H - 20 - lane * 18;
    });
  }

  return out;
}

/* ------------------------------------------------------------------ */
/* 工厂 / 自动布点助手                                                */
/* ------------------------------------------------------------------ */

function nextComponentId(kind: ComponentKind, components: BreadboardComponent[]): string {
  let n = 1;
  while (components.some((c) => c.id === `${kind}-new-${n}`)) n += 1;
  return `${kind}-new-${n}`;
}

function makeComponentWithPins(
  kind: Exclude<ComponentKind, 'wire'>,
  pins: string[],
  defaultValue: number | undefined,
  components: BreadboardComponent[],
): BreadboardComponent {
  const base: BreadboardComponent = {
    id: nextComponentId(kind, components),
    kind,
    label: `${KIND_NAME[kind]}`,
    pins: [...pins],
  };
  if (kind === 'resistor') base.value = defaultValue ?? 1000;
  if (kind === 'capacitor' || kind === 'electrolytic') base.value = defaultValue ?? (kind === 'capacitor' ? 100e-9 : 10e-6);
  if (kind === 'potentiometer') base.value = defaultValue ?? 20000;
  if (kind === 'zener_5v6' || kind === 'zener_6v2') base.value = kind === 'zener_5v6' ? 5.6 : 6.2;
  return base;
}

function autoSpanPair(holeId: string): [string, string] | null {
  const m = /^(\d+)([a-j])$/.exec(normHoleId(holeId));
  if (!m) return null;
  const col = Number(m[1]);
  const row = m[2];
  if (col < 1 || col > COLS) return null;
  let start = col;
  let end = col + 4;
  if (end > COLS) {
    end = col;
    start = col - 4;
  }
  if (start < 1) return null;
  return [`${start}${row}`, `${end}${row}`];
}

function autoSpanThree(holeId: string): [string, string, string] | null {
  const m = /^(\d+)([a-j])$/.exec(normHoleId(holeId));
  if (!m) return null;
  const col = Number(m[1]);
  const row = m[2];
  if (col < 1 || col > COLS) return null;
  const start = Math.min(Math.max(1, col), COLS - 4);
  return [`${start}${row}`, `${start + 2}${row}`, `${start + 4}${row}`];
}

function autoSpanOpamp(holeId: string): string[] | null {
  const m = /^(\d+)([a-j])$/.exec(normHoleId(holeId));
  if (!m) return null;
  const col = Number(m[1]);
  const row = m[2];
  if (row !== 'e' || col < 1 || col > COLS) return null;
  const start = Math.min(Math.max(1, col), COLS - 6);
  const out: string[] = [];
  for (let i = 0; i <= 6; i++) out.push(`${start + i}f`);
  for (let i = 6; i >= 0; i--) out.push(`${start + i}e`);
  return out;
}

function autoPinsForDrop(kind: Exclude<ComponentKind, 'wire'>, hole: HoleDef): string[] | null {
  if (kind === 'bjt_2n3904' || kind === 'potentiometer') {
    const t = autoSpanThree(hole.id);
    if (t) return t;
    if (isRailId(hole.id)) {
      const col = Math.min(Math.max(1, Math.round((hole.x - X0) / DX) + 1), COLS);
      const row = hole.y < VIEW_H / 2 ? 'a' : 'j';
      const start = Math.min(Math.max(1, col - 2), COLS - 4);
      return [hole.id, `${start + 2}${row}`, `${start + 4}${row}`];
    }
    return null;
  }
  if (kind === 'opamp_lm324' || kind === 'opamp_tl084') {
    const op = autoSpanOpamp(hole.id);
    if (op) return op;
    if (isRailId(hole.id)) {
      const col = Math.min(Math.max(1, Math.round((hole.x - X0) / DX) + 1), COLS);
      return autoSpanOpamp(`${col}e`);
    }
    return null;
  }
  const p = autoSpanPair(hole.id);
  if (p) return p;
  if (isRailId(hole.id)) {
    const col = Math.min(Math.max(1, Math.round((hole.x - X0) / DX) + 1), COLS);
    const row = hole.y < VIEW_H / 2 ? 'a' : 'j';
    return [hole.id, `${col}${row}`];
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* 小输入组件：引脚孔位编辑 / 电阻阻值编辑                              */
/* ------------------------------------------------------------------ */

function PinHoleInput({
  label,
  value,
  onCommit,
}: {
  label: string;
  value: string;
  onCommit: (next: string) => void;
}): React.ReactElement {
  const [text, setText] = React.useState(value);
  React.useEffect(() => setText(value), [value]);

  const commit = (): void => {
    const n = normHoleId(text);
    if (n === value) {
      setText(value);
      return;
    }
    if (getHolePoints(n).length > 0) onCommit(n);
    else setText(value);
  };

  return (
    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 2, fontSize: 11, color: '#cbd5e1' }}>
      <span style={{ color: '#94a3b8' }}>{label}</span>
      <input
        aria-label={`${label} 孔位`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
            (e.currentTarget as HTMLInputElement).blur();
          }
        }}
        style={{
          width: 46,
          height: 20,
          fontSize: 11,
          textAlign: 'center',
          color: '#e2e8f0',
          background: '#1e293b',
          border: '1px solid #475569',
          borderRadius: 4,
          padding: 0,
        }}
      />
    </label>
  );
}

type OhmUnit = 'Ω' | 'kΩ' | 'MΩ';
const OHM_UNIT_FACTOR: Record<OhmUnit, number> = { Ω: 1, kΩ: 1000, MΩ: 1000000 };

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

function unitForValue(v: number): OhmUnit {
  if (v >= 1e6) return 'MΩ';
  if (v >= 1000) return 'kΩ';
  return 'Ω';
}

function formatForUnit(v: number, u: OhmUnit): string {
  return String(Number((v / OHM_UNIT_FACTOR[u]).toPrecision(6)));
}

function ResistorValueEditor({
  value,
  onChange,
}: {
  value: number;
  onChange: (next: number) => void;
}): React.ReactElement {
  const [unit, setUnit] = React.useState<OhmUnit>(() => unitForValue(value));
  const [text, setText] = React.useState(() => formatForUnit(value, unitForValue(value)));

  const commit = (nextText: string, u: OhmUnit): void => {
    const n = parseResistanceInput(nextText, u);
    if (n !== null) onChange(n);
  };

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
      <span style={{ fontSize: 11, color: '#94a3b8' }}>阻值</span>
      <input
        aria-label="阻值"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          commit(e.target.value, unit);
        }}
        onBlur={() => commit(text, unit)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit(text, unit);
          }
        }}
        style={{
          width: 62,
          height: 22,
          fontSize: 12,
          textAlign: 'right',
          color: '#fde68a',
          background: '#1e293b',
          border: '1px solid #475569',
          borderRadius: 4,
          padding: '0 3px',
        }}
      />
      <select
        aria-label="阻值单位"
        value={unit}
        onChange={(e) => {
          const nu = e.target.value as OhmUnit;
          const n = parseResistanceInput(text, unit);
          setUnit(nu);
          if (n !== null) setText(formatForUnit(n, nu));
        }}
        style={{ height: 22, fontSize: 11, color: '#e2e8f0', background: '#1e293b', border: '1px solid #475569', borderRadius: 4 }}
      >
        <option value="Ω">Ω</option>
        <option value="kΩ">kΩ</option>
        <option value="MΩ">MΩ</option>
      </select>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* 主组件                                                              */
/* ------------------------------------------------------------------ */

export const BreadboardView: React.FC<BreadboardViewProps> = ({
  components,
  connections,
  activeLead,
  activeTool,
  selectedCompId,
  dcNodes,
  onSelectComp,
  onAddComponent,
  onUpdateComponent,
  onDeleteComponent,
  onAttachLeadToNode,
  onDisconnectLead,
  onCancelActiveLead,
}) => {
  const svgRef = React.useRef<SVGSVGElement | null>(null);
  const suppressClickRef = React.useRef(false);
  const leadHoverTimer = React.useRef<number | null>(null);

  const [hoverHole, setHoverHole] = React.useState<HoleDef | null>(null);
  const [pendingWire, setPendingWire] = React.useState<{ holeId: string; x: number; y: number } | null>(null);
  const [pendingTwoPin, setPendingTwoPin] = React.useState<{ anchor: string; id?: string } | null>(null);
  const [pointer, setPointer] = React.useState<Point | null>(null);
  const [dropTarget, setDropTarget] = React.useState<HoleDef | null>(null);
  const [pinDrag, setPinDrag] = React.useState<{ compId: string; pinIndex: number; pointer: Point } | null>(null);
  const [hoveredCompId, setHoveredCompId] = React.useState<string | null>(null);
  const [suppressedLead, setSuppressedLead] = React.useState<ProbeTargetId | null>(null);
  const [leadLabelMode, setLeadLabelMode] = React.useState<'hover' | 'always'>('hover');
  const [hoveredLead, setHoveredLead] = React.useState<ProbeTargetId | null>(null);
  const [leadLabelOffsets, setLeadLabelOffsets] = React.useState<Record<string, { dx: number; dy: number }>>({});
  const [leadLabelDrag, setLeadLabelDrag] = React.useState<{
    lead: ProbeTargetId;
    start: Point;
    origDx: number;
    origDy: number;
    dx: number;
    dy: number;
  } | null>(null);
  const [leadDrag, setLeadDrag] = React.useState<{ lead: ProbeTargetId; origin: Point; pointer: Point } | null>(null);
  const [dragPreview, setDragPreview] = React.useState<{
    kind: Exclude<ComponentKind, 'wire'>;
    defaultValue?: number;
    holeUid: string;
    pins: string[];
    points: Point[];
  } | null>(null);

  const effectiveActiveLead = activeLead !== null && suppressedLead !== activeLead ? activeLead : null;

  const toolSignature =
    activeTool.type === 'wire'
      ? `wire:${activeTool.color}`
      : activeTool.type === 'place'
        ? `place:${activeTool.kind}:${activeTool.defaultValue ?? ''}`
        : 'select';

  React.useEffect(() => {
    setPendingWire(null);
    setPendingTwoPin(null);
    setPinDrag(null);
    setPointer(null);
  }, [toolSignature]);

  React.useEffect(() => {
    setSuppressedLead(null);
  }, [activeLead]);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      setPendingWire(null);
      setPendingTwoPin(null);
      setPinDrag(null);
      setPointer(null);
      if (activeLead !== null) {
        setSuppressedLead(activeLead);
        onCancelActiveLead?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeLead, onCancelActiveLead]);

  // 全局键盘删除：选中元件/杜邦线后按 Backspace / Delete（输入框内不触发）。
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key !== 'Backspace' && e.key !== 'Delete') return;
      if (selectedCompId === null) return;
      const active = document.activeElement as HTMLElement | null;
      const tag = active?.tagName?.toUpperCase() ?? '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || active?.isContentEditable) return;
      e.preventDefault();
      onDeleteComponent(selectedCompId);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedCompId, onDeleteComponent]);

  const railAllocation = React.useMemo(
    () => computeRailAllocation(components, connections),
    [components, connections],
  );

  const pinPointsById = React.useMemo(() => {
    const map = new Map<string, Point[] | null>();
    for (const comp of components) map.set(comp.id, componentPinPoints(comp, railAllocation));
    return map;
  }, [components, railAllocation]);

  const leadVisuals = React.useMemo(
    () => buildLeadVisuals(connections, railAllocation),
    [connections, railAllocation],
  );

  const clientToSvg = (clientX: number, clientY: number): Point => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    return {
      x: ((clientX - rect.left) * VIEW_W) / rect.width,
      y: ((clientY - rect.top) * VIEW_H) / rect.height,
    };
  };

  // 引脚拖拽：window 级监听保证鼠标移出 SVG 后仍能吸附松手
  const pinDragActive = pinDrag !== null;
  React.useEffect(() => {
    if (!pinDragActive) return;
    const onMove = (ev: MouseEvent): void => {
      const p = clientToSvg(ev.clientX, ev.clientY);
      setPinDrag((prev) => (prev ? { ...prev, pointer: p } : prev));
    };
    const onUp = (ev: MouseEvent): void => {
      const p = clientToSvg(ev.clientX, ev.clientY);
      const target = nearestHoleDef(p);
      setPinDrag((prev) => {
        if (!prev) return null;
        const comp = components.find((c) => c.id === prev.compId);
        if (comp && target) {
          const next = [...comp.pins];
          next[prev.pinIndex] = target.id;
          if (next[prev.pinIndex] !== comp.pins[prev.pinIndex]) {
            onUpdateComponent(comp.id, { pins: next });
          }
        }
        return null;
      });
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [pinDragActive, components, onUpdateComponent]);

  // 拖动探头标示卡片：按 leadId 记录 { dx, dy } 自定义偏移。
  React.useEffect(() => {
    if (!leadLabelDrag) return;
    const onMove = (ev: MouseEvent): void => {
      const p = clientToSvg(ev.clientX, ev.clientY);
      setLeadLabelDrag((prev) =>
        prev
          ? { ...prev, dx: prev.origDx + (p.x - prev.start.x), dy: prev.origDy + (p.y - prev.start.y) }
          : prev,
      );
    };
    const onUp = (): void => {
      setLeadLabelOffsets((prev) => ({ ...prev, [leadLabelDrag.lead]: { dx: leadLabelDrag.dx, dy: leadLabelDrag.dy } }));
      setLeadLabelDrag(null);
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [leadLabelDrag]);

  // 拖动已插上的仪器探头圆环：实时吸附孔位，松手改插到目标孔。
  React.useEffect(() => {
    if (!leadDrag) return;
    const onMove = (ev: MouseEvent): void => {
      const p = clientToSvg(ev.clientX, ev.clientY);
      setLeadDrag((prev) => (prev ? { ...prev, pointer: p } : prev));
    };
    const onUp = (ev: MouseEvent): void => {
      const p = clientToSvg(ev.clientX, ev.clientY);
      const target = nearestHoleDef(p);
      if (target) onAttachLeadToNode(leadDrag.lead, target.id);
      setLeadDrag(null);
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [leadDrag, onAttachLeadToNode]);

  const handleHoleClick = (hole: HoleDef): void => {
    if (suppressClickRef.current) return;

    if (effectiveActiveLead !== null) {
      onAttachLeadToNode(effectiveActiveLead, hole.id);
      return;
    }

    if (activeTool.type === 'wire') {
      if (pendingWire === null) {
        setPendingWire({ holeId: hole.id, x: hole.x, y: hole.y });
        setPointer({ x: hole.x, y: hole.y });
        return;
      }
      if (pendingWire.holeId === hole.id) {
        setPendingWire(null);
        setPointer(null);
        return;
      }
      const wire: BreadboardComponent = {
        id: nextComponentId('wire', components),
        kind: 'wire',
        label: '杜邦线',
        pins: [pendingWire.holeId, hole.id],
        color: activeTool.color,
      };
      onAddComponent(wire);
      setPendingWire(null);
      setPointer(null);
      return;
    }

    if (activeTool.type === 'place') {
      const kind = activeTool.kind;
      const dv = activeTool.defaultValue;
      if (kind === 'bjt_2n3904' || kind === 'potentiometer') {
        const triple = autoSpanThree(hole.id);
        if (!triple) return;
        onAddComponent(makeComponentWithPins(kind, triple, dv, components));
        setPendingTwoPin({ anchor: hole.id, id: components[components.length - 1]?.id });
        return;
      }
      if (kind === 'opamp_lm324' || kind === 'opamp_tl084') {
        const pins14 = autoSpanOpamp(hole.id);
        if (!pins14) return;
        onAddComponent(makeComponentWithPins(kind, pins14, dv, components));
        return;
      }
      const pair = autoSpanPair(hole.id);
      if (!pair) return;
      const comp = makeComponentWithPins(kind, pair, dv, components);
      onAddComponent(comp);
      setPendingTwoPin({ anchor: hole.id, id: comp.id });
      return;
    }

    if (pendingTwoPin !== null) {
      setPendingTwoPin(null);
      return;
    }

    onSelectComp(null);
  };

  const handleDragOver = (e: React.DragEvent): void => {
    e.preventDefault();
    const pt = clientToSvg(e.clientX, e.clientY);
    const hole = nearestHoleDef(pt);
    setDropTarget(hole);
    const payload = getDraggingComponent();
    if (!payload || !hole) {
      setDragPreview(null);
      return;
    }
    const pins = autoPinsForDrop(payload.kind, hole);
    if (!pins) {
      setDragPreview(null);
      return;
    }
    const previewComp: BreadboardComponent = {
      id: '__drag-preview__',
      kind: payload.kind,
      label: '',
      pins,
      value: payload.defaultValue,
    };
    const points = componentPinPoints(previewComp, railAllocation);
    if (!points) {
      setDragPreview(null);
      return;
    }
    setDragPreview((prev) =>
      prev && prev.holeUid === hole.uid && prev.kind === payload.kind && prev.defaultValue === payload.defaultValue
        ? prev
        : { kind: payload.kind, defaultValue: payload.defaultValue, holeUid: hole.uid, pins, points },
    );
  };

  const handleDragLeave = (e: React.DragEvent): void => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setDropTarget(null);
      setDragPreview(null);
    }
  };

  const handleDrop = (e: React.DragEvent): void => {
    e.preventDefault();
    setDropTarget(null);
    setDragPreview(null);
    const raw = e.dataTransfer.getData('application/x-analog-comp');
    const modulePayload = getDraggingComponent();
    let payload: { kind?: string; defaultValue?: number } | null = modulePayload
      ? { kind: modulePayload.kind, defaultValue: modulePayload.defaultValue }
      : null;
    if (payload === null && raw) {
      try {
        payload = JSON.parse(raw) as { kind?: string; defaultValue?: number };
      } catch {
        payload = null;
      }
    }
    setDraggingComponent(null);
    if (!payload || typeof payload.kind !== 'string') return;
    const kind = payload.kind as ComponentKind;
    const allowed: ComponentKind[] = [
      'resistor',
      'potentiometer',
      'capacitor',
      'electrolytic',
      'bjt_2n3904',
      'opamp_lm324',
      'opamp_tl084',
      'zener_5v6',
      'zener_6v2',
    ];
    if (!allowed.includes(kind)) return;
    const previewHole = dragPreview ? HOLE_DEFS.find((h) => h.uid === dragPreview.holeUid) : undefined;
    const hole = previewHole ?? nearestHoleDef(clientToSvg(e.clientX, e.clientY));
    const pins = autoPinsForDrop(kind as Exclude<ComponentKind, 'wire'>, hole);
    if (!pins) return;
    onAddComponent(makeComponentWithPins(kind as Exclude<ComponentKind, 'wire'>, pins, payload.defaultValue, components));
    // 注意：不调用 onSelectTool —— 放完立即回到/保持连线模式
  };

  const handleContextMenu = (e: React.MouseEvent): void => {
    if (pendingWire !== null || pendingTwoPin !== null || pinDrag !== null) {
      e.preventDefault();
      setPendingWire(null);
      setPendingTwoPin(null);
      setPinDrag(null);
      setPointer(null);
    }
  };

  const hoverGroup = hoverHole?.group ?? null;
  const pendingAnchor = pendingWire
    ? (HOLE_DEFS.find((h) => h.x === pendingWire.x && h.y === pendingWire.y) ?? null)
    : null;

  const selectedComp = selectedCompId ? components.find((c) => c.id === selectedCompId) ?? null : null;

  const pinDragComp = pinDrag ? components.find((c) => c.id === pinDrag.compId) ?? null : null;
  const pinDragTargetHole = pinDrag ? nearestHoleDef(pinDrag.pointer) : null;
  const pinDragCompPoints = pinDrag && pinDragComp ? pinPointsById.get(pinDragComp.id) ?? null : null;
  const leadDragTargetHole = leadDrag ? nearestHoleDef(leadDrag.pointer) : null;
  const showLeadLabel = (lead: ProbeTargetId): void => {
    if (leadHoverTimer.current !== null) {
      window.clearTimeout(leadHoverTimer.current);
      leadHoverTimer.current = null;
    }
    setHoveredLead(lead);
  };
  const scheduleHideLeadLabel = (lead: ProbeTargetId): void => {
    if (leadHoverTimer.current !== null) window.clearTimeout(leadHoverTimer.current);
    leadHoverTimer.current = window.setTimeout(() => {
      setHoveredLead((prev) => (prev === lead ? null : prev));
      leadHoverTimer.current = null;
    }, 160);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '100%' }}>
      <div
        data-breadboard-toolbar=""
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6, fontSize: 11, color: '#475569' }}
      >
        <span style={{ fontWeight: 700 }}>探头标示：</span>
        <div
          role="group"
          aria-label="探头标示：悬停显示 / 常驻显示"
          style={{ display: 'inline-flex', border: '1px solid #cbd5e1', borderRadius: 6, overflow: 'hidden' }}
        >
          <button
            type="button"
            data-lead-label-mode="hover"
            aria-pressed={leadLabelMode === 'hover'}
            onClick={() => setLeadLabelMode('hover')}
            title="探头标示默认悬停显示，不遮挡孔位"
            style={{
              padding: '2px 8px',
              border: 'none',
              fontSize: 11,
              cursor: 'pointer',
              background: leadLabelMode === 'hover' ? '#0369a1' : '#f8fafc',
              color: leadLabelMode === 'hover' ? '#ffffff' : '#475569',
              fontWeight: leadLabelMode === 'hover' ? 700 : 500,
            }}
          >
            悬停显示
          </button>
          <button
            type="button"
            data-lead-label-mode="always"
            aria-pressed={leadLabelMode === 'always'}
            onClick={() => setLeadLabelMode('always')}
            title="常驻显示所有已接探头的标示卡片（可拖动）"
            style={{
              padding: '2px 8px',
              border: 'none',
              borderLeft: '1px solid #cbd5e1',
              fontSize: 11,
              cursor: 'pointer',
              background: leadLabelMode === 'always' ? '#0369a1' : '#f8fafc',
              color: leadLabelMode === 'always' ? '#ffffff' : '#475569',
              fontWeight: leadLabelMode === 'always' ? 700 : 500,
            }}
          >
            常驻显示
          </button>
        </div>
      </div>

      {effectiveActiveLead !== null && (
        <div
          data-active-lead-banner=""
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '8px 14px',
            borderRadius: 8,
            border: `2px solid ${LEAD_META[effectiveActiveLead].color}`,
            background: `linear-gradient(90deg, ${LEAD_META[effectiveActiveLead].color} 0%, #111827 120%)`,
            color: '#ffffff',
            fontWeight: 700,
            fontSize: 14,
            boxShadow: '0 2px 10px rgba(0,0,0,.35)',
          }}
        >
          <span style={{ fontSize: 18 }}>●</span>
          <span>
            正在接：{LEAD_META[effectiveActiveLead].desc}（{LEAD_META[effectiveActiveLead].label}）
          </span>
          <span style={{ marginLeft: 'auto', fontSize: 12, fontWeight: 600 }}>
            点击面包板任意孔位完成挂接 · 按 Esc 取消
          </span>
        </div>
      )}

      <ZoomPanViewport>
      <div
        style={{ position: 'relative', width: '100%', maxWidth: 860, margin: '0 auto', padding: '4px 0' }}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onContextMenu={handleContextMenu}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          width="100%"
          role="img"
          aria-label="30 列 400 孔面包板"
          style={{ display: 'block', width: '100%', height: 'auto', userSelect: 'none' }}
          onClick={() => {
            if (suppressClickRef.current) return;
            if (pendingWire !== null || pendingTwoPin !== null) {
              setPendingWire(null);
              setPendingTwoPin(null);
              return;
            }
            onSelectComp(null);
          }}
          onMouseMove={(e) => {
            if (pendingWire !== null || pinDrag !== null) {
              setPointer(clientToSvg(e.clientX, e.clientY));
            }
          }}
          onDragOver={(e) => {
            handleDragOver(e);
            e.stopPropagation();
          }}
          onDrop={(e) => {
            handleDrop(e);
            e.stopPropagation();
          }}
          onDragLeave={handleDragLeave}
        >
          <defs>
            <linearGradient id="bb-abs" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fbfaf3" />
              <stop offset="45%" stopColor="#efecdf" />
              <stop offset="100%" stopColor="#dcd8c7" />
            </linearGradient>
            <linearGradient id="bb-hole-recess" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#c9c5b2" />
              <stop offset="100%" stopColor="#f1eee0" />
            </linearGradient>
            <radialGradient id="bb-hole-metal" cx="50%" cy="50%" r="60%">
              <stop offset="0%" stopColor="#1f2937" />
              <stop offset="70%" stopColor="#0b0f14" />
              <stop offset="100%" stopColor="#334155" />
            </radialGradient>
            <pattern id="bb-grain" width="26" height="26" patternUnits="userSpaceOnUse">
              <circle cx="4" cy="5" r="0.8" fill="#c8c4b2" opacity="0.35" />
              <circle cx="17" cy="18" r="0.7" fill="#ffffff" opacity="0.4" />
            </pattern>
          </defs>

          {/* 浅灰白 ABS 塑料底板 */}
          <rect x={8} y={4} width={VIEW_W - 16} height={VIEW_H - 8} rx={18} fill="url(#bb-abs)" stroke="#a8a38f" strokeWidth={1.8} />
          <rect x={8} y={4} width={VIEW_W - 16} height={VIEW_H - 8} rx={18} fill="url(#bb-grain)" />
          <rect x={14} y={10} width={VIEW_W - 28} height={VIEW_H - 20} rx={14} fill="none" stroke="#ffffff" strokeOpacity={0.55} strokeWidth={1.2} />

          {/* 4 条电源轨：5 组 × 5 孔 = 25 孔，外侧红 + / 蓝 − 长标线 */}
          {RAIL_DEFS.map((rail) => (
            <g key={`rail-${rail.id}`} data-rail={rail.id}>
              <rect
                x={RAIL_BAND_X0}
                y={rail.y - 16}
                width={RAIL_BAND_X1 - RAIL_BAND_X0}
                height={32}
                rx={9}
                fill={rail.bg}
                stroke={rail.color}
                strokeOpacity={0.4}
                strokeWidth={1}
              />
              <line x1={RAIL_LINE_X0} y1={rail.y - 14} x2={RAIL_LINE_X1} y2={rail.y - 14} stroke={rail.color} strokeWidth={2.5} />
              <line x1={RAIL_LINE_X0} y1={rail.y + 14} x2={RAIL_LINE_X1} y2={rail.y + 14} stroke={rail.color} strokeWidth={2.5} />
              <text x={50} y={rail.y + 6} fontSize={22} fontWeight={900} fill={rail.color}>
                {rail.sign}
              </text>
              <text x={1070} y={rail.y + 6} textAnchor="end" fontSize={22} fontWeight={900} fill={rail.color}>
                {rail.sign}
              </text>
              <text x={20} y={rail.y + 4} fontSize={9} fontWeight={700} fill={rail.color} opacity={0.9}>
                {rail.id}
              </text>
            </g>
          ))}

          {/* 列号：1,5,10,15,20,25,30 */}
          {[1, 5, 10, 15, 20, 25, 30].map((n) => (
            <text
              key={`colnum-${n}`}
              x={X0 + (n - 1) * DX}
              y={136}
              textAnchor="middle"
              fontSize={11}
              fontWeight={700}
              fill="#57534e"
            >
              {n}
            </text>
          ))}

          {/* 上排 a-e / 下排 f-j 行标 */}
          {TOP_ROWS.map((r) => (
            <g key={`rowlabel-${r}`}>
              <text x={X0 - 26} y={ROW_Y[r] + 4} textAnchor="middle" fontSize={13} fontWeight={800} fill="#44403c">
                {r}
              </text>
              <text x={X0 + (COLS - 1) * DX + 26} y={ROW_Y[r] + 4} textAnchor="middle" fontSize={13} fontWeight={800} fill="#44403c">
                {r}
              </text>
            </g>
          ))}
          {BOTTOM_ROWS.map((r) => (
            <g key={`rowlabel-${r}`}>
              <text x={X0 - 26} y={ROW_Y[r] + 4} textAnchor="middle" fontSize={13} fontWeight={800} fill="#44403c">
                {r}
              </text>
              <text x={X0 + (COLS - 1) * DX + 26} y={ROW_Y[r] + 4} textAnchor="middle" fontSize={13} fontWeight={800} fill="#44403c">
                {r}
              </text>
            </g>
          ))}

          {/* 中间深槽凹沟（上下不导通） */}
          <rect x={70} y={278} width={980} height={43} rx={10} fill="#c9c5b1" stroke="#a6a18d" strokeWidth={1.2} />
          <line x1={84} y1={284} x2={1036} y2={284} stroke="#ffffff" strokeOpacity={0.55} strokeWidth={1.2} />
          <line x1={84} y1={315} x2={1036} y2={315} stroke="#857f69" strokeOpacity={0.65} strokeWidth={1.2} />
          <text x={VIEW_W / 2} y={303} textAnchor="middle" fontSize={10} fill="#6d6752" letterSpacing={1}>
            中间深槽凹沟 · 上下不导通
          </text>

          {/* 400 个孔 */}
          {HOLE_DEFS.map((h) => {
            const isDragPreviewHole = dragPreview ? dragPreview.pins.includes(h.id) : false;
            const isLeadDragHole = leadDragTargetHole?.uid === h.uid;
            const isHot = hoverGroup === h.group || dropTarget?.uid === h.uid || isDragPreviewHole || isLeadDragHole;
            const isAnchor =
              pendingAnchor !== null && pendingAnchor.x === h.x && pendingAnchor.y === h.y
                ? true
                : pendingWire !== null && pendingWire.holeId === h.id && pendingWire.x === h.x && pendingWire.y === h.y;
            return (
              <g
                key={h.uid}
                data-hole-id={h.id}
                data-hole-index={h.index ?? ''}
                data-hole-uid={h.uid}
                onClick={(e) => {
                  e.stopPropagation();
                  handleHoleClick(h);
                }}
                onMouseEnter={() => setHoverHole(h)}
                onMouseLeave={() => setHoverHole((prev) => (prev?.uid === h.uid ? null : prev))}
                style={{ cursor: 'crosshair' }}
              >
                <rect x={h.x - 11} y={h.y - 11} width={22} height={22} fill="transparent" />
                {isHot && <rect x={h.x - 10} y={h.y - 10} width={20} height={20} rx={5} fill="#fbbf24" fillOpacity={0.32} stroke="#f59e0b" strokeWidth={1.6} />}
                <rect x={h.x - 8.2} y={h.y - 8.2} width={16.4} height={16.4} rx={4} fill="url(#bb-hole-recess)" stroke="#aaa58f" strokeWidth={0.8} />
                <rect x={h.x - 6.6} y={h.y - 6.6} width={13.2} height={13.2} rx={3} fill="url(#bb-hole-metal)" />
                <rect x={h.x - 5.1} y={h.y - 5.1} width={10.2} height={10.2} rx={2.2} fill="#05080c" />
                <path
                  d={`M ${h.x - 4.4} ${h.y + 4.4} Q ${h.x} ${h.y + 7} ${h.x + 4.4} ${h.y + 4.4}`}
                  stroke="#94a3b8"
                  strokeWidth={1.1}
                  fill="none"
                  opacity={0.8}
                />
                <path d={`M ${h.x - 4.2} ${h.y - 4.8} L ${h.x + 4.2} ${h.y - 4.8}`} stroke="#6b7280" strokeWidth={0.7} opacity={0.7} />
                {isAnchor && (
                  <circle cx={h.x} cy={h.y} r={10} fill="none" stroke="#facc15" strokeWidth={3}>
                    <animate attributeName="r" values="8;13;8" dur="1.1s" repeatCount="indefinite" />
                    <animate attributeName="opacity" values="1;0.3;1" dur="1.1s" repeatCount="indefinite" />
                  </circle>
                )}
                {dropTarget?.uid === h.uid && (
                  <circle cx={h.x} cy={h.y} r={13} fill="none" stroke="#22d3ee" strokeWidth={2.7} strokeDasharray="3 3" pointerEvents="none" />
                )}
                {isDragPreviewHole && (
                  <rect
                    x={h.x - 9}
                    y={h.y - 9}
                    width={18}
                    height={18}
                    rx={5}
                    fill="#22d3ee"
                    fillOpacity={0.25}
                    stroke="#0891b2"
                    strokeWidth={2.2}
                    strokeDasharray="3 2"
                    pointerEvents="none"
                  />
                )}
                {isLeadDragHole && (
                  <circle cx={h.x} cy={h.y} r={12} fill="#a855f7" fillOpacity={0.2} stroke="#7c3aed" strokeWidth={2.4} strokeDasharray="3 2" pointerEvents="none" />
                )}
                <title>{h.index !== undefined ? `${h.id} 电源轨 #${h.index + 1}` : h.id}</title>
              </g>
            );
          })}

          {/* 元件 + 动态贝塞尔引脚 + 引脚拖拽手柄 */}
          {components.map((comp) => {
            const pts = pinPointsById.get(comp.id) ?? null;
            if (!pts) return null;
            return (
              <ComponentGlyph
                key={comp.id}
                comp={comp}
                points={pts}
                selected={comp.id === selectedCompId}
                hovered={hoveredCompId === comp.id}
                draggingPinIndex={pinDrag?.compId === comp.id ? pinDrag.pinIndex : null}
                onSelect={() => onSelectComp(comp.id)}
                onHoverChange={(h) => setHoveredCompId(h ? comp.id : (prev) => (prev === comp.id ? null : prev))}
                onPinMouseDown={(i) => {
                  onSelectComp(comp.id);
                  setPinDrag({ compId: comp.id, pinIndex: i, pointer: pts[i] ?? { x: 0, y: 0 } });
                }}
                onDelete={() => onDeleteComponent(comp.id)}
              />
            );
          })}

          {/* 拖入元件实时 Ghost 预览：半透明虚线轮廓 + 全部目标孔位高亮 */}
          {dragPreview && dragPreview.points.length > 0 && (() => {
            const pxs = dragPreview.points.map((p) => p.x);
            const pys = dragPreview.points.map((p) => p.y);
            const previewComp: BreadboardComponent = {
              id: '__drag-preview__',
              kind: dragPreview.kind,
              label: '',
              pins: dragPreview.pins,
              value: dragPreview.defaultValue,
            };
            return (
              <g data-drag-preview={dragPreview.kind} data-drag-preview-hole={dragPreview.holeUid} pointerEvents="none" opacity={0.62}>
                <rect
                  x={Math.min(...pxs) - 20}
                  y={Math.min(...pys) - 20}
                  width={Math.max(...pxs) - Math.min(...pxs) + 40}
                  height={Math.max(...pys) - Math.min(...pys) + 40}
                  rx={12}
                  fill="#38bdf8"
                  fillOpacity={0.08}
                  stroke="#0284c7"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                />
                <ComponentGlyph
                  comp={previewComp}
                  points={dragPreview.points}
                  selected={false}
                  hovered={true}
                  draggingPinIndex={null}
                  onSelect={() => undefined}
                  onHoverChange={() => undefined}
                  onPinMouseDown={() => undefined}
                  onDelete={() => undefined}
                />
              </g>
            );
          })()}

          {/* 引脚拖拽实时预览：金属引脚吸附到最近孔位 */}
          {pinDrag && pinDragTargetHole && pinDragCompPoints && pinDragComp && (
            <g pointerEvents="none">
              <line
                x1={pinDragCompPoints[pinDrag.pinIndex]?.x ?? pinDrag.pointer.x}
                y1={pinDragCompPoints[pinDrag.pinIndex]?.y ?? pinDrag.pointer.y}
                x2={pinDragTargetHole.x}
                y2={pinDragTargetHole.y}
                stroke="#f59e0b"
                strokeWidth={3}
                strokeDasharray="5 4"
              />
              <circle cx={pinDragTargetHole.x} cy={pinDragTargetHole.y} r={11} fill="#fde047" fillOpacity={0.25} stroke="#f59e0b" strokeWidth={2.4} />
            </g>
          )}

          {/* 连线模式：起点到鼠标的虚线预览 */}
          {pendingWire !== null && pointer !== null && (
            <g pointerEvents="none">
              <line
                x1={pendingWire.x}
                y1={pendingWire.y}
                x2={pointer.x}
                y2={pointer.y}
                stroke={activeTool.type === 'wire' ? activeTool.color : '#facc15'}
                strokeWidth={2.5}
                strokeDasharray="7 5"
              />
              <circle cx={pointer.x} cy={pointer.y} r={5} fill={activeTool.type === 'wire' ? activeTool.color : '#facc15'} opacity={0.65} />
            </g>
          )}

          {/* activeLead 悬停：半透明探头插针预览 */}
          {effectiveActiveLead !== null && hoverHole !== null && (
            <g pointerEvents="none" opacity={0.72}>
              <line
                x1={hoverHole.x + 18}
                y1={hoverHole.y - 20}
                x2={hoverHole.x}
                y2={hoverHole.y}
                stroke={LEAD_META[effectiveActiveLead].color}
                strokeWidth={5}
                strokeOpacity={0.5}
              />
              <line
                x1={hoverHole.x + 18}
                y1={hoverHole.y - 20}
                x2={hoverHole.x}
                y2={hoverHole.y}
                stroke="#ffffff"
                strokeWidth={1.4}
              />
              <circle cx={hoverHole.x} cy={hoverHole.y} r={9} fill="none" stroke={LEAD_META[effectiveActiveLead].color} strokeWidth={2} strokeDasharray="3 2" />
              <text x={hoverHole.x + 22} y={hoverHole.y - 22} fontSize={10} fontWeight={700} fill={LEAD_META[effectiveActiveLead].color} stroke="#fff" strokeWidth={2.5} paintOrder="stroke">
                探头插针预览 · {LEAD_META[effectiveActiveLead].label}
              </text>
            </g>
          )}

          {/* 拖动仪器探头：彩色虚线 + 吸附目标孔位高亮 */}
          {leadDrag && (
            <g data-lead-drag-preview={leadDrag.lead} pointerEvents="none">
              <line
                x1={leadDrag.origin.x}
                y1={leadDrag.origin.y}
                x2={leadDrag.pointer.x}
                y2={leadDrag.pointer.y}
                stroke={LEAD_META[leadDrag.lead].color}
                strokeWidth={3.5}
                strokeDasharray="7 5"
              />
              {leadDragTargetHole && (
                <>
                  <circle
                    cx={leadDragTargetHole.x}
                    cy={leadDragTargetHole.y}
                    r={13}
                    fill="#a855f7"
                    fillOpacity={0.18}
                    stroke="#7c3aed"
                    strokeWidth={2.6}
                    strokeDasharray="3 2"
                  />
                  <circle cx={leadDragTargetHole.x} cy={leadDragTargetHole.y} r={4} fill={LEAD_META[leadDrag.lead].color} />
                  <text
                    x={leadDragTargetHole.x + 16}
                    y={leadDragTargetHole.y - 16}
                    fontSize={10}
                    fontWeight={800}
                    fill="#6d28d9"
                    stroke="#ffffff"
                    strokeWidth={2.5}
                    paintOrder="stroke"
                  >
                    {leadDragTargetHole.id}
                  </text>
                </>
              )}
            </g>
          )}

          {/* 仪器引线：发光插针环 + 彩色弧形引线 + 胶囊徽章（× 可断开） */}
          {leadVisuals.map((lv) => {
            const offset = leadLabelOffsets[lv.lead] ?? { dx: 0, dy: 0 };
            const badgeX = lv.badgeX + offset.dx;
            const badgeY = lv.badgeY + offset.dy;
            const top = badgeY < VIEW_H / 2;
            const edgeY = badgeY + (top ? 9 : -9);
            const d = `M ${lv.anchorX} ${lv.anchorY} C ${lv.anchorX} ${(lv.anchorY + edgeY) / 2}, ${badgeX} ${edgeY}, ${badgeX} ${edgeY}`;
            // 只有该探头的标示卡片可见时才绘制弧形引线与胶囊卡片：
            // 常驻显示 / 悬停该探头 / 正拖动该探头或卡片。
            const showProbeLabels =
              leadLabelMode === 'always' ||
              hoveredLead === lv.lead ||
              leadLabelDrag?.lead === lv.lead ||
              leadDrag?.lead === lv.lead;
            return (
              <g
                key={`leadv-${lv.lead}`}
                data-lead-overlay={lv.lead}
                onMouseEnter={() => showLeadLabel(lv.lead)}
                onMouseLeave={() => scheduleHideLeadLabel(lv.lead)}
              >
                {showProbeLabels && (
                  <>
                    <path d={d} fill="none" stroke="#ffffff" strokeWidth={5.5} strokeOpacity={0.8} pointerEvents="none" />
                    <path d={d} fill="none" stroke={lv.color} strokeWidth={2.5} pointerEvents="none" />
                  </>
                )}
                <circle cx={lv.anchorX} cy={lv.anchorY} r={11} fill={lv.color} fillOpacity={0.16} pointerEvents="none" />
                <circle cx={lv.anchorX} cy={lv.anchorY} r={8.8} fill="none" stroke="#ffffff" strokeWidth={3.8} pointerEvents="none" />
                <circle cx={lv.anchorX} cy={lv.anchorY} r={7.8} fill="none" stroke={lv.color} strokeWidth={2.8} pointerEvents="none" />
                <circle cx={lv.anchorX} cy={lv.anchorY} r={4.1} fill={lv.color} stroke="#ffffff" strokeWidth={1.3} pointerEvents="none" />
                <circle cx={lv.anchorX} cy={lv.anchorY} r={1.5} fill="#ffffff" pointerEvents="none" />
                <circle
                  cx={lv.anchorX}
                  cy={lv.anchorY}
                  r={12}
                  fill="transparent"
                  pointerEvents="all"
                  style={{ cursor: 'grab' }}
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    setLeadDrag({
                      lead: lv.lead,
                      origin: { x: lv.anchorX, y: lv.anchorY },
                      pointer: { x: lv.anchorX, y: lv.anchorY },
                    });
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onDisconnectLead?.(lv.lead);
                    setHoveredLead(null);
                  }}
                >
                  <title>{`拖拽改插孔 · 右键断开 ${lv.desc}（${lv.label}）`}</title>
                </circle>
                {showProbeLabels && (
                  <g
                    transform={`translate(${badgeX} ${badgeY})`}
                    data-lead-badge={lv.lead}
                    onMouseDown={(e) => {
                      if (e.button !== 0) return;
                      e.stopPropagation();
                      e.preventDefault();
                      const start = clientToSvg(e.clientX, e.clientY);
                      const cur = leadLabelOffsets[lv.lead] ?? { dx: 0, dy: 0 };
                      setLeadLabelDrag({
                        lead: lv.lead,
                        start,
                        origDx: cur.dx,
                        origDy: cur.dy,
                        dx: cur.dx,
                        dy: cur.dy,
                      });
                    }}
                    onClick={(e) => e.stopPropagation()}
                    style={{ cursor: 'grab' }}
                  >
                    <rect
                      x={-lv.badgeW / 2}
                      y={-9}
                      width={lv.badgeW}
                      height={18}
                      rx={9}
                      fill={lv.color}
                      stroke="#ffffff"
                      strokeWidth={1.5}
                    />
                    <text x={-lv.badgeW / 2 + 8} y={4} fontSize={10} fontWeight={800} fill="#ffffff">
                      {lv.badgeText}
                    </text>
                    <g
                      data-lead-close={lv.lead}
                      role="button"
                      aria-label={`断开 ${lv.label}`}
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDisconnectLead?.(lv.lead);
                      }}
                      style={{ cursor: 'pointer' }}
                    >
                      <circle cx={lv.badgeW / 2 - 9} cy={0} r={6.5} fill="#ffffff" fillOpacity={0.25} />
                      <text x={lv.badgeW / 2 - 9} y={3.6} textAnchor="middle" fontSize={11} fontWeight={900} fill="#ffffff">
                        ×
                      </text>
                    </g>
                    <title>{`拖动移动标示 · 点击 × 断开 ${lv.desc}（${lv.label}）`}</title>
                  </g>
                )}
              </g>
            );
          })}

          {/* 底部说明 */}
          <text x={VIEW_W / 2} y={VIEW_H - 3} textAnchor="middle" fontSize={9} fill="#78735e">
            30 列 × 10 行 · 400 孔（4 条电源轨 × 25 孔） · 电源轨孔位自动分配 · 拖拽引脚可掰动
          </text>
        </svg>
      </div>
      </ZoomPanViewport>

      {/* 选中元件底部属性编辑栏 */}
      {selectedComp && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 10,
            padding: '6px 10px',
            borderRadius: 8,
            border: '1px solid #334155',
            background: '#0f172a',
            color: '#e2e8f0',
            fontSize: 12,
          }}
        >
          <span style={{ fontWeight: 800, color: '#38bdf8' }}>{KIND_NAME[selectedComp.kind]}</span>
          <span style={{ color: '#64748b' }}>{selectedComp.id}</span>

          <button
            type="button"
            data-property-delete=""
            onClick={() => onDeleteComponent(selectedComp.id)}
            title="删除 (Backspace / Delete)"
            style={{
              marginLeft: 0,
              padding: '4px 12px',
              fontSize: 12,
              fontWeight: 800,
              color: '#ffffff',
              background: '#dc2626',
              border: '1px solid #f87171',
              borderRadius: 6,
              cursor: 'pointer',
            }}
          >
            × 删除
          </button>
          <span style={{ fontSize: 10, color: '#cbd5e1', border: '1px solid #475569', borderRadius: 4, padding: '1px 5px' }}>
            Backspace / Del 删除
          </span>

          {selectedComp.kind === 'resistor' && (
            <ResistorValueEditor
              key={`${selectedComp.id}-res`}
              value={selectedComp.value ?? 1000}
              onChange={(v) => onUpdateComponent(selectedComp.id, { value: v })}
            />
          )}
          {selectedComp.kind === 'potentiometer' && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <span style={{ color: '#94a3b8' }}>阻值</span>
              <input
                aria-label="电位器阻值"
                value={selectedComp.value ?? 20000}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n) && n > 0) onUpdateComponent(selectedComp.id, { value: n });
                }}
                style={{ width: 70, height: 22, background: '#1e293b', color: '#fde68a', border: '1px solid #475569', borderRadius: 4, fontSize: 11 }}
              />
              <span style={{ color: '#64748b' }}>Ω</span>
              <Knob
                value={selectedComp.wiper ?? 0.5}
                onChange={(w: number) => onUpdateComponent(selectedComp.id, { wiper: w })}
                label="抽头"
              />
            </span>
          )}
          {(selectedComp.kind === 'capacitor' || selectedComp.kind === 'electrolytic') && (
            <span style={{ color: '#94a3b8' }}>
              容值 {fmtFarads(selectedComp.value)}
              <input
                aria-label="电容值(F)"
                type="number"
                value={selectedComp.value ?? 0}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n) && n > 0) onUpdateComponent(selectedComp.id, { value: n });
                }}
                style={{ marginLeft: 4, width: 70, height: 20, background: '#1e293b', color: '#e2e8f0', border: '1px solid #475569', borderRadius: 4, fontSize: 10 }}
              />
            </span>
          )}
          {(selectedComp.kind === 'zener_5v6' || selectedComp.kind === 'zener_6v2') && (
            <span style={{ color: '#94a3b8' }}>稳压值 {selectedComp.value}V</span>
          )}

          <span style={{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', gap: 4 }}>
            <span style={{ color: '#94a3b8' }}>引脚孔位</span>
            {selectedComp.pins.map((pin, i) => (
              <PinHoleInput
                key={`${selectedComp.id}-pin-${i}-${pin}`}
                label={pinLabelOf(selectedComp, i)}
                value={pin}
                onCommit={(next) => {
                  const nextPins = [...selectedComp.pins];
                  nextPins[i] = next;
                  onUpdateComponent(selectedComp.id, { pins: nextPins });
                }}
              />
            ))}
          </span>

          <span style={{ color: '#64748b' }}>
            节点电压 {lookupDcVoltage(dcNodes, selectedComp.pins[0], connections) ?? '—'}
          </span>
        </div>
      )}
    </div>
  );
};

function lookupDcVoltage(
  dcNodes: Record<string, number>,
  holeId: string | undefined,
  connections: InstrumentConnections,
): string | null {
  if (!holeId) return null;
  const n = normHoleId(holeId);
  const rail = railBaseOf(n);
  if (rail !== null) {
    const nodeName: Record<RailBaseId, string> = {
      'top+': 'bb_top_pos',
      'top-': 'bb_top_neg',
      'bot+': 'bb_bot_pos',
      'bot-': 'bb_bot_neg',
    };
    const v = dcNodes[nodeName[rail]];
    return typeof v === 'number' ? `${v.toFixed(2)} V` : null;
  }
  const m = /^(\d+)([a-j])$/.exec(n);
  if (m) {
    const key = `bb_col_${parseInt(m[1], 10)}_${TOP_ROW_SET.has(m[2]) ? 't' : 'b'}`;
    const v = dcNodes[key];
    return typeof v === 'number' ? `${v.toFixed(2)} V` : null;
  }
  void connections;
  return null;
}

export default BreadboardView;
