import { useState } from 'react';
import type { CSSProperties } from 'react';
import { EXAM_QUESTIONS, PCB_BOARDS } from '../../boards';
import { useLabStore } from '../../store/labStore';

const panelStyle: CSSProperties = {
  border: '1px solid #1e3a5f',
  borderRadius: 8,
  background: 'linear-gradient(180deg, #0b1b2e 0%, #081321 100%)',
  marginBottom: 12,
  boxShadow: '0 2px 12px rgba(0,0,0,.35)',
};

const numberButton = (active: boolean): CSSProperties => ({
  width: 28,
  height: 26,
  borderRadius: 4,
  border: active ? '1px solid #38bdf8' : '1px solid #334155',
  background: active ? '#0369a1' : '#111c2e',
  color: active ? '#f0f9ff' : '#94a3b8',
  fontWeight: active ? 700 : 500,
  fontSize: 12,
  cursor: 'pointer',
  padding: 0,
});

export function ExamDrawer() {
  const currentExamId = useLabStore((s) => s.currentExamId);
  const selectExam = useLabStore((s) => s.selectExam);
  const loadPreset = useLabStore((s) => s.loadPreset);
  const resetExam = useLabStore((s) => s.resetExam);
  const [open, setOpen] = useState(true);

  const q = EXAM_QUESTIONS.find((item) => item.id === currentExamId) ?? EXAM_QUESTIONS[0];
  const isBreadboard = q.boardMode === 'breadboard';
  const boardTitle = q.boardMode === 'breadboard' ? '面包板' : PCB_BOARDS[q.boardMode].title;

  return (
    <section style={panelStyle} aria-label="考题导航">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '8px 12px',
          flexWrap: 'wrap',
        }}
      >
        <span style={{ color: '#7dd3fc', fontWeight: 700, fontSize: 14, whiteSpace: 'nowrap' }}>
          考题导航（1~10）
        </span>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {EXAM_QUESTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              style={numberButton(item.id === currentExamId)}
              title={item.title}
              aria-pressed={item.id === currentExamId}
              onClick={() => {
                selectExam(item.id);
                setOpen(true);
              }}
            >
              {item.id}
            </button>
          ))}
        </div>
        <span style={{ color: '#e2e8f0', fontSize: 13, flex: 1, minWidth: 200 }}>{q.title}</span>
        <span
          style={{
            color: isBreadboard ? '#34d399' : '#c084fc',
            border: `1px solid ${isBreadboard ? '#065f46' : '#6b21a8'}`,
            borderRadius: 4,
            padding: '1px 6px',
            fontSize: 11,
            whiteSpace: 'nowrap',
          }}
        >
          {boardTitle}
        </span>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          style={{
            border: '1px solid #475569',
            background: '#0f172a',
            color: '#cbd5e1',
            borderRadius: 4,
            padding: '3px 10px',
            fontSize: 12,
            cursor: 'pointer',
          }}
        >
          {open ? '收起 ▴' : '展开 ▾'}
        </button>
      </div>

      {open && (
        <div style={{ borderTop: '1px solid #1e3a5f', padding: '8px 12px 10px', fontSize: 12, color: '#cbd5e1' }}>
          <div style={{ color: '#94a3b8', lineHeight: 1.55, marginBottom: 7 }}>{q.summary}</div>
          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 300px', minWidth: 260 }}>
              <div style={{ color: '#fbbf24', fontWeight: 700, marginBottom: 3 }}>考核目标</div>
              <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
                {q.targets.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </div>
            <div style={{ flex: '1 1 300px', minWidth: 260 }}>
              <div style={{ color: '#f87171', fontWeight: 700, marginBottom: 3 }}>避坑提示</div>
              <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
                {q.tips.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
              {isBreadboard && q.presetId && (
                <button
                  type="button"
                  onClick={() => loadPreset(q.presetId as string)}
                  style={{
                    border: '1px solid #0ea5e9',
                    background: '#0c4a6e',
                    color: '#e0f2fe',
                    borderRadius: 5,
                    padding: '6px 12px',
                    fontWeight: 600,
                    fontSize: 12,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  一键载入参考接线
                </button>
              )}
              {!isBreadboard && (
                <button
                  type="button"
                  onClick={() => resetExam()}
                  style={{
                    border: '1px solid #a855f7',
                    background: '#4a1d96',
                    color: '#f3e8ff',
                    borderRadius: 5,
                    padding: '6px 12px',
                    fontWeight: 600,
                    fontSize: 12,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  重置初始状态
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default ExamDrawer;
