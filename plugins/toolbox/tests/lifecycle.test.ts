import { Context } from '@deepseek-ai/cordis';
import SystemPrompt from '@deepseek-ai/dsh-system-prompt';
import { ToolRuntime, type ToolBatchInput } from '@deepseek-ai/dsh-tools';
import { NativeToolExecutor } from '@deepseek-ai/dsh-tool-executor-native';
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection';
import { expect, it } from 'vitest';
import * as plugin from '../src/index.js';

it('keeps the toolbox active when optional session projections are unavailable', async () => {
  const ctx = new Context();
  try {
    await ctx.plugin(SystemPrompt, {});
    await ctx.plugin(ToolRuntime, {});
    const fiber = ctx.plugin(plugin);
    await fiber;
    expect(fiber.state).toBe(2); // Cordis FiberState.ACTIVE
    expect(ctx.tools.schemas().map((schema) => schema.name)).toContain('toolbox_format_json');
    await fiber.dispose();
  } finally {
    await ctx.fiber.dispose();
  }
});

it('registers, executes and removes the tool using real Cordis services without a Web server', async () => {
  const ctx = new Context();
  const execute = (id: string, name: string, args: object) =>
    ctx.tools.execute({
      calls: [
        {
          type: 'tool-call',
          id: id as ToolBatchInput['calls'][number]['id'],
          name,
          arguments: JSON.stringify(args),
        },
      ],
      signal: new AbortController().signal,
    });
  try {
    await ctx.plugin(SystemPrompt, {});
    await ctx.plugin(SessionProjectionRegistry, {});
    await ctx.plugin(ToolRuntime, {});
    ctx.tools.setExecutor(new NativeToolExecutor(ctx));
    const fiber = ctx.plugin(plugin);
    await fiber;
    expect(ctx.tools.schemas().map((schema) => schema.name)).toEqual(
      expect.arrayContaining([
        'toolbox_format_json',
        'toolbox_convert_time',
        'toolbox_convert_size',
        'toolbox_convert_color',
        'toolbox_convert_tailwind',
      ]),
    );
    const result = await execute('test-json-format', 'toolbox_format_json', {
      text: '{"x":1}',
      indent: 0,
    });
    expect(result.results[0]?.result.isError).not.toBe(true);
    expect(result.results[0]?.result.content).toEqual([{ type: 'text', text: '{"x":1}' }]);
    const converted = await execute('test-time-convert', 'toolbox_convert_time', {
      input: '0',
      mode: 'milliseconds',
    });
    expect(converted.results[0]?.result.isError).not.toBe(true);
    expect(converted.results[0]?.result.content[0]).toMatchObject({ type: 'text' });
    expect(
      converted.results[0]?.result.content[0]?.type === 'text' &&
        converted.results[0].result.content[0].text,
    ).toContain('1970-01-01T00:00:00.000Z');
    const css = await execute('test-tailwind-convert', 'toolbox_convert_tailwind', {
      input: 'flex custom-class',
    });
    expect(css.results[0]?.result.isError).not.toBe(true);
    expect(
      css.results[0]?.result.content[0]?.type === 'text' &&
        JSON.parse(css.results[0].result.content[0].text),
    ).toMatchObject({
      convertedCount: 1,
      unsupported: ['custom-class'],
    });
    await fiber.dispose();
    for (const name of [
      'toolbox_format_json',
      'toolbox_convert_time',
      'toolbox_convert_size',
      'toolbox_convert_color',
      'toolbox_convert_tailwind',
    ])
      expect(ctx.tools.schemas().map((schema) => schema.name)).not.toContain(name);
  } finally {
    await ctx.fiber.dispose();
  }
});
