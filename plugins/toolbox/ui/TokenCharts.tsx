import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts/core';
import type { EChartsCoreOption, EChartsType } from 'echarts/core';
import { BarChart, HeatmapChart, PieChart } from 'echarts/charts';
import {
  DataZoomComponent,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  MarkPointComponent,
  TooltipComponent,
  VisualMapPiecewiseComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import {
  getDailyTotals,
  getHourlyTotals,
  sourceIsObserved,
  TOKEN_SOURCES,
  type TokenEvidence,
  type TokenSourceName,
} from '../src/logic/token-report';

echarts.use([
  BarChart,
  HeatmapChart,
  PieChart,
  DataZoomComponent,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  MarkPointComponent,
  TooltipComponent,
  VisualMapPiecewiseComponent,
  CanvasRenderer,
]);

const number = new Intl.NumberFormat('zh-CN');
const compactNumber = new Intl.NumberFormat('zh-CN', {
  notation: 'compact',
  maximumFractionDigits: 1,
});
const sourceColors: Record<TokenSourceName, string> = {
  Codex: '#6278e8',
  'Claude Code': '#d98954',
  OpenCode: '#37a985',
  'DeepSeek Harness': '#9a70d6',
  Pi: '#cf6790',
  Antigravity: '#4b9cc4',
};
const componentLabels = [
  ['input_tokens', 'Input'],
  ['output_tokens', 'Output'],
  ['cache_read_tokens', 'Cache read'],
  ['cache_write_tokens', 'Cache write'],
] as const;
const componentColors = ['#6278e8', '#d98954', '#37a985', '#9a70d6'];

type ChartPalette = { text: string; muted: string; surface: string; line: string; soft: string };
type BaseChartOption = {
  animationDuration: number;
  textStyle: { color: string; fontFamily: string };
  tooltip: {
    trigger: 'axis';
    confine: boolean;
    backgroundColor: string;
    borderColor: string;
    borderWidth: number;
    padding: [number, number];
    extraCssText: string;
    textStyle: { color: string };
    axisPointer: { type: 'shadow' };
  };
};
type TooltipItem = {
  name?: string;
  value?: unknown;
  percent?: number;
  seriesName?: string;
  axisValue?: string | number;
  marker?: string;
};
type TooltipRaw = TooltipItem | TooltipItem[];
type ChartProps = {
  buildOption: (palette: ChartPalette) => EChartsCoreOption;
  height: number;
  width?: number;
  className?: string;
  onDatumClick?: (name: string, seriesName?: string) => void;
};

function readPalette(element: HTMLElement): ChartPalette {
  const root = element.closest('.dsh-toolbox') ?? element;
  const styles = getComputedStyle(root);
  return {
    text: styles.getPropertyValue('--tb-text').trim() || '#202637',
    muted: styles.getPropertyValue('--tb-muted').trim() || '#737c91',
    surface: styles.getPropertyValue('--tb-surface').trim() || '#ffffff',
    line: styles.getPropertyValue('--tb-line').trim() || '#e7eaf2',
    soft: styles.getPropertyValue('--tb-soft').trim() || '#edf0ff',
  };
}

function blendColor(foreground: string, background: string, amount: number): string {
  const parse = (color: string) =>
    color
      .match(/[\da-f]{2}/gi)
      ?.slice(0, 3)
      .map((part) => Number.parseInt(part, 16));
  const front = parse(foreground);
  const back = parse(background);
  if (!front || !back || front.length !== 3 || back.length !== 3) return foreground;
  return `#${front
    .map((channel, index) =>
      Math.round(channel * amount + back[index]! * (1 - amount))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

function Chart({ buildOption, height, width, className, onDatumClick }: ChartProps) {
  const elementRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<EChartsType | undefined>(undefined);
  const [palette, setPalette] = useState<ChartPalette>({
    text: '#202637',
    muted: '#737c91',
    surface: '#ffffff',
    line: '#e7eaf2',
    soft: '#edf0ff',
  });

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    const instance = echarts.init(element, undefined, { renderer: 'canvas' });
    instanceRef.current = instance;
    const root = element.closest('.dsh-toolbox') ?? element;
    const updatePalette = () => setPalette(readPalette(element));
    updatePalette();
    const resizeObserver = new ResizeObserver(() => instance.resize());
    resizeObserver.observe(element);
    const themeObserver = new MutationObserver(updatePalette);
    themeObserver.observe(root, {
      attributes: true,
      attributeFilter: ['data-theme', 'class', 'style'],
    });
    return () => {
      resizeObserver.disconnect();
      themeObserver.disconnect();
      instance.dispose();
      instanceRef.current = undefined;
    };
  }, []);

  useEffect(() => {
    instanceRef.current?.setOption(buildOption(palette), { notMerge: true, lazyUpdate: true });
  }, [buildOption, palette]);

  useEffect(() => {
    const chart = instanceRef.current;
    if (!chart || !onDatumClick) return;
    const select = ({ name, seriesName }: { name?: string; seriesName?: string }) => {
      if (name) onDatumClick(name, seriesName);
    };
    chart.on('click', 'series', select);
    return () => {
      chart.off('click', select);
    };
  }, [onDatumClick]);

  return (
    <div
      className={className}
      ref={elementRef}
      style={{ height, width: width ?? '100%', minWidth: width ?? 0 }}
      aria-label="交互式 Token 图表"
    />
  );
}

function commonOption(palette: ChartPalette): BaseChartOption {
  return {
    animationDuration: 450,
    textStyle: { color: palette.text, fontFamily: 'inherit' },
    tooltip: {
      trigger: 'axis',
      confine: true,
      backgroundColor: palette.surface,
      borderColor: palette.line,
      borderWidth: 1,
      padding: [9, 12],
      extraCssText: 'border-radius: 10px; box-shadow: 0 8px 24px rgba(20, 30, 55, .14);',
      textStyle: { color: palette.text },
      axisPointer: { type: 'shadow' },
    },
  };
}

type DayChartProps = {
  evidence: TokenEvidence;
  dates: string[];
  selectedDay?: string;
  onDaySelect?: (day: string, source?: TokenSourceName) => void;
};

function Heatmap({ evidence, dates, onDaySelect, selectedDay }: DayChartProps) {
  const observed = TOKEN_SOURCES.some((source) => sourceIsObserved(evidence.sources[source]));
  const projection = useMemo(() => {
    if (!dates.length) return undefined;
    const daily = getDailyTotals(evidence);
    const firstDate = new Date(`${dates[0]}T00:00:00Z`);
    const firstWeekday = (firstDate.getUTCDay() + 6) % 7;
    const weekCount = Math.ceil((dates.length + firstWeekday) / 7);
    const values = dates.map((date) => Math.max(0, daily[date] ?? 0));
    const positive = values.filter((value) => value > 0).sort((a, b) => a - b);
    const rankByValue = new Map<number, number>();
    positive.forEach((value, index) => rankByValue.set(value, index + 1));
    const data = dates.map((date, index) => {
      const value = values[index]!;
      const rank = rankByValue.get(value) ?? 0;
      const percentile = value > 0 && positive.length ? rank / positive.length : 0;
      const level = value > 0 ? Math.min(4, Math.max(1, Math.ceil(percentile * 4))) : 0;
      const dateValue = new Date(`${date}T00:00:00Z`);
      const week = Math.floor((index + firstWeekday) / 7);
      const weekday = (dateValue.getUTCDay() + 6) % 7;
      return { name: date, value: [week, weekday, level, value] };
    });
    const monthLabels = Array.from({ length: weekCount }, (_, week) => {
      const weekDateIndex = Math.max(0, week * 7 - firstWeekday);
      const date = dates[weekDateIndex];
      if (!date) return '';
      const month = date.slice(5, 7);
      const prevDate = dates[Math.max(0, (week - 1) * 7 - firstWeekday)];
      return week === 0 || month !== prevDate?.slice(5, 7) ? `${Number(month)}月` : '';
    });
    return {
      data,
      monthLabels,
      width: Math.min(7200, weekCount * 14 + 56),
    };
  }, [dates, evidence]);
  const selectedCoord = useMemo(
    () =>
      selectedDay
        ? projection?.data.find((item) => item.name === selectedDay)?.value.slice(0, 2)
        : undefined,
    [projection, selectedDay],
  );
  const handleDatumClick = useCallback((day: string) => onDaySelect?.(day), [onDaySelect]);
  const buildOption = useCallback(
    (palette: ChartPalette) => ({
      ...commonOption(palette),
      tooltip: {
        ...commonOption(palette).tooltip,
        trigger: 'item' as const,
        formatter: (raw: TooltipRaw) => {
          const item = Array.isArray(raw) ? raw[0] : raw;
          const value = Array.isArray(item?.value) ? Number(item.value[3]) : 0;
          return `${item?.name ?? ''}<br/>${number.format(value)} tokens`;
        },
      },
      grid: { top: 25, left: 42, right: 14, bottom: 15 },
      xAxis: {
        type: 'category' as const,
        data: projection?.monthLabels.map((label, index) => label || `${index}`) ?? [],
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: palette.muted,
          fontSize: 10,
          interval: 0,
          formatter: (label: string) => (/^\d+$/.test(label) ? '' : label),
        },
        splitLine: { show: false },
      },
      yAxis: {
        type: 'category' as const,
        data: ['周一', '周二', '周三', '周四', '周五', '周六', '周日'],
        inverse: true,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: palette.muted, fontSize: 9, margin: 8 },
        splitLine: { show: false },
      },
      visualMap: {
        type: 'piecewise' as const,
        show: false,
        dimension: 2,
        pieces: [0.2, 0.3, 0.52, 0.76, 1].map((intensity, level) => ({
          value: level,
          color: blendColor(level === 0 ? '#8c959f' : '#2da44e', palette.surface, intensity),
        })),
      },
      series: [
        {
          type: 'heatmap' as const,
          data: projection?.data ?? [],
          itemStyle: { borderColor: palette.surface, borderWidth: 2, borderRadius: 2 },
          emphasis: {
            itemStyle: {
              borderColor: palette.text,
              borderWidth: 1,
              shadowBlur: 7,
              shadowColor: 'rgba(20, 30, 55, .26)',
            },
          },
          ...(selectedCoord
            ? {
                markPoint: {
                  symbol: 'roundRect',
                  symbolSize: [18, 18],
                  data: [{ name: selectedDay, coord: selectedCoord }],
                  itemStyle: { color: 'transparent', borderColor: '#f59e0b', borderWidth: 2 },
                  label: { show: false },
                },
              }
            : {}),
        },
      ],
    }),
    [projection, selectedCoord, selectedDay],
  );
  if (!projection || !observed) return <p className="tb-hint">当前区间没有可绘制的每日数据。</p>;
  const { width } = projection;
  // Keep the plot area at roughly one 14px cell per week. A wide minimum
  // stretches short ranges into horizontal rectangles instead of GitHub-like squares.

  return (
    <div className="tb-token-echart-scroll">
      <Chart
        className="tb-token-echart"
        width={width}
        height={138}
        onDatumClick={handleDatumClick}
        buildOption={buildOption}
      />
      <div className="tb-token-heatmap-footer">
        <small>颜色按当前区间的每日正用量分位分级</small>
        <div className="tb-token-heatmap-scale" aria-label="由低到高">
          <span>少</span>
          {[0, 1, 2, 3, 4].map((level) => (
            <i className={`level-${level}`} key={level} />
          ))}
          <span>多</span>
        </div>
      </div>
    </div>
  );
}

function SourceShare({
  evidence,
  total,
  onSourceSelect,
}: {
  evidence: TokenEvidence;
  total: number;
  onSourceSelect?: (source: TokenSourceName) => void;
}) {
  const data = useMemo(
    () =>
      TOKEN_SOURCES.flatMap((source) => {
        const stats = evidence.sources[source];
        if (!sourceIsObserved(stats)) return [];
        return [
          {
            name: source,
            value: Math.max(0, stats?.total_tokens ?? 0),
            itemStyle: { color: sourceColors[source] },
          },
        ];
      }),
    [evidence],
  );
  const handleDatumClick = useCallback(
    (source: string) => {
      const selectedSource = TOKEN_SOURCES.find((candidate) => candidate === source);
      if (selectedSource) onSourceSelect?.(selectedSource);
    },
    [onSourceSelect],
  );
  const buildOption = useCallback(
    (palette: ChartPalette) => ({
      ...commonOption(palette),
      tooltip: {
        ...commonOption(palette).tooltip,
        trigger: 'item' as const,
        formatter: (raw: TooltipRaw) => {
          const item = Array.isArray(raw) ? raw[0] : raw;
          const value = Number(item?.value ?? 0);
          return `${item?.name ?? ''}<br/>${number.format(value)} tokens (${Number(item?.percent ?? 0).toFixed(1)}%)`;
        },
      },
      series: [
        {
          type: 'pie' as const,
          radius: ['52%', '74%'],
          center: ['50%', '50%'],
          avoidLabelOverlap: false,
          minShowLabelAngle: 0,
          itemStyle: { borderColor: palette.surface, borderWidth: 3, borderRadius: 5 },
          label: {
            show: true,
            position: 'outside' as const,
            color: palette.text,
            formatter: '{d}%',
            fontSize: 10,
          },
          labelLayout: { hideOverlap: false, moveOverlap: 'shiftY' as const, bleedMargin: 6 },
          labelLine: { show: true, length: 8, length2: 6, lineStyle: { color: palette.muted } },
          emphasis: { scale: true, scaleSize: 7 },
          data,
        },
      ],
      graphic: [
        {
          type: 'text' as const,
          left: 'center',
          top: 'center',
          style: {
            text: `${compactNumber.format(total)}\n观测 tokens`,
            textAlign: 'center' as const,
            fill: palette.text,
            fontSize: 13,
            lineHeight: 21,
          },
        },
      ],
    }),
    [data, total],
  );
  if (!data.length || !total) return <p className="tb-hint">当前区间没有可用的来源用量。</p>;
  return (
    <div className="tb-token-share-chart">
      <Chart
        className="tb-token-echart"
        height={300}
        onDatumClick={handleDatumClick}
        buildOption={buildOption}
      />
      <div className="tb-token-share-legend" role="list" aria-label="来源占比图例">
        {data.map((item) => (
          <button
            className="tb-token-share-legend-item"
            key={item.name}
            type="button"
            role="listitem"
            onClick={() => onSourceSelect?.(item.name)}
          >
            <i style={{ backgroundColor: sourceColors[item.name] }} />
            <span>{item.name}</span>
            <strong>{((item.value / total) * 100).toFixed(1)}%</strong>
          </button>
        ))}
      </div>
    </div>
  );
}

function DailyTrend({ evidence, dates, onDaySelect, selectedDay }: DayChartProps) {
  const sources = useMemo(
    () => TOKEN_SOURCES.filter((source) => sourceIsObserved(evidence.sources[source])),
    [evidence],
  );
  const handleDatumClick = useCallback(
    (day: string, source?: string) =>
      onDaySelect?.(
        day,
        TOKEN_SOURCES.find((candidate) => candidate === source),
      ),
    [onDaySelect],
  );
  const width = dates.length > 24 ? Math.min(7200, dates.length * 18) : undefined;
  const buildOption = useCallback(
    (palette: ChartPalette) => ({
      ...commonOption(palette),
      tooltip: {
        ...commonOption(palette).tooltip,
        trigger: 'axis' as const,
        formatter: (raw: TooltipRaw) => {
          const items = Array.isArray(raw) ? raw : [raw];
          const date = String(items[0]?.axisValue ?? items[0]?.name ?? '');
          const total = items.reduce((sum, item) => sum + Math.max(0, Number(item.value ?? 0)), 0);
          const rows = items
            .filter((item) => Number(item.value ?? 0) > 0)
            .map(
              (item) =>
                `${item.marker ?? ''}${item.seriesName ?? ''}　${number.format(Number(item.value))}`,
            );
          return `<strong>${date}</strong><br/>${rows.join('<br/>')}<br/><strong>总计　${number.format(total)} tokens</strong>`;
        },
      },
      grid: { top: 42, left: 64, right: 22, bottom: 66 },
      legend: { type: 'scroll' as const, top: 0, textStyle: { color: palette.muted } },
      xAxis: {
        type: 'category' as const,
        data: dates,
        boundaryGap: true,
        axisLine: { lineStyle: { color: palette.line } },
        axisTick: { show: false },
        axisLabel: {
          color: palette.muted,
          formatter: (value: string) => value.slice(5),
          hideOverlap: true,
        },
      },
      yAxis: {
        type: 'value' as const,
        axisLabel: {
          color: palette.muted,
          formatter: (value: number) => compactNumber.format(value),
        },
        splitLine: { lineStyle: { color: palette.line, type: 'dashed' } },
      },
      dataZoom: [
        { type: 'inside' as const, xAxisIndex: 0 },
        {
          type: 'slider' as const,
          xAxisIndex: 0,
          height: 18,
          bottom: 18,
          borderColor: palette.line,
          fillerColor: `${palette.soft}aa`,
          textStyle: { color: palette.muted },
        },
      ],
      series: sources.map((source) => ({
        name: source,
        type: 'bar' as const,
        stack: 'tokens',
        barMaxWidth: 18,
        barMinWidth: 3,
        itemStyle: { color: sourceColors[source] },
        emphasis: { focus: 'series' as const },
        data: dates.map((date) => Math.max(0, evidence.sources[source]?.daily?.[date] ?? 0)),
        ...(selectedDay
          ? {
              markLine: {
                symbol: 'none',
                data: [{ xAxis: selectedDay }],
                lineStyle: { color: '#f59e0b', width: 2 },
                label: { show: false },
              },
            }
          : {}),
      })),
    }),
    [dates, evidence, selectedDay, sources],
  );
  if (!dates.length || !sources.length)
    return <p className="tb-hint">当前区间没有可绘制的每日数据。</p>;
  return (
    <div className="tb-token-echart-scroll">
      <Chart
        className="tb-token-echart"
        width={width}
        height={300}
        onDatumClick={handleDatumClick}
        buildOption={buildOption}
      />
    </div>
  );
}

function HourlyTrend({ evidence }: { evidence: TokenEvidence }) {
  const hourly = getHourlyTotals(evidence);
  const hours = Array.from({ length: 24 }, (_, hour) => `${String(hour).padStart(2, '0')}:00`);
  const peak = Math.max(...hours.map((hour) => hourly[hour] ?? 0));
  return (
    <Chart
      className="tb-token-echart"
      height={230}
      buildOption={(palette) => ({
        ...commonOption(palette),
        tooltip: {
          ...commonOption(palette).tooltip,
          formatter: (raw: TooltipRaw) => {
            const item = Array.isArray(raw) ? raw[0] : raw;
            return `<strong>${item?.name ?? ''}</strong><br/>${number.format(Number(item?.value ?? 0))} tokens`;
          },
        },
        grid: { top: 18, left: 52, right: 12, bottom: 38 },
        xAxis: {
          type: 'category',
          data: hours,
          axisLabel: { color: palette.muted, interval: 2 },
          axisLine: { lineStyle: { color: palette.line } },
          axisTick: { show: false },
        },
        yAxis: {
          type: 'value',
          axisLabel: {
            color: palette.muted,
            formatter: (value: number) => compactNumber.format(value),
          },
          splitLine: { lineStyle: { color: palette.line, type: 'dashed' } },
        },
        series: [
          {
            name: 'Tokens',
            type: 'bar',
            barMaxWidth: 24,
            showBackground: true,
            backgroundStyle: { color: palette.soft, borderRadius: [5, 5, 0, 0] },
            itemStyle: {
              color: (params: { value?: unknown }) =>
                Number(params.value ?? 0) === peak && peak > 0 ? '#d98954' : '#6278e8',
              borderRadius: [4, 4, 0, 0],
            },
            data: hours.map((hour) => hourly[hour] ?? 0),
          },
        ],
      })}
    />
  );
}

function Composition({ evidence }: { evidence: TokenEvidence }) {
  const rows = TOKEN_SOURCES.flatMap((source) => {
    const stats = evidence.sources[source];
    if (!sourceIsObserved(stats)) return [];
    const values = componentLabels.map(([key]) => Math.max(0, stats?.[key] ?? 0));
    return values.some((value) => value > 0) ? [{ source, values }] : [];
  });
  if (!rows.length) return <p className="tb-hint">当前来源没有可用的分项数据。</p>;
  return (
    <Chart
      className="tb-token-echart"
      height={Math.max(230, rows.length * 48 + 54)}
      buildOption={(palette) => ({
        ...commonOption(palette),
        tooltip: {
          ...commonOption(palette).tooltip,
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
        },
        legend: {
          type: 'scroll',
          top: 0,
          textStyle: { color: palette.muted },
          data: componentLabels.map(([, label]) => label),
        },
        grid: { top: 38, left: 120, right: 24, bottom: 18 },
        xAxis: {
          type: 'value',
          axisLabel: {
            color: palette.muted,
            formatter: (value: number) => compactNumber.format(value),
          },
          splitLine: { lineStyle: { color: palette.line, type: 'dashed' } },
        },
        yAxis: {
          type: 'category',
          data: rows.map((row) => row.source),
          axisLabel: { color: palette.muted },
          axisLine: { show: false },
          axisTick: { show: false },
        },
        series: componentLabels.map(([, label], index) => ({
          name: label,
          type: 'bar' as const,
          stack: 'components',
          barMaxWidth: 22,
          itemStyle: { color: componentColors[index] },
          emphasis: { focus: 'series' as const },
          data: rows.map((row) => row.values[index]),
        })),
      })}
    />
  );
}

export { Composition, DailyTrend, Heatmap, HourlyTrend, SourceShare, sourceColors };
