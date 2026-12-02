import React, { useRef } from 'react';
import { UploadCloud, FileSpreadsheet, ShieldCheck, UserRound, ArrowRight } from 'lucide-react';
import type { PerjadinProfile } from '../perjadinTypes';
import { SessionContextBar } from './SessionContextBar';

interface ProgressiveEmptyCanvasProps {
  profile: PerjadinProfile;
  onChangeProfile: (next: PerjadinProfile) => void;
  onUploadFiles: (files: FileList | null) => void;
  onDownloadTemplate?: () => void;
  onOpenProfile: () => void;
  busy: boolean;
  activityInputRef: React.RefObject<HTMLInputElement | null>;
}

/**
 * Progressive Canvas entry point shown when 0 visits exist.
 * Single clear CTA for photos or Excel/CSV, plus optional session context bar.
 */
export function ProgressiveEmptyCanvas({
  profile,
  onChangeProfile,
  onUploadFiles,
  onDownloadTemplate,
  onOpenProfile,
  busy,
  activityInputRef,
}: ProgressiveEmptyCanvasProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const missingProfile = !profile.nama.trim();

  return (
    <div className="progressive-canvas" id="workspace-main">
      {missingProfile && (
        <div className="onboarding-hint" role="note">
          <div className="onboarding-hint-copy">
            <UserRound size={16} aria-hidden="true" />
            <span>
              <strong>Identitas pelaksana belum diisi.</strong> Simpan sekali di browser agar otomatis terisi di semua laporan.
            </span>
          </div>
          <button type="button" className="btn-secondary btn-sm" onClick={onOpenProfile}>
            Isi profil <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>
      )}

      <SessionContextBar
        profile={profile}
        onChangeProfile={onChangeProfile}
        activityInputRef={activityInputRef}
        compact
      />

      <section className="hero-dropzone" aria-label="Area unggah foto atau Excel">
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

        <div className="hero-dropzone-icon" aria-hidden="true">
          <UploadCloud size={30} strokeWidth={1.8} />
        </div>

        <h2 className="hero-dropzone-title">Mulai dari foto lapangan atau Excel</h2>
        <p className="hero-dropzone-desc">
          Seret 1 hingga puluhan foto dokumentasi atau file Excel/CSV ke sini. Data langsung siap dilengkapi menjadi laporan Word A4.
        </p>

        <div className="hero-dropzone-actions">
          <button
            type="button"
            className="btn-primary btn-lg"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
          >
            Pilih foto atau Excel / CSV
          </button>
          {onDownloadTemplate && (
            <button
              type="button"
              className="btn-secondary btn-lg"
              disabled={busy}
              onClick={onDownloadTemplate}
            >
              <FileSpreadsheet size={16} aria-hidden="true" />
              Unduh template Excel
            </button>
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
      </section>
    </div>
  );
}
