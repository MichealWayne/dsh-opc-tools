import { useState, type ReactNode } from 'react';

export function CopyButton({ value, label = '复制' }: { value: string; label?: string }) {
  const [state, setState] = useState('');
  return (
    <span className="tb-copy">
      <button
        type="button"
        disabled={!value}
        aria-label={label}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setState('已复制');
          } catch {
            setState('复制失败，请选中文本手动复制');
          }
        }}
        onBlur={() => setState('')}
      >
        {state === '已复制' ? '已复制 ✓' : '复制'}
      </button>
      <span className={state.startsWith('复制失败') ? 'tb-copy-error' : 'tb-sr'} role="status">
        {state}
      </span>
    </span>
  );
}

export type InsertText = (value: string) => boolean;

export function InsertButton({
  value,
  onInsertText,
}: {
  value: string;
  onInsertText?: InsertText;
}) {
  const [state, setState] = useState('');
  if (!onInsertText) return null;
  return (
    <span className="tb-copy">
      <button
        type="button"
        disabled={!value}
        onClick={() => setState(onInsertText(value) ? '已插入草稿' : '输入框已变化，请重试')}
        onBlur={() => setState('')}
      >
        {state === '已插入草稿' ? state : '插入到对话'}
      </button>
      <span className={state && state !== '已插入草稿' ? 'tb-copy-error' : 'tb-sr'} role="status">
        {state}
      </span>
    </span>
  );
}

export function Result({
  label,
  value,
  onInsertText,
}: {
  label: string;
  value: string;
  onInsertText?: InsertText;
}) {
  return (
    <div className="tb-result">
      <div>
        <span>{label}</span>
        <code>{value}</code>
      </div>
      <span className="tb-actions">
        <InsertButton value={`${label}: ${value}`} onInsertText={onInsertText} />
        <CopyButton value={value} label={`复制 ${label}`} />
      </span>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="tb-field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function ErrorMessage({ message }: { message?: string }) {
  return message ? (
    <p className="tb-error" role="alert">
      {message}
    </p>
  ) : null;
}

export function evaluate<T>(action: () => T): { value?: T; error?: string } {
  try {
    return { value: action() };
  } catch (error) {
    return { error: error instanceof Error ? error.message : '处理失败，请检查输入' };
  }
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  // Give the browser time to begin the download before releasing the URL.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
