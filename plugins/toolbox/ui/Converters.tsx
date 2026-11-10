import { useState } from 'react';
import {
  convertTime,
  convertColor,
  convertSize,
  type TimeMode,
  type SizeUnit,
} from '../src/logic/converters';
import { Field, Result, ErrorMessage, evaluate, type InsertText } from './shared';

export function TimeTool({ onInsertText }: { onInsertText?: InsertText }) {
  const [mode, setMode] = useState<TimeMode>('milliseconds');
  const [input, setInput] = useState(() => String(Date.now()));
  const [zone, setZone] = useState('Asia/Shanghai');
  const result = input.trim() ? evaluate(() => convertTime(input, mode, zone)) : {};
  return (
    <div className="tb-split">
      <div className="tb-card">
        <h2>一个时间，多种表达</h2>
        <p className="tb-hint">明确输入单位，避免秒与毫秒混淆。</p>
        <Field label="输入格式">
          <select
            value={mode}
            onChange={(e) => {
              const next = e.target.value as TimeMode;
              if (result.value) setInput(result.value[next]);
              setMode(next);
            }}
          >
            <option value="milliseconds">Unix 时间戳 · 毫秒</option>
            <option value="seconds">Unix 时间戳 · 秒</option>
            <option value="iso">ISO 8601 · 带时区</option>
          </select>
        </Field>
        <Field label="时间值">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            spellCheck={false}
            placeholder={mode === 'iso' ? '2026-11-07T09:30:00+08:00' : '输入时间戳'}
          />
        </Field>
        <Field label="显示时区">
          <select value={zone} onChange={(e) => setZone(e.target.value)}>
            {[
              'Asia/Shanghai',
              'Asia/Tokyo',
              'UTC',
              'Europe/London',
              'America/New_York',
              'America/Los_Angeles',
            ].map((z) => (
              <option key={z}>{z}</option>
            ))}
          </select>
        </Field>
        <button
          className="tb-primary"
          onClick={() => {
            setMode('milliseconds');
            setInput(String(Date.now()));
          }}
        >
          使用当前时间
        </button>
        <ErrorMessage message={result.error} />
      </div>
      <div className="tb-card">
        <h2>转换结果</h2>
        {result.value ? (
          <>
            <Result label="秒" value={result.value.seconds} onInsertText={onInsertText} />
            <Result label="毫秒" value={result.value.milliseconds} onInsertText={onInsertText} />
            <Result label="ISO · UTC" value={result.value.iso} onInsertText={onInsertText} />
            <Result label={zone} value={result.value.zoned} onInsertText={onInsertText} />
          </>
        ) : (
          <div className="tb-empty">输入有效时间后显示结果</div>
        )}
      </div>
    </div>
  );
}

export function ColorTool({ onInsertText }: { onInsertText?: InsertText }) {
  const [input, setInput] = useState('#5571f1');
  const result = input.trim() ? evaluate(() => convertColor(input)) : {};
  const color = result.value;
  return (
    <div className="tb-split">
      <div className="tb-card">
        <h2>从一个颜色开始</h2>
        <Field label="HEX / RGB / HSL">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            spellCheck={false}
            placeholder="#5571f1 或 rgb(85, 113, 241)"
          />
        </Field>
        <div className="tb-palette">
          {['#5571f1', '#0d9488', '#f59e0b', '#ef4444', '#0f172a', '#ffffff'].map((c) => (
            <button
              key={c}
              style={{ background: c }}
              aria-label={`选择颜色 ${c}`}
              onClick={() => setInput(c)}
            />
          ))}
          <label className="tb-color-picker">
            自选颜色
            <input
              aria-label="颜色选择器"
              type="color"
              value={color?.hex ?? '#5571f1'}
              onChange={(e) => setInput(e.target.value)}
            />
          </label>
        </div>
        <ErrorMessage message={result.error} />
        <div
          className="tb-color-preview"
          style={color ? { background: color.hex, color: color.ink } : undefined}
        >
          <span>COLOR PREVIEW</span>
          <strong>{color?.hex.toUpperCase() ?? '—'}</strong>
          <span>让灵感有准确的颜色。</span>
        </div>
        {color && (
          <p className="tb-hint">
            对白色对比度 {color.whiteContrast}:1 · 对黑色 {color.blackContrast}:1
          </p>
        )}
      </div>
      <div className="tb-card">
        <h2>颜色表达</h2>
        {color ? (
          <>
            <Result label="HEX" value={color.hex} onInsertText={onInsertText} />
            <Result label="RGB" value={color.rgb} onInsertText={onInsertText} />
            <Result label="HSL" value={color.hsl} onInsertText={onInsertText} />
            <Result label="HSB / HSV" value={color.hsb} onInsertText={onInsertText} />
          </>
        ) : (
          <div className="tb-empty">输入有效颜色后显示结果</div>
        )}
        <p className="tb-hint">RGB 使用整数，HSL / HSB 保留一位小数。此版本仅处理不透明颜色。</p>
      </div>
    </div>
  );
}

export function SizeTool({ onInsertText }: { onInsertText?: InsertText }) {
  const [input, setInput] = useState('24');
  const [unit, setUnit] = useState<SizeUnit>('px');
  const [root, setRoot] = useState('16');
  const [viewport, setViewport] = useState('375');
  const result = input.trim() ? evaluate(() => convertSize(input, unit, root, viewport)) : {};
  return (
    <div className="tb-split">
      <div className="tb-card">
        <h2>尺寸换算</h2>
        <div className="tb-form-row">
          <Field label="数值">
            <input type="number" value={input} onChange={(e) => setInput(e.target.value)} />
          </Field>
          <Field label="单位">
            <select value={unit} onChange={(e) => setUnit(e.target.value as SizeUnit)}>
              {['px', 'rem', 'vw'].map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="根字号 · px / rem">
          <input
            type="number"
            min="0.01"
            step="any"
            value={root}
            onChange={(e) => setRoot(e.target.value)}
          />
        </Field>
        <Field label="视口宽度 · px">
          <input
            type="number"
            min="1"
            value={viewport}
            onChange={(e) => setViewport(e.target.value)}
          />
        </Field>
        <div className="tb-actions">
          {['375', '768', '1440'].map((w) => (
            <button key={w} onClick={() => setViewport(w)}>
              {w} px
            </button>
          ))}
        </div>
        <ErrorMessage message={result.error} />
      </div>
      <div className="tb-card">
        <h2>可直接粘贴的 CSS 值</h2>
        {result.value ? (
          Object.entries(result.value).map(([key, value]) => (
            <Result key={key} label={key} value={value} onInsertText={onInsertText} />
          ))
        ) : (
          <div className="tb-empty">输入有效数值后显示结果</div>
        )}
        <p className="tb-hint">1 rem = 根字号；1 vw = 视口宽度的 1%。结果最多保留六位小数。</p>
      </div>
    </div>
  );
}
