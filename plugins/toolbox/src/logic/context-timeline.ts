import type {} from '@deepseek-ai/dsh-session-projection/types';

export type ContextUsagePoint = {
  seq: number;
  time: number;
  turn: number;
  step: number;
  promptTokens: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
};

export type ContextTimelineMarker = {
  seq: number;
  time: number;
  kind: 'compaction' | 'prune' | 'injection' | 'mode';
  tokensRemoved?: number;
  form?: string;
  sourceKind?: string;
  name?: string;
  active?: boolean;
};

export type ContextTimeline = {
  requests: ContextUsagePoint[];
  events: ContextTimelineMarker[];
};

declare module '@deepseek-ai/dsh-session-projection/types' {
  interface SessionProjectionMap {
    toolboxContextTimeline: ContextTimeline;
  }
  interface SessionProjectionStateMap {
    toolboxContextTimeline: ContextTimeline;
  }
}

export type ContextTimelineEvent = {
  seq: number;
  time: number;
  type: string;
  data: Record<string, unknown>;
};

const MAX_REQUESTS = 120;
const MAX_EVENTS = 60;

export function createContextTimeline(): ContextTimeline {
  return { requests: [], events: [] };
}

function tokenCount(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : undefined;
}

export function foldContextTimeline(
  state: ContextTimeline,
  event: ContextTimelineEvent,
): ContextTimeline {
  if (event.type === 'user/message') {
    const source = event.data.source;
    if (!source || typeof source !== 'object') return state;
    const details = source as Record<string, unknown>;
    const sourceKind = typeof details.kind === 'string' ? details.kind : undefined;
    // Direct human prompts use the built-in `user` source. Other source kinds
    // are host/plugin context injections; keep attribution only, never content.
    if (!sourceKind || sourceKind === 'user') return state;
    const marker: ContextTimelineMarker = {
      seq: event.seq,
      time: event.time,
      kind: 'injection',
      sourceKind: sourceKind.slice(0, 48),
      ...(typeof details.form === 'string' ? { form: details.form.slice(0, 32) } : {}),
      ...(typeof details.name === 'string' ? { name: details.name.slice(0, 64) } : {}),
    };
    return { ...state, events: [...state.events, marker].slice(-MAX_EVENTS) };
  }

  if (event.type === 'plan/mode' && typeof event.data.active === 'boolean') {
    const marker: ContextTimelineMarker = {
      seq: event.seq,
      time: event.time,
      kind: 'mode',
      active: event.data.active,
    };
    return { ...state, events: [...state.events, marker].slice(-MAX_EVENTS) };
  }

  if (event.type === 'assistant/message') {
    const usage = event.data.usage;
    if (!usage || typeof usage !== 'object') return state;
    const buckets = usage as Record<string, unknown>;
    const inputTokens = tokenCount(buckets.inputTokens);
    const outputTokens = tokenCount(buckets.outputTokens);
    if (inputTokens === undefined || outputTokens === undefined) return state;
    const cacheReadTokens = tokenCount(buckets.cacheReadTokens) ?? 0;
    const cacheWriteTokens = tokenCount(buckets.cacheWriteTokens) ?? 0;
    const request: ContextUsagePoint = {
      seq: event.seq,
      time: event.time,
      turn: tokenCount(event.data.turn) ?? 0,
      step: tokenCount(event.data.step) ?? 0,
      promptTokens: inputTokens + cacheReadTokens + cacheWriteTokens,
      inputTokens,
      outputTokens,
      cacheReadTokens,
      cacheWriteTokens,
    };
    return {
      ...state,
      requests: [...state.requests, request].slice(-MAX_REQUESTS),
    };
  }

  const kind =
    event.type === 'compaction/summary'
      ? 'compaction'
      : event.type === 'compaction/prune'
        ? 'prune'
        : undefined;
  if (!kind) return state;
  const tokensRemoved = tokenCount(event.data.shadowedTokenCount);
  const marker: ContextTimelineMarker = {
    seq: event.seq,
    time: event.time,
    kind,
    ...(tokensRemoved === undefined ? {} : { tokensRemoved }),
  };
  return { ...state, events: [...state.events, marker].slice(-MAX_EVENTS) };
}
