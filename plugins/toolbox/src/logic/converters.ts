export type TimeMode = 'seconds' | 'milliseconds' | 'iso';

/** ISO input must identify an instant explicitly; never guess the user's timezone. */
export function convertTime(input: string, mode: TimeMode, timeZone: string) {
  const value = input.trim();
  if (!value) throw new Error('请输入时间');
  let milliseconds: number;
  if (mode === 'iso') {
    const match =
      /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/i.exec(
        value,
      );
    if (!match) throw new Error('使用带时区的 ISO 时间，例如 2026-11-07T09:30:00+08:00');
    const [, year, month, day, hour, minute, second] = match;
    const y = Number(year);
    const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
    const days =
      [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][Number(month) - 1] ?? 0;
    if (
      Number(month) < 1 ||
      Number(month) > 12 ||
      Number(day) < 1 ||
      Number(day) > days ||
      Number(hour) > 23 ||
      Number(minute) > 59 ||
      Number(second) > 59
    )
      throw new Error('日期或时间超出有效范围');
    milliseconds = Date.parse(value);
  } else {
    if (!/^[+-]?\d+(?:\.\d+)?$/.test(value)) throw new Error('时间戳必须是数字');
    milliseconds = Number(value) * (mode === 'seconds' ? 1000 : 1);
    if (!Number.isSafeInteger(milliseconds)) throw new Error('时间戳必须精确到整数毫秒');
  }
  const date = new Date(milliseconds);
  if (!Number.isFinite(date.getTime())) throw new Error('时间超出有效范围');
  return {
    seconds: String(milliseconds / 1000),
    milliseconds: String(milliseconds),
    iso: date.toISOString(),
    zoned: new Intl.DateTimeFormat('zh-CN', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
      timeZoneName: 'shortOffset',
    }).format(date),
  };
}

export type SizeUnit = 'px' | 'rem' | 'vw';
export function convertSize(input: string, unit: SizeUnit, rootSize: string, viewport: string) {
  if (![input, rootSize, viewport].every((value) => value.trim() && Number.isFinite(Number(value))))
    throw new Error('请输入有效的数值');
  const root = Number(rootSize);
  const width = Number(viewport);
  if (root <= 0 || width <= 0) throw new Error('根字号和视口宽度必须大于 0');
  const pixels = Number(input) * (unit === 'rem' ? root : unit === 'vw' ? width / 100 : 1);
  const values = { px: pixels, rem: pixels / root, vw: (pixels / width) * 100 };
  if (!Object.values(values).every(Number.isFinite)) throw new Error('数值过大');
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key, `${Number(value.toFixed(6))}${key}`]),
  ) as Record<SizeUnit, string>;
}

export function convertColor(input: string) {
  const value = input.trim();
  let rgb: number[];
  if (/^#?(?:[\da-f]{3}|[\da-f]{6})$/i.test(value)) {
    let hex = value.replace('#', '');
    if (hex.length === 3) hex = [...hex].map((char) => char + char).join('');
    rgb = [0, 2, 4].map((index) => parseInt(hex.slice(index, index + 2), 16));
  } else {
    const match = /^(rgb|hsl)\(([^()]+)\)$/i.exec(value);
    if (!match) throw new Error('支持 #HEX、rgb(r, g, b) 和 hsl(h, s%, l%)，暂不支持透明度');
    const parts = match[2]!.trim().split(/\s*,\s*|\s+/);
    if (parts.length !== 3 || parts.some((part) => !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)%?$/.test(part)))
      throw new Error('颜色需要三个有效分量');
    const [a = 0, b = 0, c = 0] = parts.map((part) => Number(part.replace('%', '')));
    if (![a, b, c].every(Number.isFinite)) throw new Error('颜色分量超出有效范围');
    if (match[1]!.toLowerCase() === 'rgb') {
      if (
        parts.some((part) => part.includes('%')) ||
        [a, b, c].some((n) => !Number.isInteger(n) || n < 0 || n > 255)
      )
        throw new Error('RGB 每个分量应为 0–255 的整数');
      rgb = [a, b, c];
    } else {
      if (
        parts[0]!.includes('%') ||
        !parts[1]!.endsWith('%') ||
        !parts[2]!.endsWith('%') ||
        b < 0 ||
        b > 100 ||
        c < 0 ||
        c > 100
      )
        throw new Error('HSL 的饱和度和亮度应为 0–100%');
      const h = (((a % 360) + 360) % 360) / 60;
      const chroma = ((1 - Math.abs((2 * c) / 100 - 1)) * b) / 100;
      const x = chroma * (1 - Math.abs((h % 2) - 1));
      const m = c / 100 - chroma / 2;
      rgb = [
        [chroma, x, 0],
        [x, chroma, 0],
        [0, chroma, x],
        [0, x, chroma],
        [x, 0, chroma],
        [chroma, 0, x],
      ][Math.floor(h)]!.map((n) => Math.round((n + m) * 255));
    }
  }
  const [r = 0, g = 0, b = 0] = rgb.map((n) => n / 255);
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    delta = max - min;
  const light = (max + min) / 2;
  const hue =
    delta === 0
      ? 0
      : ((max === r ? (g - b) / delta : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4) *
          60 +
          360) %
        360;
  const round = (n: number) => Number(n.toFixed(1));
  const hex = '#' + rgb.map((n) => n.toString(16).padStart(2, '0')).join('');
  const luminance = (channels: number[]) =>
    channels
      .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4))
      .reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i]!, 0);
  const lum = luminance([r, g, b]);
  return {
    hex,
    rgb: `rgb(${rgb.join(', ')})`,
    hsl: `hsl(${round(hue)}, ${round(delta === 0 ? 0 : (delta / (1 - Math.abs(2 * light - 1))) * 100)}%, ${round(light * 100)}%)`,
    hsb: `${round(hue)}°, ${round(max === 0 ? 0 : (delta / max) * 100)}%, ${round(max * 100)}%`,
    ink: lum > 0.179 ? '#111111' : '#ffffff',
    whiteContrast: (1.05 / (lum + 0.05)).toFixed(2),
    blackContrast: ((lum + 0.05) / 0.05).toFixed(2),
  };
}
