import { useCallback, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent, MouseEvent as ReactMouseEvent } from 'react';

export function useLongPress(onLongPress: () => void, delay = 500) {
  const timer = useRef<number | null>(null);
  const startPoint = useRef<{ x: number; y: number } | null>(null);
  const wasLongPress = useRef(false);

  const clearTimer = useCallback(() => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;

      clearTimer();
      wasLongPress.current = false;
      startPoint.current = { x: event.clientX, y: event.clientY };
      timer.current = window.setTimeout(() => {
        wasLongPress.current = true;
        onLongPress();
      }, delay);
    },
    [clearTimer, delay, onLongPress],
  );

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (!startPoint.current) return;
      const dx = Math.abs(event.clientX - startPoint.current.x);
      const dy = Math.abs(event.clientY - startPoint.current.y);
      if (dx > 10 || dy > 10) clearTimer();
    },
    [clearTimer],
  );

  const onPointerUp = useCallback(() => {
    clearTimer();
    startPoint.current = null;
  }, [clearTimer]);

  const onPointerLeave = useCallback(() => {
    clearTimer();
    startPoint.current = null;
  }, [clearTimer]);

  const onContextMenu = useCallback((event: ReactMouseEvent<HTMLElement>) => {
    if (wasLongPress.current) event.preventDefault();
  }, []);

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerLeave,
    onPointerCancel: onPointerLeave,
    onContextMenu,
    wasLongPress,
  };
}
