import { defineTool } from '@deepseek-ai/dsh-tools';
import { formatJson } from './logic/format-json.js';
import { convertColor, convertSize, convertTime } from './logic/converters.js';
import { convertTailwindClasses } from './logic/tailwind.js';

function formatResult(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

export const jsonFormatTool = defineTool({
  name: 'toolbox_format_json',
  description: 'Validate and format JSON text locally. Uses JavaScript JSON number semantics.',
  parameters: {
    text: { type: 'string', required: true, description: 'JSON text to format.' },
    indent: { type: 'integer', description: 'Spaces per level, 0–8. Defaults to 2.' },
  },
  output: {
    schema: { type: 'string' },
    render: (_args, value) => [{ type: 'text', text: value }],
  },
  execute: async ({ text, indent }) => formatJson(text, indent),
});

export const timeConvertTool = defineTool({
  name: 'toolbox_convert_time',
  description:
    'Convert a Unix timestamp or an ISO 8601 instant between seconds, milliseconds, UTC ISO text, and a requested IANA timezone. ISO inputs must include Z or an explicit offset. Timezone defaults to UTC.',
  parameters: {
    input: {
      type: 'string',
      required: true,
      description: 'Timestamp or timezone-qualified ISO 8601 instant.',
    },
    mode: {
      type: 'string',
      required: true,
      enum: ['seconds', 'milliseconds', 'iso'],
      description: 'How to interpret input: Unix seconds, Unix milliseconds, or ISO 8601.',
    },
    timeZone: {
      type: 'string',
      description: 'IANA timezone for the localized output; defaults to UTC.',
    },
  },
  output: {
    schema: { type: 'string' },
    render: (_args, value) => [{ type: 'text', text: value }],
  },
  execute: async ({ input, mode, timeZone }) =>
    formatResult(convertTime(input, mode, timeZone ?? 'UTC')),
});

export const sizeConvertTool = defineTool({
  name: 'toolbox_convert_size',
  description:
    'Convert a CSS size between px, rem, and vw. Defaults are a 16px root font size and a 375px viewport width.',
  parameters: {
    input: { type: 'string', required: true, description: 'Numeric CSS size to convert.' },
    unit: {
      type: 'string',
      required: true,
      enum: ['px', 'rem', 'vw'],
      description: 'Unit used by input.',
    },
    rootSize: { type: 'string', description: 'Root font size in px; defaults to 16.' },
    viewport: { type: 'string', description: 'Viewport width in px; defaults to 375.' },
  },
  output: {
    schema: { type: 'string' },
    render: (_args, value) => [{ type: 'text', text: value }],
  },
  execute: async ({ input, unit, rootSize, viewport }) =>
    formatResult(convertSize(input, unit, rootSize ?? '16', viewport ?? '375')),
});

export const colorConvertTool = defineTool({
  name: 'toolbox_convert_color',
  description:
    'Convert a HEX, RGB, or HSL color locally. Returns HEX, RGB, HSL, HSB, suggested ink, and black/white contrast ratios. Alpha colors are not supported.',
  parameters: {
    input: {
      type: 'string',
      required: true,
      description: 'Color in #HEX, rgb(r, g, b), or hsl(h, s%, l%) form.',
    },
  },
  output: {
    schema: { type: 'string' },
    render: (_args, value) => [{ type: 'text', text: value }],
  },
  execute: async ({ input }) => formatResult(convertColor(input)),
});

export const tailwindConvertTool = defineTool({
  name: 'toolbox_convert_tailwind',
  description:
    'Convert a subset of Tailwind v3 class names to class-scoped CSS locally. Returns css, convertedCount and unsupported classes. Not a full compiler; custom themes and unsupported classes must be reviewed. At most 50,000 characters and 1,000 classes. Does not execute or apply CSS.',
  parameters: {
    input: {
      type: 'string',
      required: true,
      description: 'Whitespace-separated Tailwind class names.',
    },
  },
  output: {
    schema: { type: 'string' },
    render: (_args, value) => [{ type: 'text', text: value }],
  },
  execute: async ({ input }) => formatResult(convertTailwindClasses(input)),
});

export const toolboxTools = [
  jsonFormatTool,
  timeConvertTool,
  sizeConvertTool,
  colorConvertTool,
  tailwindConvertTool,
];
