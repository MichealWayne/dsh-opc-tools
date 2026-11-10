import { useEffect, useRef, useState } from 'react';
import qrcode from 'qrcode-generator';
import {
  ImageOptimizationError,
  optimizeImage,
  outputFilename,
  type ImageOptimizationErrorCode,
  type OutputFormat,
  type OptimizedImage,
} from './logic/image';
import { Field, ErrorMessage } from './shared';

// The library defaults to single-byte text; preserve Chinese and emoji as UTF-8.
qrcode.stringToBytes = (value) => Array.from(new TextEncoder().encode(value));

export function QrTool() {
  const [text, setText] = useState('https://www.deepseek.com');
  const [level, setLevel] = useState<'M' | 'H'>('M');
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  function generate() {
    setOutput('');
    setError('');
    try {
      if (!text.trim()) throw new Error('请输入链接或文本');
      if (new TextEncoder().encode(text).length > 1000)
        throw new Error('内容过长，请控制在 1,000 个 UTF-8 字节以内');
      const code = qrcode(0, level);
      code.addData(text);
      code.make();
      const count = code.getModuleCount();
      const cell = Math.max(4, Math.floor(512 / (count + 8)));
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = (count + 8) * cell;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('当前客户端无法生成图片');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#111111';
      for (let row = 0; row < count; row++)
        for (let col = 0; col < count; col++)
          if (code.isDark(row, col)) ctx.fillRect((col + 4) * cell, (row + 4) * cell, cell, cell);
      setOutput(canvas.toDataURL('image/png'));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '生成失败，请缩短文本后重试');
    }
  }
  return (
    <div className="tb-split">
      <div className="tb-card">
        <h2>将文本带到另一块屏幕</h2>
        <Field label="链接或文本">
          <textarea
            className="tb-textarea"
            value={text}
            maxLength={1001}
            onChange={(e) => {
              setText(e.target.value);
              setOutput('');
              setError('');
            }}
            placeholder="粘贴链接，或输入一段文本…"
          />
        </Field>
        <Field label="容错等级">
          <select
            value={level}
            onChange={(e) => {
              setLevel(e.target.value as 'M' | 'H');
              setOutput('');
            }}
          >
            <option value="M">标准 · M</option>
            <option value="H">高容错 · H</option>
          </select>
        </Field>
        <button className="tb-primary" onClick={generate}>
          生成二维码 ↗
        </button>
        <ErrorMessage message={error} />
        <p className="tb-hint">
          支持中文与 Emoji。保留四格留白，导出无损 PNG；生成后请扫码确认内容。
        </p>
      </div>
      <div className="tb-card tb-asset-preview">
        <h2>二维码预览</h2>
        {output ? (
          <>
            <img className="tb-qr" src={output} alt="生成的二维码" />
            <a className="tb-button tb-primary" href={output} download="qr-code.png">
              下载 PNG ↓
            </a>
          </>
        ) : (
          <div className="tb-empty">
            <span className="tb-empty-symbol">▦</span>二维码将在这里生成
          </div>
        )}
      </div>
    </div>
  );
}

const errors: Partial<Record<ImageOptimizationErrorCode, string>> = {
  unsupported: '仅支持 JPG、PNG 和 WebP 静态图片',
  fileLimit: '请选择非空且不超过 30 MB 的图片',
  animated: '暂不处理动画图片，以免丢失动画帧',
  decodeFailed: '无法读取图片，请检查文件是否损坏',
  pixelLimit: '图片不能超过 3,200 万像素或单边 16,384 像素',
  invalidDimensions: '最长边应为 1–16,384 的整数',
  formatUnavailable: '当前客户端不支持所选输出格式',
  encodeFailed: '图片编码失败，请更换格式重试',
};
const bytes = (value: number) =>
  value < 1024 * 1024
    ? `${(value / 1024).toFixed(1)} KB`
    : `${(value / 1024 / 1024).toFixed(2)} MB`;

