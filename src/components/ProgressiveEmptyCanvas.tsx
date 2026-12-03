import React, { useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { UploadCloud, FileSpreadsheet, ShieldCheck, Loader2 } from 'lucide-react';
import { macroSpring, snappySpring, smoothTween, tactileTap } from '../motionPresets';

interface ProgressiveEmptyCanvasProps {
  onUploadFiles: (files: FileList | null) => void;
  onDownloadTemplate?: () => void;
  busy: boolean;
  anticipating?: boolean;
  progress?: string;
}

/**
 * Progressive Canvas entry point shown when 0 visits exist.
 * Renders the centered Hero Dropzone & Loading Bridge directly beneath the persistent SessionContextBar.
 */
export function ProgressiveEmptyCanvas({
  onUploadFiles,
  onDownloadTemplate,
  busy,
  anticipating = false,
  progress = '',
}: ProgressiveEmptyCanvasProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isLoading = busy || anticipating;

  return (
    <motion.div
      className="progressive-canvas"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={smoothTween}
    >
      <motion.section
        className={`hero-dropzone ${isLoading ? 'is-loading-bridge' : ''}`}
        aria-label="Area unggah foto atau Excel"
        initial={{ opacity: 0, y: 16, scale: 0.975 }}
        animate={
          isLoading
            ? { opacity: 1, y: 0, scale: 0.985 }
            : { opacity: 1, y: 0, scale: 1 }
        }
        transition={macroSpring}
        whileHover={isLoading ? undefined : 'hovered'}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/*,.xlsx,.xls,.csv"
          multiple
          hidden
          onChange={(e) => {
            onUploadFiles(e.target.files);
            e.target.value = '';
          }}
        />

        <AnimatePresence mode="wait" initial={false}>
          {isLoading ? (
            <motion.div
              key="loading-bridge"
              className="hero-loading-bridge"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={smoothTween}
              role="status"
              aria-live="polite"
            >
              <div className="hero-loading-orb" aria-hidden="true">
                <Loader2 size={28} className="spin-icon" />
              </div>
              <h2 className="hero-dropzone-title">{progress || 'Menyiapkan ruang kerja…'}</h2>
              <p className="hero-dropzone-desc">
                Membaca file secara lokal di browser dan menyusun daftar kunjungan Anda.
              </p>
              <div className="hero-loading-track" aria-hidden="true">
                <span className="hero-loading-bar" />
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="dropzone-ready"
              className="hero-dropzone-content"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={smoothTween}
            >
              <motion.div
                className="hero-dropzone-icon"
                aria-hidden="true"
                variants={{
                  hovered: { y: -5, scale: 1.06 },
                }}
                transition={snappySpring}
              >
                <UploadCloud size={30} strokeWidth={1.8} />
              </motion.div>

              <h2 className="hero-dropzone-title">Mulai dari foto lapangan atau Excel</h2>
              <p className="hero-dropzone-desc">
                Seret 1 hingga puluhan foto dokumentasi atau file Excel/CSV ke sini. Data langsung siap dilengkapi menjadi laporan Word A4.
              </p>

              <div className="hero-dropzone-actions">
                <motion.button
                  type="button"
                  className="btn-primary btn-lg"
                  disabled={busy}
                  whileTap={tactileTap}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Pilih foto atau Excel / CSV
                </motion.button>
                {onDownloadTemplate && (
                  <motion.button
                    type="button"
                    className="btn-secondary btn-lg"
                    disabled={busy}
                    whileTap={tactileTap}
                    onClick={onDownloadTemplate}
                  >
                    <FileSpreadsheet size={16} aria-hidden="true" />
                    Unduh template Excel
                  </motion.button>
                )}
              </div>

              <div className="hero-dropzone-meta">
                <span>Format: JPG, PNG, WebP, XLSX, XLS, CSV</span>
                <span className="meta-dot" aria-hidden="true">·</span>
                <span className="privacy-badge">
                  <ShieldCheck size={14} aria-hidden="true" />
                  100% diproses lokal di browser
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.section>
    </motion.div>
  );
}
