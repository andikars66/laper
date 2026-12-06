import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  clearAiAccessState,
  verifyTeamAccessCode,
  type SavedAiAccess,
} from '../aiUraian';
import { modalSpring, smoothTween, tactileTap } from '../motionPresets';

interface AiAccessModalProps {
  open: boolean;
  access: SavedAiAccess | null;
  reason?: 'manual' | 'missing' | 'expired';
  hasPendingAction?: boolean;
  onClose: () => void;
  onVerified: (next: SavedAiAccess) => void;
  onRevoked: () => void;
}

export function AiAccessModal({
  open,
  access,
  reason = 'manual',
  hasPendingAction = false,
  onClose,
  onVerified,
  onRevoked,
}: AiAccessModalProps) {
  const uid = useId();
  const modalRef = useRef<HTMLDivElement>(null);
  const codeInputRef = useRef<HTMLInputElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const [code, setCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [changingCode, setChangingCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setCode('');
    setShowCode(false);
    setErrorMsg('');
    setSubmitting(false);
    setChangingCode(false);

    returnFocusRef.current = document.activeElement as HTMLElement | null;
    const raf = window.requestAnimationFrame(() => {
      if (!access || reason === 'expired') {
        codeInputRef.current?.focus();
      } else {
        closeBtnRef.current?.focus();
      }
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }

      if (e.key === 'Tab' && modalRef.current) {
        const focusable = modalRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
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
  }, [open, access, reason]);

  const showForm = !access || changingCode || reason === 'expired';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');
    setSubmitting(true);
    try {
      const verified = await verifyTeamAccessCode(code);
      onVerified(verified);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memverifikasi kode akses.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevoke = () => {
    clearAiAccessState();
    onRevoked();
    onClose();
  };

  const formattedDate = access
    ? new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(new Date(access.verifiedAt))
    : '';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="confirm-modal-backdrop"
          role="presentation"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={smoothTween}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !submitting) onClose();
          }}
        >
          <motion.div
            ref={modalRef}
            className="confirm-modal ai-access-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`ai-access-title-${uid}`}
            aria-describedby={`ai-access-desc-${uid}`}
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8, transition: { duration: 0.14 } }}
            transition={modalSpring}
          >
            <div className="confirm-modal-top">
              <div className="confirm-modal-icon is-accent" aria-hidden="true">
                <Sparkles size={20} />
              </div>
              <div className="confirm-modal-heading">
                <h2 id={`ai-access-title-${uid}`}>
                  {reason === 'expired'
                    ? 'Kode Akses Diperbarui'
                    : showForm
                      ? 'Kode Akses AI'
                      : 'Akses AI'}
                </h2>
                <p id={`ai-access-desc-${uid}`}>
                  {reason === 'expired'
                    ? 'Kode lama sudah tidak berlaku. Masukkan kode terbaru.'
                    : showForm
                      ? 'Diperlukan untuk fitur Rapikan Uraian otomatis. Masukkan kode sekali saja.'
                      : 'Fitur Rapikan Uraian aktif di browser ini.'}
                </p>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                className="btn-icon-close"
                aria-label="Tutup dialog akses AI"
                disabled={submitting}
                onClick={onClose}
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>

            {showForm ? (
              <form onSubmit={handleSubmit}>
                <div className="confirm-modal-preview ai-access-body">
                  <label className="field-label-stack">
                    <span>
                      Kode akses <strong className="req-mark">*</strong>
                    </span>
                    <div className="ai-code-input-wrap">
                      <KeyRound size={15} className="ai-code-input-icon" aria-hidden="true" />
                      <input
                        ref={codeInputRef}
                        type={showCode ? 'text' : 'password'}
                        autoComplete="off"
                        autoCapitalize="characters"
                        spellCheck={false}
                        placeholder="Masukkan kode akses"
                        value={code}
                        disabled={submitting}
                        aria-invalid={Boolean(errorMsg) || undefined}
                        onChange={(e) => {
                          setCode(e.target.value);
                          if (errorMsg) setErrorMsg('');
                        }}
                      />
                      <button
                        type="button"
                        className="ai-code-toggle-btn"
                        aria-label={showCode ? 'Sembunyikan kode akses' : 'Tampilkan kode akses'}
                        title={showCode ? 'Sembunyikan kode' : 'Lihat kode'}
                        disabled={submitting}
                        onClick={() => {
                          setShowCode((prev) => !prev);
                          codeInputRef.current?.focus();
                        }}
                      >
                        {showCode ? (
                          <EyeOff size={15} aria-hidden="true" />
                        ) : (
                          <Eye size={15} aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </label>

                  {errorMsg && (
                    <div className="ai-access-error" role="alert">
                      {errorMsg}
                    </div>
                  )}

                  <p className="confirm-undo-note">Disimpan di browser ini.</p>
                </div>

                <footer className="confirm-modal-actions">
                  <motion.button
                    type="button"
                    className="btn-secondary"
                    disabled={submitting}
                    whileTap={tactileTap}
                    onClick={() => {
                      if (access && changingCode) {
                        setChangingCode(false);
                        setErrorMsg('');
                      } else {
                        onClose();
                      }
                    }}
                  >
                    Batal
                  </motion.button>
                  <motion.button
                    type="submit"
                    className="btn-primary"
                    disabled={submitting || !code.trim()}
                    whileTap={tactileTap}
                  >
                    {submitting ? (
                      <>
                        <Loader2 size={15} className="spin-icon" aria-hidden="true" />
                        <span>Memverifikasi…</span>
                      </>
                    ) : (
                      <span>{hasPendingAction ? 'Lanjutkan' : 'Simpan'}</span>
                    )}
                  </motion.button>
                </footer>
              </form>
            ) : (
              <>
                <div className="confirm-modal-preview ai-access-body">
                  <div className="ai-active-card">
                    <CheckCircle2 size={18} className="ai-active-icon" aria-hidden="true" />
                    <div className="ai-active-meta">
                      <strong>Akses aktif</strong>
                      <span>Sejak {formattedDate}</span>
                    </div>
                  </div>
                </div>

                <footer className="confirm-modal-actions ai-active-actions">
                  <motion.button
                    type="button"
                    className="btn-danger-ghost btn-sm"
                    whileTap={tactileTap}
                    onClick={handleRevoke}
                  >
                    <LogOut size={14} aria-hidden="true" />
                    <span>Hapus akses</span>
                  </motion.button>
                  <div className="ai-active-right-btns">
                    <motion.button
                      type="button"
                      className="btn-secondary"
                      whileTap={tactileTap}
                      onClick={() => {
                        setChangingCode(true);
                        window.requestAnimationFrame(() => codeInputRef.current?.focus());
                      }}
                    >
                      <RefreshCw size={14} aria-hidden="true" />
                      <span>Ganti kode</span>
                    </motion.button>
                    <motion.button
                      type="button"
                      className="btn-primary"
                      whileTap={tactileTap}
                      onClick={onClose}
                    >
                      Tutup
                    </motion.button>
                  </div>
                </footer>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
