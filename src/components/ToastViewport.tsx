import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertTriangle, AlertCircle, X, RotateCcw } from 'lucide-react';
import type { ActiveNotice } from '../useNotice';
import { snappySpring, tactileTap } from '../motionPresets';

interface ToastViewportProps {
  notice: ActiveNotice | null;
  paused?: boolean;
  onDismiss: () => void;
  onAction: () => void;
  onPause: () => void;
  onResume: () => void;
}

/**
 * Permanently mounted aria-live Floating Toast container (zero layout shift).
 * Pauses auto-dismiss and countdown bar on hover or keyboard focus-within (WCAG 2.2.1).
 */
export function ToastViewport({
  notice,
  paused = false,
  onDismiss,
  onAction,
  onPause,
  onResume,
}: ToastViewportProps) {
  return (
    <div className="toast-viewport" aria-live="polite" aria-atomic="true">
      <AnimatePresence mode="popLayout">
        {notice && (
          <motion.div
            key={notice.id}
            layout
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 36, scale: 0.95, transition: { duration: 0.16 } }}
            transition={snappySpring}
            className={`floating-toast toast-${notice.tone}`}
            role={notice.tone === 'error' ? 'alert' : 'status'}
            onMouseEnter={onPause}
            onMouseLeave={onResume}
            onFocus={onPause}
            onBlur={onResume}
          >
            <span className="toast-icon" aria-hidden="true">
              {notice.tone === 'success' && <CheckCircle2 size={18} />}
              {notice.tone === 'warning' && <AlertTriangle size={18} />}
              {notice.tone === 'error' && <AlertCircle size={18} />}
            </span>

            <div className="toast-body">
              <span className="toast-text">{notice.text}</span>
            </div>

            {notice.actionLabel && (
              <motion.button
                type="button"
                className="toast-action-btn"
                whileTap={tactileTap}
                onClick={onAction}
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>{notice.actionLabel}</span>
                {notice.actionHint && <kbd className="toast-kbd">{notice.actionHint}</kbd>}
              </motion.button>
            )}

            <button
              type="button"
              className="toast-close-btn"
              onClick={onDismiss}
              aria-label="Tutup notifikasi"
            >
              <X size={16} aria-hidden="true" />
            </button>

            <span
              className="toast-countdown-bar"
              aria-hidden="true"
              style={{
                animationDuration: `${notice.durationMs}ms`,
                animationPlayState: paused ? 'paused' : 'running',
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
