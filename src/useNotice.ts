import { useCallback, useEffect, useRef, useState } from 'react';

export type NoticeTone = 'success' | 'warning' | 'error';

export interface NoticeOptions {
  durationMs?: number;
  actionLabel?: string;
  actionHint?: string;
  onAction?: () => void;
  onExpire?: () => void;
}

export interface ActiveNotice {
  id: number;
  text: string;
  tone: NoticeTone;
  durationMs: number;
  actionLabel?: string;
  actionHint?: string;
  onAction?: () => void;
  onExpire?: () => void;
}

/**
 * Floating toast notification state with pause-on-hover/focus,
 * optional Undo action callback, and guaranteed expiration cleanup.
 */
export function useNotice() {
  const [notice, setNotice] = useState<ActiveNotice | null>(null);
  const [paused, setPaused] = useState(false);
  const nextId = useRef(1);
  const timerRef = useRef<number | null>(null);
  const remainingRef = useRef<number>(0);
  const startedAtRef = useRef<number>(0);
  const activeNoticeRef = useRef<ActiveNotice | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const setMessage = useCallback(
    (text: string | null, tone: NoticeTone = 'success', options?: NoticeOptions) => {
      clearTimer();
      // If replacing an existing notice that had an onExpire cleanup (e.g., pending Undo), flush it now.
      if (activeNoticeRef.current?.onExpire) {
        activeNoticeRef.current.onExpire();
      }
      if (!text) {
        activeNoticeRef.current = null;
        setNotice(null);
        setPaused(false);
        return;
      }
      const durationMs = options?.durationMs ?? (options?.actionLabel ? 8000 : 3500);
      const next: ActiveNotice = {
        id: nextId.current++,
        text,
        tone,
        durationMs,
        actionLabel: options?.actionLabel,
        actionHint: options?.actionHint,
        onAction: options?.onAction,
        onExpire: options?.onExpire,
      };
      activeNoticeRef.current = next;
      remainingRef.current = durationMs;
      setPaused(false);
      setNotice(next);
    },
    [clearTimer]
  );

  const dismiss = useCallback(() => {
    clearTimer();
    if (activeNoticeRef.current?.onExpire) {
      activeNoticeRef.current.onExpire();
    }
    activeNoticeRef.current = null;
    setNotice(null);
    setPaused(false);
  }, [clearTimer]);

  const triggerAction = useCallback(() => {
    clearTimer();
    const current = activeNoticeRef.current;
    if (!current) return;
    const action = current.onAction;
    // Clear ref BEFORE invoking action so onExpire is NOT called when action succeeds
    activeNoticeRef.current = null;
    setNotice(null);
    setPaused(false);
    action?.();
  }, [clearTimer]);

  const restart = useCallback(() => {
    setNotice((current) => {
      if (!current) return null;
      remainingRef.current = current.durationMs;
      return { ...current, id: nextId.current++ };
    });
  }, []);

  const pause = useCallback(() => {
    if (!activeNoticeRef.current) return;
    if (timerRef.current !== null) {
      const elapsed = Date.now() - startedAtRef.current;
      remainingRef.current = Math.max(800, remainingRef.current - elapsed);
      clearTimer();
    }
    setPaused(true);
  }, [clearTimer]);

  const resume = useCallback(() => {
    if (!activeNoticeRef.current) return;
    setPaused(false);
  }, []);

  useEffect(() => {
    clearTimer();
    if (!notice || paused) return;
    startedAtRef.current = Date.now();
    const delay = remainingRef.current > 0 ? remainingRef.current : notice.durationMs;
    timerRef.current = window.setTimeout(() => {
      const expired = activeNoticeRef.current;
      activeNoticeRef.current = null;
      setNotice(null);
      expired?.onExpire?.();
    }, delay);
    return clearTimer;
  }, [notice, paused, clearTimer]);

  useEffect(() => {
    return () => {
      clearTimer();
      activeNoticeRef.current?.onExpire?.();
    };
  }, [clearTimer]);

  return {
    notice,
    paused,
    message: notice?.text || '',
    tone: notice?.tone || 'success',
    setMessage,
    dismiss,
    triggerAction,
    restart,
    pause,
    resume,
  };
}
