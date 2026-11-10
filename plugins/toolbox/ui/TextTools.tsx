import { useEffect, useState } from 'react';
import { formatJson } from '../src/logic/format-json';
import { convertTailwindClasses } from '../src/logic/tailwind';
import { CopyButton, ErrorMessage, InsertButton, downloadBlob, type InsertText } from './shared';

const jsonSample = '{"project":"DeepSeek Harness","tools":["JSON","时间","颜色"],"local":true}';
const cssSample =
  'flex items-center justify-between gap-4 p-6 rounded-lg bg-white hover:bg-gray-100 md:p-8';

export function TextTool({
  kind,
  onInsertText,
  initialInput,
  initialInputId,
}: {
  kind: 'json' | 'tailwind';
  onInsertText?: InsertText;
  initialInput?: string;
  initialInputId?: number;
}) {
  const isJson = kind === 'json';
  const sample = isJson ? jsonSample : cssSample;
  const [input, setInput] = useState(sample);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [indent, setIndent] = useState(2);
  const [previous, setPrevious] = useState<{
    input: string;
    output: string;
    error: string;
    notice: string;
  }>();
  useEffect(() => {
    if (!isJson || initialInput === undefined || initialInputId === undefined) return;
    setPrevious({ input, output, error, notice });
    setInput(initialInput);
    setOutput('');
    setError('');
    setNotice('已载入所选内容，可以格式化或校验；支持撤销本次载入。');
  }, [initialInput, initialInputId, isJson]);
  const change = (value: string) => {
    setInput(value);
    setOutput('');
    setError('');
    setNotice('');
  };
  function run(compact = false) {
    setError('');
    setOutput('');
    setNotice('');
    try {
      if (input.length > 1_000_000) throw new Error('输入不能超过 1,000,000 字符');
      if (isJson) {
        setOutput(formatJson(input, compact ? 0 : indent));
        setNotice('JSON 校验通过');
      } else {
        const result = convertTailwindClasses(input);
        setOutput(result.css);
        setNotice(
          `已转换 ${result.convertedCount} 个类${result.unsupported.length ? `；未支持：${result.unsupported.join('、')}` : ''}`,
        );
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '无法转换，请检查输入');
    }
  }
  return (
    <div
      onKeyDown={(event) => {
        if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
          event.preventDefault();
          run();
        }
      }}
    >
      <div className="tb-toolbar">
        <div className="tb-actions">
          <button className="tb-primary" onClick={() => run()}>
            {isJson ? '格式化 JSON' : '转换为 CSS'} <span aria-hidden="true">↗</span>
          </button>
          {isJson && (
            <>
              <button onClick={() => run(true)}>压缩</button>
              <label className="tb-inline-label">
                缩进{' '}
                <select
                  aria-label="JSON 缩进"
                  value={indent}
                  onChange={(e) => {
                    setIndent(Number(e.target.value));
                    setOutput('');
                    setNotice('');
                  }}
                >
                  <option value={2}>2 空格</option>
                  <option value={4}>4 空格</option>
                </select>
              </label>
            </>
          )}
          {previous && (
            <button
              onClick={() => {
                setInput(previous.input);
                setOutput(previous.output);
                setError(previous.error);
                setNotice(previous.notice);
                setPrevious(undefined);
              }}
            >
              撤销载入
            </button>
          )}
        </div>
        <span className="tb-shortcut">⌘ / Ctrl + Enter</span>
      </div>
      <div className="tb-editors">
        <div className="tb-editor">
          <div className="tb-editor-head">
            <label htmlFor={`${kind}-input`}>{isJson ? '输入 JSON' : 'Tailwind 类名'}</label>
            <div className="tb-actions">
              <button onClick={() => change(sample)}>示例</button>
              <button onClick={() => change('')}>清空</button>
            </div>
          </div>
          <textarea
            id={`${kind}-input`}
            spellCheck={false}
            value={input}
            maxLength={isJson ? 1_000_001 : 50_001}
            onChange={(e) => change(e.target.value)}
            placeholder={isJson ? '粘贴 JSON 内容…' : '粘贴 class 中的类名，不包含引号…'}
          />
          <div className="tb-editor-foot">
            {input.length.toLocaleString()} 字符 <span>纯文本输入</span>
          </div>
        </div>
        <div className="tb-editor tb-output">
          <div className="tb-editor-head">
            <label htmlFor={`${kind}-output`}>{isJson ? '格式化结果' : 'CSS 结果'}</label>
            <CopyButton value={output} />
          </div>
          <textarea
            id={`${kind}-output`}
            readOnly
            value={output}
            spellCheck={false}
            placeholder="处理结果将在这里显示"
          />
          <div className="tb-editor-foot">
            {output ? `${output.split('\n').length} 行` : '等待转换'}
            <InsertButton value={output} onInsertText={onInsertText} />
            <button
              disabled={!output}
              onClick={() =>
                downloadBlob(
                  new Blob([output], { type: 'text/plain;charset=utf-8' }),
                  isJson ? 'formatted.json' : 'utilities.css',
                )
              }
            >
              下载文件 ↓
            </button>
          </div>
        </div>
      </div>
      <ErrorMessage message={error} />
      <p className="tb-feedback" role="status">
        {notice}
      </p>
      <p className="tb-hint">
        {isJson
          ? '支持格式化、校验与压缩。数字采用 JavaScript 精度，超大整数请使用字符串。'
          : '支持常用 Tailwind v3 类、响应式断点、状态与部分任意值。最多 50,000 字符、1,000 个类；自定义主题及未支持的类会列出，生成的 CSS 仅作文本展示。'}
      </p>
    </div>
  );
}
