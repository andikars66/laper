import React, { useEffect, useId, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import type { BulkPhotoItem } from '../types';
import { destination } from '../locationSearch';
import { modalSpring, smoothTween, tactileTap } from '../motionPresets';

interface ConfirmDeleteModalProps {
  items: BulkPhotoItem[];
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDeleteModal({ items, onCancel, onConfirm }: ConfirmDeleteModalProps) {
  const uid = useId();
  const modalRef = useRef<HTMLDivElement>(null);
  const confirmBtnRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const open = items.length > 0;

  useEffect(() => {
    if (!open) return;
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    const raf = window.requestAnimationFrame(() => confirmBtnRef.current?.focus());

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
        return;
      }

      if (e.key === 'Tab' && modalRef.current) {
        const focusable = modalRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown, true);
      const prev = returnFocusRef.current;
      if (prev && document.contains(prev)) {
        window.requestAnimationFrame(() => prev.focus());
      }
    };
  }, [open, onCancel]);

  const isSingle = items.length === 1;
  const first = items[0];
  const previewItems = items.slice(0, 3);
  const extraCount = Math.max(0, items.length - previewItems.length);
  const firstSubtitle = first
    ? [first.dateStr?.trim(), destination(first).trim()].filter(Boolean).join(' · ')
    : '';

  return (
    <AnimatePresence>
      {open && first && (
        <motion.div
          className="confirm-modal-backdrop"
          role="presentation"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={smoothTween}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onCancel();
          }}
        >
          <motion.div
            ref={modalRef}
            className="confirm-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={`confirm-delete-title-${uid}`}
            aria-describedby={`confirm-delete-desc-${uid}`}
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8, transition: { duration: 0.14 } }}
            transition={modalSpring}
          >
            <div className="confirm-modal-top">
              <div className="confirm-modal-icon" aria-hidden="true">
                <AlertTriangle size={20} />
              </div>
              <div className="confirm-modal-heading">
                <h2 id={`confirm-delete-title-${uid}`}>
                  {isSingle ? 'Hapus kunjungan ini?' : `Hapus ${items.length} kunjungan terpilih?`}
                </h2>
                <p id={`confirm-delete-desc-${uid}`}>
                  {isSingle
                    ? 'Baris kunjungan beserta data isiannya akan dihapus dari daftar.'
                    : `${items.length} baris kunjungan beserta data isiannya akan dihapus dari daftar.`}
                </p>
              </div>
              <button
                type="button"
                className="btn-icon-close"
                aria-label="Batal hapus"
                onClick={onCancel}
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>

            <div className="confirm-modal-preview">
              {isSingle ? (
                <div className="confirm-item-card">
                  {first.thumbUrl && (
                    <img src={first.thumbUrl} alt="" className="confirm-item-thumb" />
                  )}
                  <div className="confirm-item-meta">
                    <strong title={first.fileName}>{first.fileName}</strong>
                    <span>{firstSubtitle || 'Belum ada tanggal / lokasi'}</span>
                  </div>
                </div>
              ) : (
                <ul className="confirm-item-list">
                  {previewItems.map((it) => (
                    <li key={it.id} className="confirm-item-row">
                      {it.thumbUrl && <img src={it.thumbUrl} alt="" className="confirm-item-thumb-sm" />}
                      <span className="confirm-item-name" title={it.fileName}>
                        {it.fileName}
                      </span>
                      {it.dateStr?.trim() && (
                        <span className="confirm-item-date">{it.dateStr}</span>
                      )}
                    </li>
                  ))}
                  {extraCount > 0 && (
                    <li className="confirm-item-more">dan {extraCount} kunjungan lainnya…</li>
                  )}
                </ul>
              )}
              <p className="confirm-undo-note">
                Masih bisa diurungkan dalam <strong>8 detik</strong> setelah dihapus (<code>Ctrl+Z</code>).
              </p>
            </div>

            <footer className="confirm-modal-actions">
              <motion.button
                type="button"
                className="btn-secondary"
                whileTap={tactileTap}
                onClick={onCancel}
              >
                Batal
              </motion.button>
              <motion.button
                ref={confirmBtnRef}
                type="button"
                className="btn-danger-solid"
                whileTap={tactileTap}
                onClick={onConfirm}
              >
                <Trash2 size={15} aria-hidden="true" />
                <span>{isSingle ? 'Hapus kunjungan' : `Hapus (${items.length})`}</span>
              </motion.button>
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
