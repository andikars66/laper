import React from 'react';
import { CheckCircle2, AlertTriangle, AlertCircle, X, RotateCcw } from 'lucide-react';
import type { ActiveNotice } from '../useNotice';

interface ToastViewportProps {
  notice: ActiveNotice | null;
  onDismiss: () => void;
  onAction: () => void;
  onPause: () => void;
  onResume: () => void;
}

/**
 * Permanently mounted aria-live Floating Toast container (zero layout shift).
 * Pauses auto-dismiss on hover or keyboard focus-within for WCAG 2.2.1 compliance.
 */
export function ToastViewport({
  notice,
  onDismiss,
  onAction,
  onPause,
  onResume,
}: ToastViewportProps) {
  return (
    <div className="toast-viewport" aria-live="polite" aria-atomic="true">
      {notice && (
        <div
          key={notice.id}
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
            <button type="button" className="toast-action-btn" onClick={onAction}>
              <RotateCcw size={14} aria-hidden="true" />
              <span>{notice.actionLabel}</span>
              {notice.actionHint && <kbd className="toast-kbd">{notice.actionHint}</kbd>}
            </button>
          )}

          <button
            type="button"
            className="toast-close-btn"
            onClick={onDismiss}
            aria-label="Tutup notifikasi"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
