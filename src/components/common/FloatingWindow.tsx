import * as React from 'react';

export interface FloatingWindowProps {
  /** 标题栏显示的仪器标题 */
  title: string;
  /** 浮窗左上角在视口中的位置（px） */
  x: number;
  y: number;
  /** 点击浮窗任意处会通过 onFocus 请求置顶 */
  zIndex?: number;
  /** 初始宽度；可用右下角句柄或标题栏 − / ＋ 按钮微调 */
  width?: number;
  minWidth?: number;
  maxWidth?: number;
  onFocus?: () => void;
  /** 点「归位」按钮时回调：把仪器放回原网格 */
  onRestore?: () => void;
  onMove?: (x: number, y: number) => void;
  onResize?: (width: number) => void;
  children: React.ReactNode;
}

const DEFAULT_WIDTH = 480;
const DEFAULT_MIN_WIDTH = 260;
const DEFAULT_MAX_WIDTH = 1100;

/**
 * 可拖动浮窗：position: fixed + 深色标题栏（拖拽图标 / 仪器标题 / 归位按钮）。
 * 按住标题栏可拖到视口任意位置（上边缘限制在 y >= 0），点击浮窗任意处触发 onFocus 置顶。
 */
export function FloatingWindow({
  title,
  x,
  y,
  zIndex = 1000,
  width = DEFAULT_WIDTH,
  minWidth = DEFAULT_MIN_WIDTH,
  maxWidth = DEFAULT_MAX_WIDTH,
  onFocus,
  onRestore,
  onMove,
  onResize,
  children,
}: FloatingWindowProps) {
  const [currentWidth, setCurrentWidth] = React.useState(width);
  const [dragging, setDragging] = React.useState(false);
  const [resizing, setResizing] = React.useState(false);
  const dragRef = React.useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const resizeRef = React.useRef<{ startX: number; startWidth: number } | null>(null);

  React.useEffect(() => {
    setCurrentWidth(width);
  }, [width]);

  // 按住标题栏拖动：window 级监听，鼠标移出浮窗也能继续拖。
  React.useEffect(() => {
    if (!dragging) return;
    const onMouseMove = (e: MouseEvent): void => {
      const d = dragRef.current;
      if (!d) return;
      const nextX = Math.max(0, d.originX + e.clientX - d.startX);
      // 自动限制不拖出屏幕上边缘
      const nextY = Math.max(0, d.originY + e.clientY - d.startY);
      onMove?.(nextX, nextY);
    };
    const onMouseUp = (): void => {
      dragRef.current = null;
      setDragging(false);
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [dragging, onMove]);

  // 右下角句柄拖动调整宽度。
  React.useEffect(() => {
    if (!resizing) return;
    const onMouseMove = (e: MouseEvent): void => {
      const r = resizeRef.current;
      if (!r) return;
      const next = Math.max(minWidth, Math.min(maxWidth, r.startWidth + e.clientX - r.startX));
      setCurrentWidth(next);
      onResize?.(next);
    };
    const onMouseUp = (): void => {
      resizeRef.current = null;
      setResizing(false);
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [resizing, minWidth, maxWidth, onResize]);

  const handleTitleMouseDown = (e: React.MouseEvent<HTMLDivElement>): void => {
    if (e.button !== 0) return;
    e.preventDefault();
    dragRef.current = { startX: e.clientX, startY: e.clientY, originX: x, originY: y };
    setDragging(true);
    onFocus?.();
  };

  const handleResizeMouseDown = (e: React.MouseEvent<HTMLDivElement>): void => {
    e.preventDefault();
    e.stopPropagation();
    resizeRef.current = { startX: e.clientX, startWidth: currentWidth };
    setResizing(true);
  };

  const stepWidth = (delta: number): void => {
    const next = Math.max(minWidth, Math.min(maxWidth, currentWidth + delta));
    setCurrentWidth(next);
    onResize?.(next);
  };

  return (
    <div
      data-floating-window=""
      role="dialog"
      aria-label={`浮窗：${title}`}
      onMouseDownCapture={() => onFocus?.()}
      style={{
        position: 'fixed',
        left: x,
        top: y,
        zIndex,
        width: currentWidth,
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        background: '#0b1220',
        border: '1px solid #334155',
        borderRadius: 10,
        boxShadow: '0 18px 42px rgba(0,0,0,.6)',
      }}
    >
      <div
        data-floating-titlebar=""
        onMouseDown={handleTitleMouseDown}
        title="按住标题栏拖动浮窗"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '5px 8px 5px 10px',
          cursor: dragging ? 'grabbing' : 'grab',
          background: 'linear-gradient(180deg, #1e293b 0%, #0f172a 100%)',
          borderBottom: '1px solid #334155',
          borderTopLeftRadius: 9,
          borderTopRightRadius: 9,
          userSelect: 'none',
        }}
      >
        <span aria-hidden="true" style={{ fontSize: 14, color: '#64748b', letterSpacing: -1 }}>
          ⠿
        </span>
        <span style={{ flex: 1, fontSize: 12, fontWeight: 700, color: '#e2e8f0' }}>{title}</span>
        <button
          type="button"
          aria-label="缩小浮窗宽度"
          title="缩小浮窗宽度"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={() => stepWidth(-40)}
          style={{
            border: '1px solid #475569',
            background: '#1e293b',
            color: '#cbd5e1',
            borderRadius: 4,
            fontSize: 12,
            lineHeight: '14px',
            padding: '0 5px',
            cursor: 'pointer',
          }}
        >
          −
        </button>
        <button
          type="button"
          aria-label="放大浮窗宽度"
          title="放大浮窗宽度"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={() => stepWidth(40)}
          style={{
            border: '1px solid #475569',
            background: '#1e293b',
            color: '#cbd5e1',
            borderRadius: 4,
            fontSize: 12,
            lineHeight: '14px',
            padding: '0 5px',
            cursor: 'pointer',
          }}
        >
          ＋
        </button>
        <button
          type="button"
          data-floating-restore=""
          onMouseDown={(e) => e.stopPropagation()}
          onClick={() => onRestore?.()}
          title="归位（回到仪器网格）"
          style={{
            border: '1px solid #38bdf8',
            background: '#0c4a6e',
            color: '#f0f9ff',
            borderRadius: 4,
            fontSize: 11,
            fontWeight: 700,
            padding: '2px 8px',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          归位
        </button>
      </div>
      <div style={{ overflowY: 'auto', maxHeight: 'calc(100vh - 96px)', borderRadius: '0 0 9px 9px' }}>
        {children}
      </div>
      <div
        data-floating-resize-handle=""
        title="拖动调整浮窗宽度"
        onMouseDown={handleResizeMouseDown}
        style={{
          position: 'absolute',
          right: 0,
          bottom: 0,
          width: 16,
          height: 16,
          cursor: 'nwse-resize',
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'flex-end',
          color: '#64748b',
          fontSize: 11,
          lineHeight: 1,
        }}
      >
        ◢
      </div>
    </div>
  );
}

export default FloatingWindow;
