import * as React from 'react';
import type { WorkspaceMode } from '../../types/lab';
import { isValidLabSnapshot, useLabStore, type LabSnapshot } from '../../store/labStore';

export const SAVED_CIRCUITS_STORAGE_KEY = 'analog-lab-sim:saved-circuits-v1';

export interface SavedCircuit {
  id: string;
  name: string;
  savedAt: string;
  snapshot: LabSnapshot;
}

export interface SaveLoadModalProps {
  /** 是否打开（默认 true，便于单独渲染使用） */
  open?: boolean;
  onClose?: () => void;
}

const BOARD_MODE_LABELS: Record<WorkspaceMode, string> = {
  breadboard: '面包板',
  'pcb-exp1': '实验1 · 基本运算',
  'pcb-exp2': '实验2 · 滞回比较',
  'pcb-exp6': '实验6 · 两级放大',
  'pcb-exp8': '实验8 · 差动放大',
};

const BOARD_MODE_SHORT: Record<WorkspaceMode, string> = {
  breadboard: '面包板',
  'pcb-exp1': '实验1',
  'pcb-exp2': '实验2',
  'pcb-exp6': '实验6',
  'pcb-exp8': '实验8',
};

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function buildDefaultName(): string {
  const state = useLabStore.getState();
  const exam = state.currentExamId != null ? `题${state.currentExamId}` : '自由';
  const mode = BOARD_MODE_SHORT[state.boardMode] ?? '面包板';
  const now = new Date();
  return `${exam}-${mode} ${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}

function formatSavedTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(
    date.getHours(),
  )}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
}

function isSavedCircuit(value: unknown): value is SavedCircuit {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    typeof item.savedAt === 'string' &&
    isValidLabSnapshot(item.snapshot)
  );
}

function readSavedCircuits(): SavedCircuit[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem(SAVED_CIRCUITS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isSavedCircuit);
  } catch {
    return [];
  }
}

function writeSavedCircuits(list: SavedCircuit[]): boolean {
  try {
    window.localStorage.setItem(SAVED_CIRCUITS_STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

function makeSavedId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `saved-${Date.now().toString(36)}-${rand}`;
}

const noticeStyle: Record<'success' | 'error', React.CSSProperties> = {
  success: {
    border: '1px solid #22c55e',
    background: '#052e16',
    color: '#bbf7d0',
  },
  error: {
    border: '1px solid #ef4444',
    background: '#3b0d0d',
    color: '#fecaca',
  },
};

export function SaveLoadModal({ open = true, onClose }: SaveLoadModalProps) {
  const [saved, setSaved] = React.useState<SavedCircuit[]>(() => readSavedCircuits());
  const [name, setName] = React.useState('');
  const [notice, setNotice] = React.useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setSaved(readSavedCircuits());
    setName(buildDefaultName());
    setNotice(null);
  }, [open]);

  if (!open) return null;

  const showNotice = (type: 'success' | 'error', text: string): void => {
    setNotice({ type, text });
  };

  const handleSaveCurrent = (): void => {
    const finalName = name.trim() || buildDefaultName();
    const snapshot = useLabStore.getState().exportSnapshot();
    const entry: SavedCircuit = {
      id: makeSavedId(),
      name: finalName,
      savedAt: snapshot.savedAt,
      snapshot,
    };
    const next = [entry, ...saved];
    if (!writeSavedCircuits(next)) {
      showNotice('error', '保存失败：无法写入 localStorage，请检查浏览器存储权限。');
      return;
    }
    setSaved(next);
    setName(buildDefaultName());
    showNotice('success', `已保存当前接线：「${finalName}」`);
  };

  const handleLoad = (item: SavedCircuit): void => {
    const ok = useLabStore.getState().importSnapshot(item.snapshot);
    if (ok) {
      showNotice('success', `已载入存档「${item.name}」，已重新仿真。`);
    } else {
      showNotice('error', `载入失败：存档「${item.name}」的数据无效或已损坏。`);
    }
  };

  const handleDelete = (item: SavedCircuit): void => {
    const next = saved.filter((s) => s.id !== item.id);
    if (!writeSavedCircuits(next)) {
      showNotice('error', '删除失败：无法写入 localStorage。');
      return;
    }
    setSaved(next);
    showNotice('success', `已删除存档「${item.name}」`);
  };

  const handleExportJson = (): void => {
    try {
      const snapshot = useLabStore.getState().exportSnapshot();
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const baseName = (name.trim() || 'analog-lab-sim-snapshot').replace(/[\\/:*?"<>|]/g, '_');
      a.href = url;
      a.download = `${baseName}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showNotice('success', `已导出 .json 文件：${baseName}.json`);
    } catch (error) {
      showNotice(
        'error',
        `导出失败：${error instanceof Error ? error.message : String(error)}`,
      );
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      if (!isValidLabSnapshot(parsed)) {
        showNotice('error', `导入失败：${file.name} 不是有效的接线快照 .json 文件。`);
        return;
      }
      const ok = useLabStore.getState().importSnapshot(parsed);
      if (ok) {
        showNotice('success', `已从 ${file.name} 导入接线快照并重新仿真。`);
      } else {
        showNotice('error', `导入失败：${file.name} 的数据无效。`);
      }
    } catch (error) {
      showNotice(
        'error',
        `导入失败：${error instanceof Error ? error.message : String(error)}`,
      );
    }
  };

  return (
    <div
      data-save-load-modal=""
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 3000,
        background: 'rgba(2, 6, 23, .72)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="保存 / 加载接线"
        style={{
          width: 'min(760px, 96vw)',
          maxHeight: '86vh',
          overflowY: 'auto',
          background: '#0b1220',
          border: '1px solid #334155',
          borderRadius: 10,
          boxShadow: '0 24px 60px rgba(0,0,0,.65)',
          color: '#e2e8f0',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 14px',
            borderBottom: '1px solid #1e3a5f',
            background: 'linear-gradient(180deg, #13233a 0%, #0b1220 100%)',
            borderTopLeftRadius: 9,
            borderTopRightRadius: 9,
          }}
        >
          <strong style={{ fontSize: 15, color: '#7dd3fc' }}>💾 保存 / 加载接线</strong>
          <button
            type="button"
            aria-label="关闭保存加载窗口"
            onClick={() => onClose?.()}
            style={{
              border: '1px solid #475569',
              background: '#0f172a',
              color: '#cbd5e1',
              borderRadius: 4,
              cursor: 'pointer',
              fontSize: 14,
              lineHeight: '20px',
              padding: '0 8px',
            }}
          >
            ✕
          </button>
        </div>

        <div style={{ padding: '12px 14px' }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              aria-label="存档名称"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="存档名称，如 题1-面包板 00:45"
              style={{
                flex: 1,
                minWidth: 220,
                background: '#0f172a',
                border: '1px solid #475569',
                borderRadius: 5,
                color: '#e2e8f0',
                padding: '6px 9px',
                fontSize: 13,
              }}
            />
            <button
              type="button"
              onClick={handleSaveCurrent}
              style={{
                border: '1px solid #38bdf8',
                background: '#0c4a6e',
                color: '#f0f9ff',
                borderRadius: 5,
                padding: '6px 12px',
                fontSize: 13,
                fontWeight: 700,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              💾 保存当前接线
            </button>
          </div>

          {notice && (
            <div
              role="status"
              style={{
                ...noticeStyle[notice.type],
                borderRadius: 5,
                padding: '5px 9px',
                fontSize: 12,
                marginTop: 8,
              }}
            >
              {notice.text}
            </div>
          )}

          <div style={{ marginTop: 12 }}>
            <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 5 }}>
              已保存存档（{saved.length}）
            </div>
            {saved.length === 0 ? (
              <div style={{ fontSize: 12, color: '#64748b', padding: '10px 0' }}>
                暂无存档。填写名称后点击「💾 保存当前接线」即可保存。
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {saved.map((item) => (
                  <div
                    key={item.id}
                    data-saved-circuit=""
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      border: '1px solid #334155',
                      background: '#0f172a',
                      borderRadius: 6,
                      padding: '6px 9px',
                      fontSize: 12,
                    }}
                  >
                    <strong style={{ color: '#e0f2fe', minWidth: 110 }}>{item.name}</strong>
                    <span style={{ color: '#93c5fd' }}>
                      {BOARD_MODE_LABELS[item.snapshot.boardMode] ?? item.snapshot.boardMode}
                    </span>
                    <span style={{ color: '#94a3b8' }}>
                      {item.snapshot.breadboardComponents.length} 个元件
                    </span>
                    <span style={{ color: '#64748b', marginLeft: 'auto' }}>
                      {formatSavedTime(item.savedAt)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleLoad(item)}
                      style={{
                        border: '1px solid #38bdf8',
                        background: '#0c4a6e',
                        color: '#f0f9ff',
                        borderRadius: 4,
                        padding: '2px 8px',
                        cursor: 'pointer',
                        fontSize: 12,
                      }}
                    >
                      载入
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      style={{
                        border: '1px solid #ef4444',
                        background: '#3b0d0d',
                        color: '#fecaca',
                        borderRadius: 4,
                        padding: '2px 8px',
                        cursor: 'pointer',
                        fontSize: 12,
                      }}
                    >
                      删除
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            gap: 8,
            alignItems: 'center',
            borderTop: '1px solid #1e3a5f',
            padding: '10px 14px',
          }}
        >
          <button
            type="button"
            onClick={handleExportJson}
            style={{
              border: '1px solid #a78bfa',
              background: '#2e1065',
              color: '#ede9fe',
              borderRadius: 5,
              padding: '5px 12px',
              fontSize: 12,
              cursor: 'pointer',
            }}
          >
            导出 .json 文件
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            style={{
              border: '1px solid #a78bfa',
              background: '#2e1065',
              color: '#ede9fe',
              borderRadius: 5,
              padding: '5px 12px',
              fontSize: 12,
              cursor: 'pointer',
            }}
          >
            导入 .json 文件
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            aria-label="导入 .json 文件"
            onChange={handleImportFile}
            style={{ display: 'none' }}
          />
          <span style={{ marginLeft: 'auto', fontSize: 11, color: '#64748b' }}>
            存档保存在本机浏览器 localStorage
          </span>
        </div>
      </div>
    </div>
  );
}

export default SaveLoadModal;
