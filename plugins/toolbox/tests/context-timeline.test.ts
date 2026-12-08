import { describe, expect, it } from 'vitest';
import { createContextTimeline, foldContextTimeline } from '../src/logic/context-timeline.js';

describe('toolbox context timeline projection', () => {
  it('records provider usage per request and marks compaction and pruning', () => {
    const first = foldContextTimeline(createContextTimeline(), {
      seq: 1,
      time: 1_700_000_000_000,
      type: 'assistant/message',
      data: {
        turn: 1,
        step: 2,
        usage: {
          inputTokens: 120,
          outputTokens: 24,
          cacheReadTokens: 40,
          cacheWriteTokens: 3,
        },
      },
    });
    const compacted = foldContextTimeline(first, {
      seq: 2,
      time: 1_700_000_001_000,
      type: 'compaction/summary',
      data: { shadowedTokenCount: 640, shadowedSeqs: [1] },
    });
    const pruned = foldContextTimeline(compacted, {
      seq: 3,
      time: 1_700_000_002_000,
      type: 'compaction/prune',
      data: { shadowedTokenCount: 80 },
    });

    expect(pruned.requests).toEqual([
      {
        seq: 1,
        time: 1_700_000_000_000,
        turn: 1,
        step: 2,
        promptTokens: 163,
        inputTokens: 120,
        outputTokens: 24,
        cacheReadTokens: 40,
        cacheWriteTokens: 3,
      },
    ]);
    expect(pruned.events).toEqual([
      { seq: 2, time: 1_700_000_001_000, kind: 'compaction', tokensRemoved: 640 },
      { seq: 3, time: 1_700_000_002_000, kind: 'prune', tokensRemoved: 80 },
    ]);
  });

  it('ignores unrelated and incomplete usage events', () => {
    const initial = createContextTimeline();
    expect(
      foldContextTimeline(initial, {
        seq: 1,
        time: 1_700_000_000_000,
        type: 'tool/result',
        data: {},
      }),
    ).toBe(initial);
    expect(
      foldContextTimeline(initial, {
        seq: 2,
        time: 1_700_000_000_000,
        type: 'assistant/message',
        data: { usage: { outputTokens: 10 } },
      }),
    ).toBe(initial);
  });

  it('marks context injections and plan-mode changes without retaining message content', () => {
    const directPrompt = foldContextTimeline(createContextTimeline(), {
      seq: 1,
      time: 1_700_000_000_000,
      type: 'user/message',
      data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'private prompt' }] },
    });
    const injected = foldContextTimeline(directPrompt, {
      seq: 2,
      time: 1_700_000_001_000,
      type: 'user/message',
      data: {
        source: { kind: 'skill-invocation', form: 'instructions', name: 'review' },
        content: [{ type: 'text', text: 'private injected instructions' }],
      },
    });
    const plan = foldContextTimeline(injected, {
      seq: 3,
      time: 1_700_000_002_000,
      type: 'plan/mode',
      data: { active: true },
    });

    expect(plan.events).toEqual([
      {
        seq: 2,
        time: 1_700_000_001_000,
        kind: 'injection',
        sourceKind: 'skill-invocation',
        form: 'instructions',
        name: 'review',
      },
      { seq: 3, time: 1_700_000_002_000, kind: 'mode', active: true },
    ]);
    expect(JSON.stringify(plan)).not.toContain('private');
  });

  it('keeps only the most recent request and context-event windows', () => {
    let timeline = createContextTimeline();
    for (let seq = 1; seq <= 125; seq += 1) {
      timeline = foldContextTimeline(timeline, {
        seq,
        time: 1_700_000_000_000 + seq,
        type: 'assistant/message',
        data: { turn: seq, step: 1, usage: { inputTokens: seq, outputTokens: 1 } },
      });
    }
    for (let seq = 126; seq <= 190; seq += 1) {
      timeline = foldContextTimeline(timeline, {
        seq,
        time: 1_700_000_000_000 + seq,
        type: seq % 2 ? 'compaction/summary' : 'compaction/prune',
        data: { shadowedTokenCount: seq },
      });
    }

    expect(timeline.requests).toHaveLength(120);
    expect(timeline.requests[0]?.seq).toBe(6);
    expect(timeline.events).toHaveLength(60);
    expect(timeline.events[0]?.seq).toBe(131);
  });
});
