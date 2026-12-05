import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  KeyRound,
  Loader2,
  LogOut,
  RefreshCw,
  Server,
  Sparkles,
  X,
} from 'lucide-react';
import {
  clearAiAccessState,
  getBuildWorkerUrl,
  getCustomWorkerUrl,
  resolveAiWorkerUrl,
  saveCustomWorkerUrl,
  verifyTeamAccessCode,
  type SavedAiAccess,
} from '../aiUraian';
import { modalSpring, smoothTween, tactileTap } from '../motionPresets';

interface AiAccessModalProps {
  open: boolean;
  access: SavedAiAccess | null;
  reason?: 'manual' | 'missing' | 'expired';
  pendingActionLabel?: string;
  onClose: () => void;
  onVerified: (next: SavedAiAccess) => void;
  onRevoked: () => void;
}

export function AiAccessModal({
  open,
  access,
  reason = 'manual',
  pendingActionLabel,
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
  const [changingCode, setChangingCode] = useState(false);
  const [showEndpointInput, setShowEndpointInput] = useState(false);
  const [workerUrl, setWorkerUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const buildUrl = getBuildWorkerUrl();
  const effectiveUrl = resolveAiWorkerUrl();
  const needsWorkerUrlSetup = !effectiveUrl;

  useEffect(() => {
    if (!open) return;
    setCode('');
    setErrorMsg('');
    setSubmitting(false);
    setChangingCode(false);
    const savedCustom = getCustomWorkerUrl();
    setWorkerUrl(savedCustom || buildUrl || '');
    setShowEndpointInput(!effectiveUrl || Boolean(savedCustom));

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
  }, [open, access, reason, buildUrl, effectiveUrl]);

  const showForm = !access || changingCode || reason === 'expired';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');
    setSubmitting(true);
    try {
      const override = showEndpointInput ? workerUrl.trim() : undefined;
      const verified = await verifyTeamAccessCode(code, override);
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
                    ? 'Kode Akses Kantor Diperbarui'
                    : showForm
                      ? 'Aktifkan Fitur AI Kantor'
                      : 'Akses AI Kantor'}
                </h2>
                <p id={`ai-access-desc-${uid}`}>
                  {reason === 'expired'
                    ? 'Kode akses sebelumnya sudah tidak berlaku. Masukkan kode terbaru dari kantor.'
                    : showForm
                      ? 'Masukkan kode akses kantor satu kali agar dapat merapikan poin uraian dengan AI di perangkat ini.'
                      : 'Perangkat ini sudah terhubung dengan layanan perapi uraian AI kantor.'}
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
                  {pendingActionLabel && (
                    <div className="ai-pending-banner">
                      <Sparkles size={14} aria-hidden="true" />
                      <span>Setelah aktif, otomatis melanjutkan: {pendingActionLabel}</span>
                    </div>
                  )}

                  <label className="field-label-stack">
                    <span>
                      Kode akses kantor <strong className="req-mark">*</strong>
                    </span>
                    <div className="ai-code-input-wrap">
                      <KeyRound size={15} className="ai-code-input-icon" aria-hidden="true" />
                      <input
                        ref={codeInputRef}
                        type="password"
                        autoComplete="off"
                        autoCapitalize="characters"
                        spellCheck={false}
                        placeholder="Masukkan kode akses…"
                        value={code}
                        disabled={submitting}
                        aria-invalid={Boolean(errorMsg) || undefined}
                        onChange={(e) => {
                          setCode(e.target.value);
                          if (errorMsg) setErrorMsg('');
                        }}
                      />
                    </div>
                  </label>

                  {showEndpointInput ? (
                    <label className="field-label-stack ai-endpoint-field">
                      <span>
                        Alamat Cloudflare Worker{' '}
                        {needsWorkerUrlSetup && <strong className="req-mark">*</strong>}
                      </span>
                      <input
                        type="url"
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="https://laper-ai.namamu.workers.dev"
                        value={workerUrl}
                        disabled={submitting}
                        onChange={(e) => {
                          setWorkerUrl(e.target.value);
                          if (errorMsg) setErrorMsg('');
                        }}
                      />
                      <span className="field-helper-text">
                        {buildUrl
                          ? 'Kosongkan untuk kembali memakai alamat bawaan aplikasi.'
                          : 'Isi VITE_AI_WORKER_URL pada build agar pegawai lain tidak perlu mengisi kolom ini.'}
                      </span>
                    </label>
                  ) : (
                    <button
                      type="button"
                      className="btn-link-sm ai-endpoint-toggle"
                      onClick={() => setShowEndpointInput(true)}
                    >
                      <Server size={12} aria-hidden="true" />
                      <span>Atur alamat server kustom (opsional)</span>
                    </button>
                  )}

                  {errorMsg && (
                    <div className="ai-access-error" role="alert">
                      {errorMsg}
                    </div>
                  )}

                  <p className="confirm-undo-note">
                    Disimpan otomatis di browser ini sehingga tidak perlu memasukkan kode berulang kali.
                  </p>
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
                    disabled={submitting || !code.trim() || (needsWorkerUrlSetup && !workerUrl.trim())}
                    whileTap={tactileTap}
                  >
                    {submitting ? (
                      <>
                        <Loader2 size={15} className="spin-icon" aria-hidden="true" />
                        <span>Memverifikasi…</span>
                      </>
                    ) : (
                      <>
                        <Sparkles size={15} aria-hidden="true" />
                        <span>Aktifkan AI</span>
                      </>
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
                      <strong>Akses AI aktif di perangkat ini</strong>
                      <span>Terverifikasi sejak {formattedDate}</span>
                    </div>
                  </div>

                  {getCustomWorkerUrl() && (
                    <div className="ai-custom-endpoint-pill">
                      <Server size={13} aria-hidden="true" />
                      <span title={getCustomWorkerUrl()}>{getCustomWorkerUrl()}</span>
                      {buildUrl && (
                        <button
                          type="button"
                          className="btn-link-sm"
                          onClick={() => {
                            saveCustomWorkerUrl('');
                            setWorkerUrl(buildUrl);
                          }}
                        >
                          Reset bawaan
                        </button>
                      )}
                    </div>
                  )}

                  <p className="confirm-undo-note">
                    Jika menggunakan komputer bersama, Anda dapat menghapus akses dari browser ini setelah selesai.
                  </p>
                </div>

                <footer className="confirm-modal-actions ai-active-actions">
                  <motion.button
                    type="button"
                    className="btn-danger-ghost btn-sm"
                    whileTap={tactileTap}
                    onClick={handleRevoke}
                  >
                    <LogOut size={14} aria-hidden="true" />
                    <span>Hapus dari perangkat</span>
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
                      Selesai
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