export function ImageTool() {
  const [file, setFile] = useState<File>();
  const [format, setFormat] = useState<OutputFormat>('image/webp');
  const [quality, setQuality] = useState(82);
  const [maxSize, setMaxSize] = useState('');
  const [result, setResult] = useState<OptimizedImage>();
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (!result) {
      setUrl('');
      return;
    }
    const next = URL.createObjectURL(result.blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [result]);
  function invalidate() {
    controller.current?.abort();
    setBusy(false);
    setResult(undefined);
    setError('');
  }
  function choose(next?: File) {
    invalidate();
    setFile(next);
  }
  async function process() {
    if (!file) return;
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setBusy(true);
    setResult(undefined);
    setError('');
    try {
      const output = await optimizeImage(
        file,
        {
          format,
          quality: quality / 100,
          ...(maxSize ? { maxWidth: Number(maxSize), maxHeight: Number(maxSize) } : {}),
          allowResize: false,
          background: '#ffffff',
        },
        current.signal,
      );
      if (!current.signal.aborted) setResult(output);
    } catch (cause) {
      if (!current.signal.aborted) {
        const message = cause instanceof ImageOptimizationError ? errors[cause.code] : undefined;
        setError(message ?? '处理失败，请检查图片和设置');
      }
    } finally {
      if (!current.signal.aborted) setBusy(false);
    }
  }
  return (
    <div className="tb-split">
      <div className="tb-card">
        <h2>让图片轻一点</h2>
        <button
          className="tb-dropzone"
          onClick={() => picker.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            choose(e.dataTransfer.files[0]);
          }}
        >
          <span aria-hidden="true">↥</span>
          <strong>{file?.name ?? '选择或拖入图片'}</strong>
          <small>{file ? `${bytes(file.size)} · 点击更换` : 'JPG / PNG / WebP · 最大 30 MB'}</small>
        </button>
        <input
          ref={picker}
          className="tb-sr"
          aria-label="选择图片文件"
          tabIndex={-1}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            choose(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <div className="tb-form-row">
          <Field label="输出格式">
            <select
              value={format}
              onChange={(e) => {
                invalidate();
                setFormat(e.target.value as OutputFormat);
              }}
            >
              <option value="image/webp">WebP</option>
              <option value="image/jpeg">JPEG</option>
              <option value="image/png">PNG</option>
            </select>
          </Field>
          <Field label="最长边 · px（可选）">
            <input
              type="number"
              min="1"
              max="16384"
              value={maxSize}
              placeholder="保留尺寸"
              onChange={(e) => {
                invalidate();
                setMaxSize(e.target.value);
              }}
            />
          </Field>
        </div>
        <Field label={format === 'image/png' ? 'PNG 使用无损编码' : `输出质量 · ${quality}%`}>
          <input
            type="range"
            min="10"
            max="100"
            disabled={format === 'image/png'}
            value={quality}
            onChange={(e) => {
              invalidate();
              setQuality(Number(e.target.value));
            }}
          />
        </Field>
        <div className="tb-actions">
          <button className="tb-primary" disabled={!file || busy} onClick={() => void process()}>
            {busy ? '正在处理…' : '处理图片 ↗'}
          </button>
          {busy && <button onClick={invalidate}>取消</button>}
          {file && <button onClick={() => choose()}>清除图片</button>}
        </div>
        <ErrorMessage message={error} />
        <p className="tb-hint">
          仅在本地处理。JPEG 的透明区域填充白色；同格式同尺寸重编码变大时保留原文件。
        </p>
      </div>
      <div className="tb-card tb-asset-preview" aria-busy={busy}>
        <h2>输出预览</h2>
        {result && url ? (
          <>
            <div className="tb-image-stage">
              <img src={url} alt="处理后的图片" />
            </div>
            <div className="tb-image-stats">
              <strong>{bytes(result.blob.size)}</strong>
              <span>
                {result.width} × {result.height} px
              </span>
              <span>
                {result.keptOriginal
                  ? '原图已更小，保留原图'
                  : file && result.blob.size <= file.size
                    ? `减少 ${Math.round((1 - result.blob.size / file.size) * 100)}%`
                    : '格式转换后体积增加'}
              </span>
            </div>
            <a
              className="tb-button tb-primary"
              href={url}
              download={outputFilename(file?.name ?? 'image', format)}
            >
              下载图片 ↓
            </a>
          </>
        ) : (
          <div className="tb-empty">
            <span className="tb-empty-symbol">▧</span>
            {busy ? '正在本地处理图片…' : '处理后查看尺寸与体积变化'}
          </div>
        )}
      </div>
    </div>
  );
}
