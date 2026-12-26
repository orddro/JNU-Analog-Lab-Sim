import * as React from 'react';

export interface ZoomPanViewportProps {
  children: React.ReactNode;
  minScale?: number;
  maxScale?: number;
  resetKey?: string | number;
  className?: string;
  style?: React.CSSProperties;
}

const ZOOM_IN_FACTOR = 1.12;
const ZOOM_OUT_FACTOR = 0.89;

interface ViewState {
  scale: number;
  tx: number;
  ty: number;
}

interface PanState {
  startX: number;
  startY: number;
  startTx: number;
  startTy: number;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable;
}

const toolButtonStyle: React.CSSProperties = {
  border: '1px solid rgba(148, 163, 184, .45)',
  background: 'rgba(30, 41, 59, .85)',
  color: '#e2e8f0',
  borderRadius: 5,
  padding: '2px 7px',
  fontSize: 11,
  lineHeight: '18px',
  cursor: 'pointer',
  whiteSpace: 'nowrap',
};

export function ZoomPanViewport({
  children,
  minScale = 0.5,
  maxScale = 2.6,
  resetKey,
  className,
  style,
}: ZoomPanViewportProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const [view, setView] = React.useState<ViewState>({ scale: 1, tx: 0, ty: 0 });
  const [handMode, setHandMode] = React.useState(false);
  const [spaceHeld, setSpaceHeld] = React.useState(false);
  const spaceHeldRef = React.useRef(false);
  const [isDragging, setIsDragging] = React.useState(false);
  const panRef = React.useRef<PanState | null>(null);

  const resetView = React.useCallback((): void => {
    panRef.current = null;
    setIsDragging(false);
    setHandMode(false);
    setView({ scale: 1, tx: 0, ty: 0 });
  }, []);

  const zoomAt = (factor: number, clientX: number, clientY: number): void => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const anchorX = clientX - rect.left;
    const anchorY = clientY - rect.top;
    setView((prev) => {
      const nextScale = Math.min(maxScale, Math.max(minScale, prev.scale * factor));
      if (nextScale === prev.scale) return prev;
      const ratio = nextScale / prev.scale;
      return {
        scale: nextScale,
        tx: anchorX - (anchorX - prev.tx) * ratio,
        ty: anchorY - (anchorY - prev.ty) * ratio,
      };
    });
  };

  const zoomByButton = (factor: number): void => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    zoomAt(factor, rect.left + rect.width / 2, rect.top + rect.height / 2);
  };

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handleWheel = (e: WheelEvent): void => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      if (e.deltaY === 0) return;
      zoomAt(e.deltaY < 0 ? ZOOM_IN_FACTOR : ZOOM_OUT_FACTOR, e.clientX, e.clientY);
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
    // zoomAt reads fresh min/max through closure; re-register when limits change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minScale, maxScale]);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (
        (e.ctrlKey || e.metaKey) &&
        (e.key === '0' || e.code === 'Digit0' || e.code === 'Numpad0')
      ) {
        e.preventDefault();
        resetView();
        return;
      }
      const isSpace = e.code === 'Space' || e.key === ' ' || e.key === 'Spacebar';
      if (!isSpace) return;
      if (isEditableTarget(e.target) || isEditableTarget(document.activeElement)) return;
      e.preventDefault();
      if (!spaceHeldRef.current) {
        spaceHeldRef.current = true;
        setSpaceHeld(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent): void => {
      const isSpace = e.code === 'Space' || e.key === ' ' || e.key === 'Spacebar';
      if (!isSpace || !spaceHeldRef.current) return;
      e.preventDefault();
      spaceHeldRef.current = false;
      setSpaceHeld(false);
    };
    const onWindowBlur = (): void => {
      spaceHeldRef.current = false;
      setSpaceHeld(false);
      panRef.current = null;
      setIsDragging(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [resetView]);

  React.useEffect(() => {
    const onMouseMove = (e: MouseEvent): void => {
      const pan = panRef.current;
      if (!pan) return;
      setView((prev) => ({
        ...prev,
        tx: pan.startTx + (e.clientX - pan.startX),
        ty: pan.startTy + (e.clientY - pan.startY),
      }));
    };
    const onMouseUp = (): void => {
      if (!panRef.current) return;
      panRef.current = null;
      setIsDragging(false);
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, []);

  React.useEffect(() => {
    if (!isDragging) return;
    const body = document.body;
    const prevCursor = body.style.cursor;
    const prevUserSelect = body.style.userSelect;
    body.style.cursor = 'grabbing';
    body.style.userSelect = 'none';
    return () => {
      body.style.cursor = prevCursor;
      body.style.userSelect = prevUserSelect;
    };
  }, [isDragging]);

  React.useEffect(() => {
    resetView();
  }, [resetKey, resetView]);

  const startPan = (e: React.MouseEvent<HTMLDivElement>): void => {
    if (panRef.current) return;
    panRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startTx: view.tx,
      startTy: view.ty,
    };
    setIsDragging(true);
    e.preventDefault();
    e.stopPropagation();
  };

  const handleMouseDownCapture = (e: React.MouseEvent<HTMLDivElement>): void => {
    const target = e.target;
    if (target instanceof Element && target.closest('[data-zoom-pan-toolbar]')) return;
    const wantsPan =
      e.button === 1 || (e.button === 0 && (spaceHeldRef.current || handMode));
    if (!wantsPan) return;
    startPan(e);
  };

  const outerStyle: React.CSSProperties = {
    ...style,
    position: 'relative',
    overflow: 'hidden',
    width: '100%',
    backgroundColor: '#0b1220',
    backgroundImage:
      'radial-gradient(circle, rgba(148, 163, 184, .18) 1px, transparent 1px)',
    backgroundSize: '18px 18px',
    borderRadius: 10,
    cursor: isDragging ? 'grabbing' : handMode || spaceHeld ? 'grab' : 'default',
  };

  const percent = Math.round(view.scale * 100);

  return (
    <div
      ref={containerRef}
      className={className}
      data-zoom-pan-viewport=""
      data-zoom-pan-scale={view.scale}
      style={outerStyle}
      onMouseDownCapture={handleMouseDownCapture}
      onAuxClick={(e) => {
        if (e.button === 1) e.preventDefault();
      }}
    >
      <div
        data-zoom-pan-content=""
        style={{
          width: '100%',
          transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.scale})`,
          transformOrigin: '0 0',
          transition: isDragging ? 'none' : 'transform 120ms cubic-bezier(0.2, 0, 0, 1)',
          willChange: 'transform',
        }}
      >
        {children}
      </div>

      {handMode && (
        <div
          data-zoom-pan-hand-layer=""
          draggable={false}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onDragStart={(e) => e.preventDefault()}
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 35,
            cursor: 'grab',
            background: 'transparent',
          }}
        />
      )}

      <div
        role="toolbar"
        aria-label="缩放与平移工具条"
        data-zoom-pan-toolbar=""
        onMouseDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          right: 12,
          bottom: 12,
          zIndex: 40,
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          flexWrap: 'wrap',
          padding: '4px 6px',
          borderRadius: 8,
          border: '1px solid rgba(148, 163, 184, .35)',
          background: 'rgba(15, 23, 42, .88)',
          backdropFilter: 'blur(8px)',
          boxShadow: '0 4px 18px rgba(0, 0, 0, .35)',
          color: '#cbd5e1',
          fontSize: 11,
          lineHeight: '18px',
          userSelect: 'none',
        }}
      >
        <button
          type="button"
          data-zoom-pan-hand=""
          aria-pressed={handMode}
          onClick={() => setHandMode((v) => !v)}
          title="抓手平移模式：左键拖动画布（不会触发孔位或元件）"
          style={{
            ...toolButtonStyle,
            border: handMode
              ? '1px solid #38bdf8'
              : '1px solid rgba(148, 163, 184, .45)',
            background: handMode ? '#0c4a6e' : toolButtonStyle.background,
            color: handMode ? '#f0f9ff' : toolButtonStyle.color,
            fontWeight: handMode ? 700 : 500,
          }}
        >
          ✋ 抓手平移
        </button>
        <button
          type="button"
          data-zoom-action="out"
          aria-label="缩小"
          title="缩小"
          onClick={() => zoomByButton(ZOOM_OUT_FACTOR)}
          style={toolButtonStyle}
        >
          −
        </button>
        <button
          type="button"
          data-zoom-value=""
          aria-label={`当前缩放 ${percent}%，点击复位`}
          title="点击复位视图"
          onClick={resetView}
          style={{
            ...toolButtonStyle,
            minWidth: 44,
            textAlign: 'center',
            color: '#7dd3fc',
            fontWeight: 700,
          }}
        >
          {percent}%
        </button>
        <button
          type="button"
          data-zoom-action="in"
          aria-label="放大"
          title="放大"
          onClick={() => zoomByButton(ZOOM_IN_FACTOR)}
          style={toolButtonStyle}
        >
          +
        </button>
        <button
          type="button"
          data-zoom-action="reset"
          aria-label="复位"
          title="复位视图 (Ctrl+0)"
          onClick={resetView}
          style={{
            ...toolButtonStyle,
            border: '1px solid #fbbf24',
            background: '#78350f',
            color: '#fef3c7',
            fontWeight: 700,
          }}
        >
          ↺ 复位
        </button>
        <span style={{ color: '#64748b', fontSize: 10, whiteSpace: 'nowrap' }}>
          Ctrl+滚轮缩放 · 中键/空格拖拽
        </span>
      </div>
    </div>
  );
}

export default ZoomPanViewport;
