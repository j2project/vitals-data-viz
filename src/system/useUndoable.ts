import { useCallback, useReducer } from 'react';

interface History<S> {
  past: readonly S[];
  now: S;
  message: string | null;
}
type Step<S> =
  | { do: 'set'; next: (s: S) => S; message: string }
  | { do: 'quiet'; next: (s: S) => S }
  | { do: 'undo' }
  | { do: 'dismiss' };

function step<S>(h: History<S>, a: Step<S>): History<S> {
  switch (a.do) {
    case 'set': {
      const now = a.next(h.now);
      return now === h.now ? h : { past: [...h.past, h.now], now, message: a.message };
    }
    case 'quiet':
      return { ...h, now: a.next(h.now) };
    case 'undo': {
      const prev = h.past.at(-1);
      return prev === undefined ? h : { past: h.past.slice(0, -1), now: prev, message: null };
    }
    case 'dismiss':
      return { ...h, message: null };
  }
}

/** State with undo. Every recorded change carries the sentence shown in the undo bar. */
export function useUndoable<S>(initial: S) {
  const [h, dispatch] = useReducer(step<S>, { past: [], now: initial, message: null });
  return {
    state: h.now,
    message: h.message,
    canUndo: h.past.length > 0,
    change: useCallback(
      (next: (s: S) => S, message: string) => dispatch({ do: 'set', next, message }),
      [],
    ),
    quiet: useCallback((next: (s: S) => S) => dispatch({ do: 'quiet', next }), []),
    undo: useCallback(() => dispatch({ do: 'undo' }), []),
    dismiss: useCallback(() => dispatch({ do: 'dismiss' }), []),
  };
}
