import { z } from 'zod';
import type { SessionEvent, SessionHeader, SessionLogOffset } from '@deepseek-ai/dsh-session';
import type { ProjectionDefinition } from '@deepseek-ai/dsh-session-projection';
import {
  createContextTimeline,
  foldContextTimeline,
  type ContextTimeline,
  type ContextTimelineEvent,
} from './logic/context-timeline.js';

declare module '@deepseek-ai/dsh-session-projection/types' {
  interface SessionProjectionMap {
    toolboxContextTimeline: ContextTimeline;
  }
  interface SessionProjectionStateMap {
    toolboxContextTimeline: ContextTimeline;
  }
}

const usagePointSchema = z.object({
  seq: z.number().int().nonnegative(),
  time: z.number().finite(),
  turn: z.number().int().nonnegative(),
  step: z.number().int().nonnegative(),
  promptTokens: z.number().int().nonnegative(),
  inputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  cacheReadTokens: z.number().int().nonnegative(),
  cacheWriteTokens: z.number().int().nonnegative(),
});

const markerSchema = z.object({
  seq: z.number().int().nonnegative(),
  time: z.number().finite(),
  kind: z.enum(['compaction', 'prune', 'injection', 'mode']),
  tokensRemoved: z.number().int().nonnegative().optional(),
  form: z.string().max(32).optional(),
  sourceKind: z.string().max(48).optional(),
  name: z.string().max(64).optional(),
  active: z.boolean().optional(),
});

const timelineSchema = z.object({
  requests: z.array(usagePointSchema).max(120),
  events: z.array(markerSchema).max(60),
});

type ClientProjectionDefinition = Omit<
  ProjectionDefinition<'toolboxContextTimeline', ContextTimeline>,
  'wire'
> & {
  wire: NonNullable<ProjectionDefinition<'toolboxContextTimeline', ContextTimeline>['wire']>;
};

export const toolboxContextTimelineProjection: ClientProjectionDefinition = {
  key: 'toolboxContextTimeline',
  stateVersion: 1,
  stateSchema: timelineSchema,
  init(_header: SessionHeader, _inheritedEventCount: SessionLogOffset) {
    return createContextTimeline();
  },
  apply(state: ContextTimeline, event: SessionEvent) {
    return foldContextTimeline(state, event as unknown as ContextTimelineEvent);
  },
  wire: {
    viewSchema: timelineSchema,
    view(state: ContextTimeline) {
      return state;
    },
  },
};
