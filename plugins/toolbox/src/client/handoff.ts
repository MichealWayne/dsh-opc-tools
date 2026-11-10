import { useSyncExternalStore } from 'react';

export interface ChatHandoff {
  id: number;
  text: string;
}

const handoffs = new Map<string, ChatHandoff>();
const listeners = new Map<string, Set<() => void>>();
let nextId = 0;

export function getChatHandoff(sessionId: string): ChatHandoff | undefined {
  return handoffs.get(sessionId);
}

export function stageChatText(sessionId: string, text: string): boolean {
  if (!text.trim() || text.length > 1_000_000) return false;
  // Keep only recent session handoffs, in memory; never persist conversation text.
  handoffs.delete(sessionId);
  handoffs.set(sessionId, { id: ++nextId, text });
  if (handoffs.size > 32) {
    const oldest = handoffs.keys().next().value!;
    handoffs.delete(oldest);
    listeners.get(oldest)?.forEach((listener) => listener());
  }
  listeners.get(sessionId)?.forEach((listener) => listener());
  return true;
}

export function clearChatHandoff(sessionId: string): void {
  handoffs.delete(sessionId);
  listeners.get(sessionId)?.forEach((listener) => listener());
}

export function clearChatHandoffs(): void {
  handoffs.clear();
  listeners.forEach((sessionListeners) => sessionListeners.forEach((listener) => listener()));
}

export function useChatHandoff(sessionId: string): ChatHandoff | undefined {
  return useSyncExternalStore(
    (onChange) => {
      let sessionListeners = listeners.get(sessionId);
      if (!sessionListeners) {
        sessionListeners = new Set();
        listeners.set(sessionId, sessionListeners);
      }
      sessionListeners.add(onChange);
      return () => {
        sessionListeners?.delete(onChange);
        if (sessionListeners?.size === 0) listeners.delete(sessionId);
      };
    },
    () => getChatHandoff(sessionId),
    () => undefined,
  );
}
