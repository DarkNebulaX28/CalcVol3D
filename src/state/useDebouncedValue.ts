import { useCallback, useEffect, useRef, useState } from 'react';

export interface DebouncedResult<T> {
  value: T;
  isPending: boolean;
  flush: () => void;
}

/**
 * Debounces rapid state updates (e.g. math keyboard typing) so heavy 3D geometry
 * builds run only after the user pauses, while keeping `flush()` available for
 * immediate commits on Enter / preset selection.
 */
export function useDebouncedValue<T>(value: T, delayMs: number): DebouncedResult<T> {
  const [debounced, setDebounced] = useState<T>(value);
  const [isPending, setIsPending] = useState(false);
  const latestRef = useRef<T>(value);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  latestRef.current = value;

  useEffect(() => {
    if (Object.is(value, debounced)) {
      setIsPending(false);
      return;
    }
    setIsPending(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setDebounced(latestRef.current);
      setIsPending(false);
    }, delayMs);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [value, delayMs, debounced]);

  const flush = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setDebounced(latestRef.current);
    setIsPending(false);
  }, []);

  return { value: debounced, isPending, flush };
}
