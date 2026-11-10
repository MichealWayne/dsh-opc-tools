import { describe, expect, it } from 'vitest';
import { formatJson } from '../src/logic/format-json.js';
import {
  colorConvertTool,
  jsonFormatTool,
  sizeConvertTool,
  timeConvertTool,
  tailwindConvertTool,
} from '../src/tool.js';

describe('JSON toolbox', () => {
  it('reports partial Tailwind conversion and bounds agent output workloads', async () => {
    const result = JSON.parse(
      (await tailwindConvertTool.execute(
        { input: 'flex md:p-8 unknown-class' },
        {} as never,
      )) as string,
    );
    expect(result.convertedCount).toBe(2);
    expect(result.css).toContain('@media (min-width: 768px)');
    expect(result.unsupported).toEqual(['unknown-class']);
    await expect(
      tailwindConvertTool.execute({ input: 'x'.repeat(50_001) }, {} as never),
    ).rejects.toThrow('50,000');
    await expect(
      tailwindConvertTool.execute({ input: 'flex '.repeat(1001) }, {} as never),
    ).rejects.toThrow('1,000');
  });
  it('formats nested data and preserves string values', () => {
    expect(formatJson('{"a":[1,"中文",null]}')).toBe(
      '{\n  "a": [\n    1,\n    "中文",\n    null\n  ]\n}',
    );
  });
  it('supports compact output', () => {
    expect(formatJson('{ "x": true }', 0)).toBe('{"x":true}');
  });
  it('rejects malformed input, excessive input and invalid indentation', () => {
    expect(() => formatJson('{')).toThrow();
    expect(() => formatJson(' '.repeat(1_000_001))).toThrow('1,000,000');
    expect(() => formatJson('{}', -1)).toThrow('Indent');
    expect(() => formatJson('{}', 1.5)).toThrow('Indent');
  });
  it('exposes the expected model-visible schema', () => {
    expect(jsonFormatTool.name).toBe('toolbox_format_json');
    expect(jsonFormatTool.parameters.required).toContain('text');
  });
  it('exposes local time, size, and color converters to the agent', async () => {
    expect([timeConvertTool.name, sizeConvertTool.name, colorConvertTool.name]).toEqual([
      'toolbox_convert_time',
      'toolbox_convert_size',
      'toolbox_convert_color',
    ]);
    await expect(
      timeConvertTool.execute({ input: '0', mode: 'milliseconds', timeZone: 'UTC' }, {} as never),
    ).resolves.toContain('1970-01-01T00:00:00.000Z');
    await expect(
      sizeConvertTool.execute(
        { input: '16', unit: 'px', rootSize: '16', viewport: '400' },
        {} as never,
      ),
    ).resolves.toBe('{\n  "px": "16px",\n  "rem": "1rem",\n  "vw": "4vw"\n}');
    await expect(colorConvertTool.execute({ input: '#abc' }, {} as never)).resolves.toContain(
      '"hex": "#aabbcc"',
    );
  });
});
