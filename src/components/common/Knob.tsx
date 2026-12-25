import * as React from 'react';

export interface KnobProps {
  label?: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  fineStep?: number; // 按住 Shift 时的精细步进
  steps?: number[]; // 离散档位（如 1-2-5 示波器档位），传入时优先使用离散档位
  onChange: (next: number) => void;
  size?: 'sm' | 'md' | 'lg';
  accentColor?: string;
  formatValue?: (v: number) => string;
  disabled?: boolean;
  theme?: 'dark' | 'light';
}

export const KNOB_HINT = '左键逆时针 / 右键顺时针，长按连调，Shift微调';

const SIZE_PX: Record<NonNullable<KnobProps['size']>, number> = { sm: 42, md: 56, lg: 72 };

function clampValue(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function nearestIndex(arr: number[], v: number): number {
  let idx = 0;
  let best = Infinity;
  for (let i = 0; i < arr.length; i++) {
    const d = Math.abs(arr[i] - v);
    if (d < best) {
      best = d;
      idx = i;
    }
  }
  return idx;
}

/**
 * 通用拟物旋钮（纯受控）。
 * 交互：鼠标左键 = 逆时针（减小），鼠标右键 = 顺时针（增大）；
 * 按住 350ms 后每 70ms 自动步进；按住 Shift 用 fineStep（缺省 step / 5）。
 */
export const Knob: React.FC<KnobProps> = ({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  fineStep,
  steps,
  onChange,
  size = 'md',
  accentColor = '#38bdf8',
  formatValue,
  disabled = false,
  theme = 'dark',
}) => {
  const isLight = theme === 'light';
  const sizePx = SIZE_PX[size];
  const [hovered, setHovered] = React.useState(false);
  const descId = React.useId();

  // A live mirror so the 70ms repeat timer always steps from the latest value.
  const liveRef = React.useRef(value);
  liveRef.current = value;

  const cfgRef = React.useRef({ min, max, step, fineStep, steps, onChange, disabled });
  cfgRef.current = { min, max, step, fineStep, steps, onChange, disabled };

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
    const cfg = cfgRef.current;
    if (cfg.disabled) return;
    const cur = liveRef.current;

    // 离散档位优先：直接在档位表里上/下一档。
    if (cfg.steps && cfg.steps.length > 0) {
      const arr = cfg.steps;
      const idx = nearestIndex(arr, cur);
      const nextIdx = idx + direction;
      if (nextIdx < 0 || nextIdx >= arr.length) return;
      const next = arr[nextIdx];
      if (next !== cur) {
        liveRef.current = next;
        cfg.onChange(next);
      }
      return;
    }

    const inc = fine ? (cfg.fineStep !== undefined ? cfg.fineStep : cfg.step / 5) : cfg.step;
    if (!(inc > 0)) return;
    const lo = Math.min(cfg.min, cfg.max);
    const hi = Math.max(cfg.min, cfg.max);
    let next = clampValue(cur + direction * inc, lo, hi);
    // 按步进网格对齐（以 min 为原点），消除浮点累积误差。
    next = lo + Math.round((next - lo) / inc) * inc;
    next = Number(next.toFixed(10));
    if (next === cur) return;
    liveRef.current = next;
    cfg.onChange(next);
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
    if (disabled) return;
    if (e.button !== 0 && e.button !== 2) return;
    e.preventDefault();
    e.stopPropagation();

    stopRepeat();
    shiftRef.current = e.shiftKey;
    // 鼠标左键 = 逆时针（减小）；鼠标右键 = 顺时针（增大）。
    const direction: 1 | -1 = e.button === 0 ? -1 : 1;
    stepOnce(direction, e.shiftKey);

    const timeout = window.setTimeout(() => {
      timerRef.current.timeout = null;
      timerRef.current.interval = window.setInterval(() => {
        stepOnce(direction, shiftRef.current);
      }, 70);
    }, 350);
    timerRef.current.timeout = timeout;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      stepOnce(1, e.shiftKey);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      stepOnce(-1, e.shiftKey);
    }
  };

  let ratio: number;
  if (steps && steps.length > 1) {
    ratio = nearestIndex(steps, value) / (steps.length - 1);
  } else {
    ratio = max === min ? 0 : (value - min) / (max - min);
  }
  ratio = clampValue(ratio, 0, 1);
  const angle = -135 + ratio * 270;

  const display = formatValue
    ? formatValue(value)
    : Number.isFinite(value)
      ? String(Number(value.toFixed(6)))
      : String(value);

  const tickCount = 21;

  return (
    <div
      className="group"
      title={KNOB_HINT}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        position: 'relative',
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 2,
        userSelect: 'none',
        WebkitUserSelect: 'none',
        opacity: disabled ? 0.45 : 1,
        fontFamily: 'ui-sans-serif, system-ui, sans-serif',
      }}
    >
      {label ? (
        <span
          style={{
            fontSize: sizePx >= 60 ? 11 : 10,
            fontWeight: isLight ? 700 : 500,
            color: isLight ? '#1e293b' : '#cbd5e1',
            letterSpacing: 0.3,
            lineHeight: 1.2,
            whiteSpace: 'nowrap',
          }}
        >
          {label}
        </span>
      ) : null}

      <div
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label ?? '旋钮'}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={display}
        aria-describedby={descId}
        aria-disabled={disabled || undefined}
        data-knob-value={value}
        onMouseDown={handleMouseDown}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={handleKeyDown}
        style={{
          position: 'relative',
          width: sizePx,
          height: sizePx,
          borderRadius: '50%',
          cursor: disabled ? 'not-allowed' : 'pointer',
          outline: 'none',
          touchAction: 'none',
        }}
      >
        {/* 旋钮底盘 */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 3,
            borderRadius: '50%',
            background:
              'radial-gradient(circle at 35% 28%, #6b7280 0%, #3b4250 35%, #1f2430 72%, #11141b 100%)',
            boxShadow:
              '0 4px 10px rgba(0,0,0,.55), inset 0 2px 3px rgba(255,255,255,.18), inset 0 -4px 7px rgba(0,0,0,.55)',
            border: '1px solid #0b0e13',
          }}
        />

        {/* 环形刻度 */}
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0 }}>
          {Array.from({ length: tickCount }, (_, i) => {
            const a = -135 + (i * 270) / (tickCount - 1);
            const major = i % 5 === 0;
            return (
              <span
                key={i}
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  width: major ? 2 : 1,
                  height: major ? 7 : 4,
                  borderRadius: 1,
                  background: major ? 'rgba(226,232,240,.75)' : 'rgba(148,163,184,.45)',
                  transform: `translate(-50%, -50%) rotate(${a}deg) translateY(-${sizePx / 2 - 5}px)`,
                }}
              />
            );
          })}
        </div>

        {/* 指针（角度指示） */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            transform: `rotate(${angle}deg)`,
            transition: 'transform 90ms ease-out',
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: sizePx * 0.14,
              width: Math.max(2, sizePx * 0.06),
              height: sizePx * 0.36,
              marginLeft: -Math.max(2, sizePx * 0.06) / 2,
              borderRadius: 99,
              background: `linear-gradient(180deg, ${accentColor}, ${accentColor}aa)`,
              boxShadow: `0 0 5px ${accentColor}99`,
            }}
          />
        </div>

        {/* 中心帽 */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: sizePx * 0.28,
            height: sizePx * 0.28,
            transform: 'translate(-50%, -50%)',
            borderRadius: '50%',
            background: 'radial-gradient(circle at 35% 30%, #94a3b8, #1e293b 70%)',
            border: '1px solid #0f172a',
            boxShadow: '0 1px 3px rgba(0,0,0,.6)',
          }}
        />
      </div>

      <span
        style={{
          fontSize: 10,
          fontWeight: isLight ? 700 : 500,
          color: isLight ? '#0f172a' : '#bfdbfe',
          lineHeight: 1.1,
          whiteSpace: 'nowrap',
        }}
      >
        {display}
      </span>

      {hovered ? (
        <span
          id={descId}
          role="tooltip"
          style={{
            position: 'absolute',
            bottom: 'calc(100% + 4px)',
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '3px 6px',
            borderRadius: 4,
            background: 'rgba(15,23,42,.96)',
            border: '1px solid #334155',
            color: '#e2e8f0',
            fontSize: 10,
            whiteSpace: 'nowrap',
            zIndex: 50,
            pointerEvents: 'none',
          }}
        >
          {KNOB_HINT}
        </span>
      ) : (
        <span id={descId} style={{ display: 'none' }}>
          {KNOB_HINT}
        </span>
      )}
    </div>
  );
};

export default Knob;
