import { describe, expect, it } from 'vitest';
import { convertColor, convertSize, convertTime } from '../src/logic/converters.js';
import { convertTailwindClasses } from '../src/logic/tailwind.js';
import { fitDimensions, optimizeImage } from '../ui/logic/image.js';

describe('time conversion', () => {
  it('distinguishes milliseconds and seconds including zero and negative timestamps', () => {
    expect(convertTime('0', 'milliseconds', 'UTC').iso).toBe('1970-01-01T00:00:00.000Z');
    expect(convertTime('-1.5', 'seconds', 'UTC').milliseconds).toBe('-1500');
    expect(convertTime('1000', 'milliseconds', 'UTC').seconds).toBe('1');
  });
  it('normalizes explicit timezones and rejects ambiguous and impossible dates', () => {
    expect(convertTime('2024-02-29T08:00:00+08:00', 'iso', 'UTC').iso).toBe(
      '2024-02-29T00:00:00.000Z',
    );
    for (const value of [
      '2025-02-29T00:00:00Z',
      '2024-04-31T00:00:00Z',
      '2024-01-01T24:00:00Z',
      '2024-01-01T12:00:00',
      '',
    ]) {
      expect(() => convertTime(value, 'iso', 'UTC')).toThrow();
    }
    expect(() => convertTime('Infinity', 'seconds', 'UTC')).toThrow();
    expect(() => convertTime('0.01', 'milliseconds', 'UTC')).toThrow();
    expect(() => convertTime('8640000000000001', 'milliseconds', 'UTC')).toThrow();
  });
  it('handles daylight saving time via the selected IANA zone', () => {
    expect(convertTime('2026-07-01T12:00:00Z', 'iso', 'America/New_York').zoned).toContain(
      '08:00:00',
    );
    expect(convertTime('2026-01-01T12:00:00Z', 'iso', 'America/New_York').zoned).toContain(
      '07:00:00',
    );
  });
});

describe('color conversion', () => {
  it('handles short hex, RGB and hue wrapping', () => {
    expect(convertColor('#abc').hex).toBe('#aabbcc');
    expect(convertColor('rgb(255, 0, 0)').hsl).toBe('hsl(0, 100%, 50%)');
    expect(convertColor('hsl(-120, 100%, 50%)').hex).toBe('#0000ff');
    expect(convertColor('hsl(360, 100%, 50%)').hex).toBe('#ff0000');
  });
  it('keeps achromatic results finite and contrast values accurate', () => {
    expect(convertColor('#000').hsl).toBe('hsl(0, 0%, 0%)');
    expect(convertColor('#fff').hsb).toBe('0°, 0%, 100%');
    expect(convertColor('#fff').blackContrast).toBe('21.00');
  });
  it('rejects malformed values and alpha instead of silently discarding it', () => {
    for (const value of [
      '#ff000080',
      'rgb(256,0,0)',
      'rgb(1.1,0,0)',
      'rgba(1,2,3,.5)',
      'hsl(0,101%,50%)',
      'hsl(0,50,50)',
      'rgb(,,)',
    ])
      expect(() => convertColor(value)).toThrow();
  });
});

describe('size conversion', () => {
  it('keeps viewport width independent of root font size', () => {
    expect(convertSize('16', 'px', '16', '400')).toEqual({ px: '16px', rem: '1rem', vw: '4vw' });
    expect(convertSize('10', 'vw', '20', '375')).toEqual({
      px: '37.5px',
      rem: '1.875rem',
      vw: '10vw',
    });
    expect(convertSize('-1.5', 'rem', '16', '375').px).toBe('-24px');
  });
  it('does not turn empty settings into zeros', () => {
    for (const settings of [
      ['', '375'],
      ['0', '375'],
      ['16', '0'],
      ['16', 'NaN'],
    ])
      expect(() => convertSize('16', 'px', settings[0]!, settings[1]!)).toThrow();
    expect(() => convertSize('1e308', 'rem', '1e308', '375')).toThrow();
  });
});

describe('Tailwind migration', () => {
  it('converts responsive and pseudo rules, deduplicating inputs', () => {
    const result = convertTailwindClasses('flex flex md:p-8 hover:bg-white w-[42px] custom-class');
    expect(result.convertedCount).toBe(4);
    expect(result.css).toContain('@media (min-width: 768px)');
    expect(result.css).toContain(':hover');
    expect(result.css).toContain('width: 42px');
    expect(result.unsupported).toEqual(['custom-class']);
  });
  it('reports unsafe arbitrary values and unsupported variants', () => {
    const result = convertTailwindClasses(
      'bg-[url(https://example.com)] x:p-4 text-[red;display:none] __proto__:flex constructor-[red]',
    );
    expect(result.convertedCount).toBe(0);
    expect(result.unsupported).toHaveLength(5);
  });
});

describe('image constraints', () => {
  it('preserves aspect ratio without upscaling', () => {
    expect(fitDimensions(1200, 800, 600, 600)).toEqual({ width: 600, height: 400 });
    expect(fitDimensions(20, 10, 100, 100)).toEqual({ width: 20, height: 10 });
  });
  it('rejects unsupported, malformed and oversized files before decoding', async () => {
    const options = {
      format: 'image/webp' as const,
      quality: 0.8,
      allowResize: false,
      background: '#ffffff',
    };
    await expect(
      optimizeImage(new File(['x'], 'x.gif', { type: 'image/gif' }), options),
    ).rejects.toThrow('unsupported');
    await expect(
      optimizeImage(new File(['bad'], 'x.png', { type: 'image/png' }), options),
    ).rejects.toThrow('decodeFailed');
    await expect(
      optimizeImage(new File(['x'], 'x.png', { type: 'image/png' }), { ...options, maxWidth: 0 }),
    ).rejects.toThrow('invalidDimensions');
    const controller = new AbortController();
    controller.abort();
    await expect(
      optimizeImage(new File(['x'], 'x.png', { type: 'image/png' }), options, controller.signal),
    ).rejects.toThrow('Aborted');
  });
});
